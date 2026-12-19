import "dotenv/config";
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  fallback,
  formatEther,
  formatGwei,
  http,
  keccak256,
  parseEther,
  stringToHex,
  zeroAddress,
  type Abi,
  type Address,
  type Chain,
  type Hash,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { MilestoneEscrowAbi } from "../apps/web/src/abi/v1/MilestoneEscrow.ts";
import { ProjectFactoryAbi } from "../apps/web/src/abi/v1/ProjectFactory.ts";

const MONAD_TESTNET_CHAIN_ID = 10143;
const DEFAULT_RPC_URL = "https://testnet-rpc.monad.xyz";
const FALLBACK_RPC_URLS = [
  "https://monad-testnet.drpc.org",
  "https://rpc-testnet.monadinfra.com",
];
const EXPLORER_TX_BASE = "https://testnet.monadvision.com/tx/";

interface MeasurementRow {
  action: string;
  walletRole: string;
  walletAddress: Address;
  txHash: Hash;
  blockNumber: bigint;
  gasEstimate: bigint;
  gasLimitSent: bigint;
  gasUsed: bigint;
  usedOverEstPct: number;
  limitOverUsedPct: number;
  effectiveGasPriceWei: bigint;
  feePaidLimitWei: bigint;
  feeIfUsedWei: bigint;
  overheadWei: bigint;
  submitToReceiptMs: number;
}

function printHelp() {
  console.log(`
MilestoneX v1 Native-MON Gas Cost Measurement Script (#12 [B1])
Targets the selected v1 contracts (PR #34, apps/web/src/abi/v1).
Measures real gasUsed, gasLimitSent (Monad charges gas LIMIT), effectiveGasPrice,
fee paid in MON, and tx hashes for every v1 native-MON MilestoneEscrow action.

Usage:
  cd scripts
  cp .env.example .env   # fill RPC_URL, FACTORY_ADDRESS (or EXISTING_ESCROW), and 3 testnet keys
  npm run measure:gas

Environment variables:
  RPC_URL                Monad testnet RPC (default: ${DEFAULT_RPC_URL})
  FACTORY_ADDRESS        Deployed v1 ProjectFactory address (#3)
  EXISTING_ESCROW        Optional: reuse an existing Funding v1 escrow to skip createProject gas
  FOUNDER_PRIVATE_KEY    0x... founder testnet private key
  BACKER1_PRIVATE_KEY    0x... backer 1 testnet private key
  BACKER2_PRIVATE_KEY    0x... backer 2 testnet private key
  GAS_MARGIN_BPS         Gas limit multiplier in bps (default: 11500 = 1.15x)
  MAX_TOTAL_MON          Hard cap on total gas MON spent in one run (default: 0.35)
  REVIEW_WINDOW_SEC      Review window when creating a fresh bench campaign (default: 10)
  RESERVE_COOLDOWN_MS    Min ms between sequential txs per wallet (default: 1200)

Outputs:
  docs/measurements/gas.md   Markdown report (table + margin analysis + raw CSV)
  docs/measurements/gas.csv  Raw CSV data
`);
}

function requireEnv(name: string): string {
  const val = process.env[name]?.trim();
  if (!val || /^0x0+$/.test(val)) {
    throw new Error(`Missing or placeholder env var: ${name}. Copy scripts/.env.example to scripts/.env and fill it.`);
  }
  return val;
}

function getGitCommit(): string {
  try {
    return execSync("git rev-parse --short HEAD", { encoding: "utf8" }).trim();
  } catch {
    return "unknown";
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

function formatMon(wei: bigint): string {
  const num = Number(formatEther(wei));
  if (num === 0) return "0";
  return num < 0.000001 ? num.toExponential(3) : num.toFixed(6);
}

async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printHelp();
    return;
  }

  const rpcUrl = process.env.RPC_URL?.trim() || DEFAULT_RPC_URL;
  const existingEscrowRaw = process.env.EXISTING_ESCROW?.trim();
  const existingEscrow =
    existingEscrowRaw && !/^0x0+$/.test(existingEscrowRaw) ? (existingEscrowRaw as Address) : undefined;
  const factoryAddress = existingEscrow ? undefined : (requireEnv("FACTORY_ADDRESS") as Address);
  const founderKey = requireEnv("FOUNDER_PRIVATE_KEY") as Hex;
  const backer1Key = requireEnv("BACKER1_PRIVATE_KEY") as Hex;
  const backer2Key = requireEnv("BACKER2_PRIVATE_KEY") as Hex;
  const marginBps = BigInt(process.env.GAS_MARGIN_BPS?.trim() || "11500");
  const maxTotalMonStr = process.env.MAX_TOTAL_MON?.trim() || "0.35";
  const maxTotalMonWei = parseEther(maxTotalMonStr);
  const reviewWindowSec = BigInt(process.env.REVIEW_WINDOW_SEC?.trim() || "10");
  const reserveCooldownMs = Number(process.env.RESERVE_COOLDOWN_MS?.trim() || "1200");

  const founderAccount = privateKeyToAccount(founderKey);
  const backer1Account = privateKeyToAccount(backer1Key);
  const backer2Account = privateKeyToAccount(backer2Key);

  if (
    founderAccount.address.toLowerCase() === backer1Account.address.toLowerCase() ||
    founderAccount.address.toLowerCase() === backer2Account.address.toLowerCase() ||
    backer1Account.address.toLowerCase() === backer2Account.address.toLowerCase()
  ) {
    throw new Error("FOUNDER, BACKER1, and BACKER2 must be 3 distinct wallets.");
  }

  // Use the RPC's real chain id (10143 on Monad testnet; anvil only with ALLOW_LOCAL=1, checked below).
  const detectedChainId = await createPublicClient({ transport: http(rpcUrl) }).getChainId();
  const monadTestnet: Chain = {
    id: detectedChainId,
    name: "Monad Testnet",
    nativeCurrency: { name: "MON", symbol: "MON", decimals: 18 },
    rpcUrls: { default: { http: [rpcUrl] } },
  };

  const rpcUrls = [...new Set([rpcUrl, ...FALLBACK_RPC_URLS])];
  const transport = fallback(rpcUrls.map((u) => http(u, { retryCount: 1 })));

  const publicClient = createPublicClient({ chain: monadTestnet, transport });
  const chainId = await publicClient.getChainId();
  if (chainId !== MONAD_TESTNET_CHAIN_ID && process.env.ALLOW_LOCAL !== "1") {
    throw new Error(`Expected Monad testnet (${MONAD_TESTNET_CHAIN_ID}), got chain ID ${chainId}.`);
  }

  const clients = {
    founder: createWalletClient({ account: founderAccount, chain: monadTestnet, transport }),
    backer1: createWalletClient({ account: backer1Account, chain: monadTestnet, transport }),
    backer2: createWalletClient({ account: backer2Account, chain: monadTestnet, transport }),
  };

  // Track last receipt timestamp per wallet to respect Monad's ~3-block reserve-balance rule.
  const lastTxTime = new Map<string, number>();
  const rows: MeasurementRow[] = [];
  let cumulativeGasBudgetWei = 0n;

  async function sendMeasured(params: {
    action: string;
    role: keyof typeof clients;
    address: Address;
    abi: Abi;
    functionName: string;
    args?: readonly unknown[];
    value?: bigint;
    record?: boolean;
  }) {
    const client = clients[params.role];
    const account = client.account!;
    const prev = lastTxTime.get(account.address) ?? 0;
    const elapsed = Date.now() - prev;
    if (prev > 0 && elapsed < reserveCooldownMs) {
      await sleep(reserveCooldownMs - elapsed);
    }

    const value = params.value ?? 0n;

    // Simulate first before paying gas (saves shared testnet MON budget on reverts).
    await publicClient.simulateContract({
      address: params.address,
      abi: params.abi,
      functionName: params.functionName,
      args: params.args,
      value,
      account,
    });

    const gasEstimate = await publicClient.estimateContractGas({
      address: params.address,
      abi: params.abi,
      functionName: params.functionName,
      args: params.args,
      value,
      account,
    });
    const gasLimitSent = (gasEstimate * marginBps) / 10_000n;
    const gasPrice = await publicClient.getGasPrice();
    const balance = await publicClient.getBalance({ address: account.address });
    const maxGasCost = gasLimitSent * gasPrice;

    if (cumulativeGasBudgetWei + maxGasCost > maxTotalMonWei) {
      throw new Error(
        `Budget guard (MAX_TOTAL_MON=${maxTotalMonStr}): ${params.action} estimated gas ${formatMon(maxGasCost)} MON would exceed cap (already spent ${formatMon(cumulativeGasBudgetWei)} MON). Aborting before send.`,
      );
    }
    if (balance < value + maxGasCost) {
      throw new Error(
        `Insufficient MON on ${params.role} (${account.address}): have ${formatMon(balance)} MON, need >= ${formatMon(value + maxGasCost)} MON (value + gas) for ${params.action}.`,
      );
    }

    const t0 = performance.now();
    const txHash = await client.writeContract({
      address: params.address,
      abi: params.abi,
      functionName: params.functionName,
      args: params.args,
      value,
      gas: gasLimitSent,
      chain: monadTestnet,
      account,
    });
    const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
    const submitToReceiptMs = Math.round(performance.now() - t0);
    lastTxTime.set(account.address, Date.now());

    if (receipt.status !== "success") {
      throw new Error(`Transaction reverted for ${params.action}: ${txHash}`);
    }

    const effectiveGasPriceWei = receipt.effectiveGasPrice ?? 0n;
    const feePaidLimitWei = gasLimitSent * effectiveGasPriceWei;
    cumulativeGasBudgetWei += feePaidLimitWei;
    const feeIfUsedWei = receipt.gasUsed * effectiveGasPriceWei;
    const overheadWei = feePaidLimitWei - feeIfUsedWei;

    const row: MeasurementRow = {
      action: params.action,
      walletRole: params.role,
      walletAddress: account.address,
      txHash,
      blockNumber: receipt.blockNumber,
      gasEstimate,
      gasLimitSent,
      gasUsed: receipt.gasUsed,
      usedOverEstPct: Number((receipt.gasUsed * 10000n) / gasEstimate) / 100,
      limitOverUsedPct: Number((gasLimitSent * 10000n) / receipt.gasUsed) / 100,
      effectiveGasPriceWei,
      feePaidLimitWei,
      feeIfUsedWei,
      overheadWei,
      submitToReceiptMs,
    };

    if (params.record !== false) {
      rows.push(row);
    }

    console.log(
      `[OK] ${params.action.padEnd(28)} | used=${receipt.gasUsed} limit=${gasLimitSent} | paid=${formatMon(feePaidLimitWei)} MON | ${submitToReceiptMs}ms | ${txHash}`,
    );
    return receipt;
  }

  async function waitForChainTimestamp(targetTs: bigint) {
    for (;;) {
      const blk = await publicClient.getBlock();
      if (blk.timestamp >= targetTs) return;
      const waitSec = Number(targetTs - blk.timestamp);
      console.log(`  waiting ${waitSec}s for reviewEnd (chain ts=${blk.timestamp} -> ${targetTs})...`);
      await sleep(Math.min(Math.max(waitSec * 1000, 1000), 5000));
      // anvil only mines on new txs; Monad produces blocks continuously
      if (process.env.ALLOW_LOCAL === "1") await publicClient.request({ method: "evm_mine" } as never);
    }
  }

  console.log(`Connected to chain ${chainId} (${rpcUrl})`);
  console.log(`Gas margin: ${Number(marginBps) / 100}% (${Number(marginBps) / 10000}x) | MAX_TOTAL_MON=${maxTotalMonStr}\n`);

  // 1. Reuse existing Funding v1 escrow if provided, otherwise create a tiny 0.01 MON bench campaign
  const latestBlock = await publicClient.getBlock();
  const now = latestBlock.timestamp;
  let escrowAddress: Address | undefined = existingEscrow;

  if (escrowAddress) {
    console.log(`Reusing existing v1 escrow (skipping createProject gas): ${escrowAddress}\n`);
  } else {
    const fundingEnd = now + 3600n;
    const createReceipt = await sendMeasured({
      action: "createProject",
      role: "founder",
      address: factoryAddress!,
      abi: ProjectFactoryAbi as Abi,
      functionName: "createProject",
      args: [
        {
          name: `Gas Bench ${new Date().toISOString().slice(11, 19)}`,
          founder: founderAccount.address,
          reporter: zeroAddress,
          fundingDeadline: fundingEnd,
          reviewWindow: reviewWindowSec,
          phases: [
            { target: parseEther("0.002"), minimum: parseEther("0.001"), submitDeadline: fundingEnd + 3600n },
            { target: parseEther("0.004"), minimum: parseEther("0.002"), submitDeadline: fundingEnd + 7200n },
            { target: parseEther("0.004"), minimum: parseEther("0.002"), submitDeadline: fundingEnd + 10800n },
          ],
        },
      ],
    });

    for (const log of createReceipt.logs) {
      try {
        const decoded = decodeEventLog({
          abi: ProjectFactoryAbi,
          data: log.data,
          topics: log.topics,
        });
        if (decoded.eventName === "ProjectCreated") {
          escrowAddress = (decoded.args as { escrow: Address }).escrow;
          break;
        }
      } catch {
        // ignore non-matching logs
      }
    }
    if (!escrowAddress) {
      throw new Error("Could not find ProjectCreated event in createProject receipt.");
    }
    console.log(`Measurement v1 escrow deployed at: ${escrowAddress}\n`);
  }

  // Read exact phase minimums & funding deadline from escrow so offers match either bench or Demo A/B
  const [phaseCount, fundingDeadline] = (await Promise.all([
    publicClient.readContract({ address: escrowAddress, abi: MilestoneEscrowAbi, functionName: "milestoneCount" }),
    publicClient.readContract({ address: escrowAddress, abi: MilestoneEscrowAbi, functionName: "fundingDeadline" }),
  ])) as [bigint, bigint];

  if (phaseCount < 2n) {
    throw new Error(`Expected at least 2 phases on escrow, found ${phaseCount}.`);
  }

  const m0 = (await publicClient.readContract({
    address: escrowAddress,
    abi: MilestoneEscrowAbi,
    functionName: "getMilestone",
    args: [0n],
  })) as { target: bigint; minimum: bigint; reviewEnd: bigint };
  const m1 = (await publicClient.readContract({
    address: escrowAddress,
    abi: MilestoneEscrowAbi,
    functionName: "getMilestone",
    args: [1n],
  })) as { target: bigint; minimum: bigint; reviewEnd: bigint };

  // Split phase 0 minimum across backer1 (60%) + backer2 (40%) so BOTH approvals satisfy minimum;
  // allocate small amounts for remaining phases so refunds exercise real wei without trapping funds.
  const b1Parts: bigint[] = [];
  const b2Parts: bigint[] = [];
  for (let i = 0; i < Number(phaseCount); i++) {
    if (i === 0) {
      const b1 = (m0.minimum * 60n) / 100n + 1n;
      const b2 = m0.minimum - b1 + 1n;
      b1Parts.push(b1);
      b2Parts.push(b2);
    } else if (i === 1) {
      const b1 = (m1.minimum * 60n) / 100n + 1n;
      const b2 = (m1.minimum * 40n) / 100n + 1n;
      b1Parts.push(b1);
      b2Parts.push(b2);
    } else {
      b1Parts.push(parseEther("0.001"));
      b2Parts.push(parseEther("0.001"));
    }
  }
  const b1Total = b1Parts.reduce((a, b) => a + b, 0n);
  const b2Total = b2Parts.reduce((a, b) => a + b, 0n);
  const offerExpiry = fundingDeadline;

  // 2. Offer + Accept + Native MON Fund (backer1 & backer2)
  await sendMeasured({
    action: "offer (backer1)",
    role: "backer1",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "offer",
    args: [b1Parts, 600, offerExpiry],
  });

  await sendMeasured({
    action: "offer (backer2)",
    role: "backer2",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "offer",
    args: [b2Parts, 400, offerExpiry],
  });

  const [ag1, ag2] = (await Promise.all([
    publicClient.readContract({
      address: escrowAddress,
      abi: MilestoneEscrowAbi,
      functionName: "agreements",
      args: [backer1Account.address],
    }),
    publicClient.readContract({
      address: escrowAddress,
      abi: MilestoneEscrowAbi,
      functionName: "agreements",
      args: [backer2Account.address],
    }),
  ])) as [readonly unknown[], readonly unknown[]];
  const offerId1 = ag1[0] as Hex;
  const offerId2 = ag2[0] as Hex;

  await sendMeasured({
    action: "accept (backer1)",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "accept",
    args: [backer1Account.address, offerId1],
  });

  await sendMeasured({
    action: "accept (backer2)",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "accept",
    args: [backer2Account.address, offerId2],
  });

  await sendMeasured({
    action: "fund (native MON, b1)",
    role: "backer1",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "fund",
    value: b1Total,
  });

  await sendMeasured({
    action: "fund (native MON, b2)",
    role: "backer2",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "fund",
    value: b2Total,
  });

  // 3. Start campaign (Funding -> Active)
  await sendMeasured({
    action: "start",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "start",
  });

  // 4. Phase 0: submitMilestone -> individual approve (b1 + b2) -> settle (payment + rights) -> finalizeMilestone
  const uri0 = "https://github.com/osmnmlh/milestoneX/commit/9868085";
  await sendMeasured({
    action: "submitMilestone (#0)",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "submitMilestone",
    args: [keccak256(stringToHex(uri0)), uri0],
  });

  await sendMeasured({
    action: "approve (#0, backer1)",
    role: "backer1",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "approve",
    args: [0n],
  });

  await sendMeasured({
    action: "approve (#0, backer2)",
    role: "backer2",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "approve",
    args: [0n],
  });

  await sendMeasured({
    action: "settle (#0, backer1)",
    role: "backer1",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "settle",
    args: [backer1Account.address, 0n],
  });

  await sendMeasured({
    action: "settle (#0, backer2)",
    role: "backer2",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "settle",
    args: [backer2Account.address, 0n],
  });

  const m0Review = (await publicClient.readContract({
    address: escrowAddress,
    abi: MilestoneEscrowAbi,
    functionName: "getMilestone",
    args: [0n],
  })) as { reviewEnd: bigint };
  await waitForChainTimestamp(m0Review.reviewEnd);

  await sendMeasured({
    action: "finalizeMilestone (#0)",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "finalizeMilestone",
  });

  // 5. Phase 1: submit -> backer2 rejects (protected fee-free exit) + claimRefund -> founder stops -> backer1 claimRefund
  const uri1 = "https://github.com/osmnmlh/milestoneX/commit/a9a9d6f";
  await sendMeasured({
    action: "submitMilestone (#1)",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "submitMilestone",
    args: [keccak256(stringToHex(uri1)), uri1],
  });

  await sendMeasured({
    action: "reject (#1, backer2)",
    role: "backer2",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "reject",
    args: [1n, keccak256(stringToHex("INCOMPLETE_DELIVERY"))],
  });

  await sendMeasured({
    action: "claimRefund (backer2)",
    role: "backer2",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "claimRefund",
  });

  // Stop & return backer1's remaining unreleased native MON so 0 MON stays trapped in escrow
  await sendMeasured({
    action: "stop (founder)",
    role: "founder",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "stop",
  });

  await sendMeasured({
    action: "claimRefund (backer1)",
    role: "backer1",
    address: escrowAddress,
    abi: MilestoneEscrowAbi as Abi,
    functionName: "claimRefund",
  });

  // 6. Build CSV & Markdown report
  const outDir = resolve(process.cwd(), "..", "docs", "measurements");
  mkdirSync(outDir, { recursive: true });

  const csvHeader = [
    "action",
    "wallet_role",
    "wallet_address",
    "block_number",
    "gas_estimate",
    "gas_limit_sent",
    "gas_used",
    "used_over_est_pct",
    "limit_over_used_pct",
    "effective_gas_price_wei",
    "effective_gas_price_gwei",
    "fee_paid_limit_mon",
    "fee_if_used_mon",
    "overhead_mon",
    "submit_to_receipt_ms",
    "tx_hash",
  ].join(",");

  const csvLines = rows.map((r) =>
    [
      `"${r.action}"`,
      r.walletRole,
      r.walletAddress,
      r.blockNumber.toString(),
      r.gasEstimate.toString(),
      r.gasLimitSent.toString(),
      r.gasUsed.toString(),
      r.usedOverEstPct.toFixed(2),
      r.limitOverUsedPct.toFixed(2),
      r.effectiveGasPriceWei.toString(),
      formatGwei(r.effectiveGasPriceWei),
      formatMon(r.feePaidLimitWei),
      formatMon(r.feeIfUsedWei),
      formatMon(r.overheadWei),
      r.submitToReceiptMs.toString(),
      r.txHash,
    ].join(","),
  );
  const csvContent = [csvHeader, ...csvLines].join("\n") + "\n";

  const maxUsedOverEst = Math.max(...rows.map((r) => r.usedOverEstPct));
  const avgLimitOverUsed = rows.reduce((acc, r) => acc + r.limitOverUsedPct, 0) / rows.length;
  const totalPaidLimitWei = rows.reduce((acc, r) => acc + r.feePaidLimitWei, 0n);
  const totalIfUsedWei = rows.reduce((acc, r) => acc + r.feeIfUsedWei, 0n);
  const totalOverheadWei = totalPaidLimitWei - totalIfUsedWei;

  const recommendedMargin =
    maxUsedOverEst > 105
      ? "keep 1.15x (or test 1.20x)"
      : maxUsedOverEst <= 100.5
        ? "1.10x is safe (1.15x gives a comfortable safety buffer)"
        : "keep 1.15x";

  const nowIso = new Date().toISOString();
  const commitHash = getGitCommit();

  const mdTableHeader = [
    "| Action | Gas Est | Gas Limit Sent | Gas Used | Limit / Used | Eff. Gas Price (gwei) | Fee Paid [Limit] (MON) | Fee if Used (MON) | Overhead (MON) | Submit→Receipt (ms) | Tx Hash |",
    "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
  ];
  const mdTableRows = rows.map((r) => {
    const shortHash = `${r.txHash.slice(0, 10)}…${r.txHash.slice(-6)}`;
    return `| ${r.action} | ${r.gasEstimate.toLocaleString("en-US")} | ${r.gasLimitSent.toLocaleString("en-US")} | ${r.gasUsed.toLocaleString("en-US")} | ${r.limitOverUsedPct.toFixed(1)}% | ${Number(formatGwei(r.effectiveGasPriceWei)).toFixed(2)} | ${formatMon(r.feePaidLimitWei)} | ${formatMon(r.feeIfUsedWei)} | ${formatMon(r.overheadWei)} | ${r.submitToReceiptMs} | [${shortHash}](${EXPLORER_TX_BASE}${r.txHash}) |`;
  });

  const mdContent = `# MilestoneX v1 Native-MON Gas Cost Measurement (Monad Testnet)

- **Date (UTC):** ${nowIso}
- **Git commit:** \`${commitHash}\`
- **Chain ID:** \`${chainId}\` (Monad testnet)
- **RPC:** \`${rpcUrl}\`
- **ABI:** \`apps/web/src/abi/v1/\` (PR #34 native MON escrow)
- **Measurement escrow:** \`${escrowAddress}\`
- **Gas limit margin used:** \`${(Number(marginBps) / 10000).toFixed(2)}x\` (\`${marginBps}\` bps, matching \`apps/web/src/lib/tx.ts\`)
- **Currency display:** MON + gas units only (no USD conversion, per \`docs/DECISIONS.md\` \`D14\`).

> **Monad gas rule:** Monad charges the full **gas limit**, not \`gasUsed\`. Below we show both what was actually paid (\`gasLimitSent × effectiveGasPrice\`) and what \`gasUsed × effectiveGasPrice\` would have been.
>
> **Honesty note:** \`Submit→Receipt (ms)\` is local client round-trip latency, **not** protocol finality.

## Per-action measurements

${mdTableHeader.join("\n")}
${mdTableRows.join("\n")}

## Limit charged vs. gas used — margin analysis

- **Total fee paid (limit-charged):** \`${formatMon(totalPaidLimitWei)} MON\`
- **Total if gas-used-charged:** \`${formatMon(totalIfUsedWei)} MON\`
- **Total margin overhead:** \`${formatMon(totalOverheadWei)} MON\`
- **Average \`gasLimitSent / gasUsed\`:** \`${avgLimitOverUsed.toFixed(2)}%\`
- **Peak \`gasUsed / gasEstimate\`:** \`${maxUsedOverEst.toFixed(2)}%\`
- **Recommendation:** ${recommendedMargin}. Explicit \`estimate × ${(Number(marginBps) / 10000).toFixed(2)}\` avoids wallet default over-provisioning (which can charge 2–10× more on Monad) while keeping reverts from under-estimation at zero.

## Raw CSV

\`\`\`csv
${csvContent.trimEnd()}
\`\`\`
`;

  const csvPath = resolve(outDir, "gas.csv");
  const mdPath = resolve(outDir, "gas.md");
  writeFileSync(csvPath, csvContent, "utf8");
  writeFileSync(mdPath, mdContent, "utf8");

  console.log(`\nSaved report to:`);
  console.log(`  - ${mdPath}`);
  console.log(`  - ${csvPath}`);
}

main().catch((err) => {
  console.error("Measurement failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
