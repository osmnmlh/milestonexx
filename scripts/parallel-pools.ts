import "dotenv/config";
import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  createPublicClient,
  createWalletClient,
  fallback,
  formatEther,
  http,
  parseEther,
  type Abi,
  type Address,
  type Chain,
  type Hash,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { MilestoneEscrowAbi } from "../apps/web/src/abi/v1/MilestoneEscrow.ts";

const MONAD_TESTNET_CHAIN_ID = 10143;
const DEFAULT_RPC_URL = "https://testnet-rpc.monad.xyz";
const FALLBACK_RPC_URLS = [
  "https://monad-testnet.drpc.org",
  "https://rpc-testnet.monadinfra.com",
];
const EXPLORER_TX_BASE = "https://testnet.monadvision.com/tx/";

interface ParallelRow {
  round: number;
  campaignLabel: "A" | "B";
  campaignAddress: Address;
  action: string;
  walletLabel: string;
  walletAddress: Address;
  txHash: Hash;
  blockNumber: bigint;
  transactionIndex: number;
  gasEstimate: bigint;
  gasLimitSent: bigint;
  gasUsed: bigint;
  feePaidLimitWei: bigint;
  submitToReceiptMs: number;
}

interface PreparedTx {
  campaignLabel: "A" | "B";
  campaignAddress: Address;
  action: string;
  walletLabel: string;
  walletAddress: Address;
  client: ReturnType<typeof createWalletClient>;
  gasEstimate: bigint;
  gasLimitSent: bigint;
  functionName: "fund" | "approve";
  args: readonly unknown[];
  value: bigint;
}

function printHelp() {
  console.log(`
MilestoneX v1 Native-MON Parallel Pools Evidence Script (#13 [B2])
Targets the selected v1 contracts (PR #34, apps/web/src/abi/v1).
Sends concurrent independent native-MON fund() or approve(phase) transactions from
multiple distinct wallets to Campaign A and Campaign B (strictly ONE in-flight tx per
wallet to respect Monad's reserve-balance rule).

Usage:
  cd scripts
  npm run measure:parallel              # auto-detects Funding -> fund, Review -> approve
  npm run measure:parallel -- --mode=fund
  npm run measure:parallel -- --mode=approve

Environment variables:
  RPC_URL                Monad testnet RPC (default: ${DEFAULT_RPC_URL})
  DEMO_A_ADDRESS         Campaign A v1 escrow address (#3)
  DEMO_B_ADDRESS         Campaign B v1 escrow address (#3)
  FOUNDER_PRIVATE_KEY    Optional: founder key to auto-prepare offer+accept if Funding
  PARALLEL_WALLET_KEYS   Comma-separated 0x... private keys (2+ distinct wallets;
                         defaults to BACKER1_PRIVATE_KEY,BACKER2_PRIVATE_KEY)
  PARALLEL_FUND_MON      Native MON per wallet offer/fund when preparing (default: 0.01)
  GAS_MARGIN_BPS         Gas limit multiplier in bps (default: 11500 = 1.15x)
  MAX_TOTAL_MON          Hard cap on total gas MON for the burst (default: 0.15)
  RESERVE_COOLDOWN_MS    Cooldown after prep txs before burst (default: 1500)

Outputs:
  docs/measurements/parallel.md   Honest Markdown report (+ same-block chart only if observed)
  docs/measurements/parallel.csv  Raw CSV log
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

function parseModeArg(): "auto" | "fund" | "approve" {
  const flag = process.argv.find((a) => a.startsWith("--mode="));
  if (!flag) return "auto";
  const val = flag.split("=")[1];
  if (val === "auto" || val === "fund" || val === "approve") return val;
  throw new Error(`Invalid --mode=${val}. Use auto, fund, or approve.`);
}

async function main() {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    printHelp();
    return;
  }

  const modeArg = parseModeArg();
  const rpcUrl = process.env.RPC_URL?.trim() || DEFAULT_RPC_URL;
  const demoA = requireEnv("DEMO_A_ADDRESS") as Address;
  const demoB = requireEnv("DEMO_B_ADDRESS") as Address;
  const marginBps = BigInt(process.env.GAS_MARGIN_BPS?.trim() || "11500");
  const maxTotalMonStr = process.env.MAX_TOTAL_MON?.trim() || "0.15";
  const maxTotalMonWei = parseEther(maxTotalMonStr);
  const reserveCooldownMs = Number(process.env.RESERVE_COOLDOWN_MS?.trim() || "1500");
  const fundMonStr = process.env.PARALLEL_FUND_MON?.trim() || "0.01";
  const fundTotalWei = parseEther(fundMonStr);

  if (demoA.toLowerCase() === demoB.toLowerCase()) {
    throw new Error("DEMO_A_ADDRESS and DEMO_B_ADDRESS must be two distinct campaign escrows.");
  }

  const rawKeys = process.env.PARALLEL_WALLET_KEYS?.trim()
    ? process.env.PARALLEL_WALLET_KEYS.split(",").map((k) => k.trim()).filter(Boolean)
    : [requireEnv("BACKER1_PRIVATE_KEY"), requireEnv("BACKER2_PRIVATE_KEY")];

  if (rawKeys.length < 2) {
    throw new Error("At least 2 distinct wallets are required (1 in-flight tx per wallet).");
  }

  const accounts = rawKeys.map((k) => privateKeyToAccount(k as Hex));
  const uniqueAddrs = new Set(accounts.map((a) => a.address.toLowerCase()));
  if (uniqueAddrs.size !== accounts.length) {
    throw new Error("All PARALLEL_WALLET_KEYS must be distinct wallets (Monad reserve-balance rule: 1 tx per wallet).");
  }

  const founderKeyRaw = process.env.FOUNDER_PRIVATE_KEY?.trim();
  const founderAccount =
    founderKeyRaw && !/^0x0+$/.test(founderKeyRaw) ? privateKeyToAccount(founderKeyRaw as Hex) : undefined;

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

  // Inspect on-chain v1 states and currentMilestone of Campaign A and Campaign B
  const [stateA, stateB, phaseA, phaseB] = (await Promise.all([
    publicClient.readContract({ address: demoA, abi: MilestoneEscrowAbi, functionName: "state" }),
    publicClient.readContract({ address: demoB, abi: MilestoneEscrowAbi, functionName: "state" }),
    publicClient.readContract({ address: demoA, abi: MilestoneEscrowAbi, functionName: "currentMilestone" }),
    publicClient.readContract({ address: demoB, abi: MilestoneEscrowAbi, functionName: "currentMilestone" }),
  ])) as [number, number, bigint, bigint];

  const resolveAction = (state: number, label: "A" | "B"): "fund" | "approve" => {
    if (modeArg === "fund") {
      if (state !== 0) throw new Error(`Campaign ${label} is not in Funding state (state=${state}).`);
      return "fund";
    }
    if (modeArg === "approve") {
      if (state !== 2) throw new Error(`Campaign ${label} is not in Review state (state=${state}).`);
      return "approve";
    }
    if (state === 0) return "fund";
    if (state === 2) return "approve";
    throw new Error(`Campaign ${label} is in state=${state}; expected Funding (0) or Review (2).`);
  };

  const actionA = resolveAction(stateA, "A");
  const actionB = resolveAction(stateB, "B");

  console.log(`Connected to chain ${chainId} (${rpcUrl})`);
  console.log(`Campaign A (${demoA}): state=${stateA} phase=${phaseA} -> ${actionA}`);
  console.log(`Campaign B (${demoB}): state=${stateB} phase=${phaseB} -> ${actionB}`);
  console.log(`Wallets: ${accounts.length} distinct accounts (1 concurrent tx per wallet) | MAX_TOTAL_MON=${maxTotalMonStr}\n`);

  const walletClients = accounts.map((account) =>
    createWalletClient({ account, chain: monadTestnet, transport }),
  );
  const founderClient = founderAccount
    ? createWalletClient({ account: founderAccount, chain: monadTestnet, transport })
    : undefined;

  // Optional prep for Funding mode: ensure each wallet has an accepted, unfunded agreement before concurrent fund() burst.
  let didPrepTx = false;
  for (let i = 0; i < accounts.length; i++) {
    const campaignLabel: "A" | "B" = i % 2 === 0 ? "A" : "B";
    const campaignAddress = campaignLabel === "A" ? demoA : demoB;
    const fn = campaignLabel === "A" ? actionA : actionB;
    if (fn !== "fund") continue;

    const ag = (await publicClient.readContract({
      address: campaignAddress,
      abi: MilestoneEscrowAbi,
      functionName: "agreements",
      args: [accounts[i].address],
    })) as readonly [Hex, bigint, bigint, bigint, bigint, bigint, number, boolean, boolean, boolean];

    const [, , , , , , , accepted, funded] = ag;
    if (funded) {
      throw new Error(`wallet-${i + 1} (${accounts[i].address}) already funded Campaign ${campaignLabel}.`);
    }
    if (!accepted) {
      if (!founderClient || !founderAccount) {
        throw new Error(
          `wallet-${i + 1} has no accepted offer on Campaign ${campaignLabel}. Set FOUNDER_PRIVATE_KEY to auto-prepare offer+accept, or pre-accept offers first.`,
        );
      }
      const [mCount, fundingDeadline] = (await Promise.all([
        publicClient.readContract({ address: campaignAddress, abi: MilestoneEscrowAbi, functionName: "milestoneCount" }),
        publicClient.readContract({ address: campaignAddress, abi: MilestoneEscrowAbi, functionName: "fundingDeadline" }),
      ])) as [bigint, bigint];

      const n = Number(mCount);
      const basePart = fundTotalWei / BigInt(n);
      const parts = Array.from({ length: n }, (_, idx) =>
        idx === n - 1 ? fundTotalWei - basePart * BigInt(n - 1) : basePart,
      );

      const estOffer = await publicClient.estimateContractGas({
        address: campaignAddress,
        abi: MilestoneEscrowAbi as Abi,
        functionName: "offer",
        args: [parts, 100, fundingDeadline],
        account: accounts[i],
      });
      const offerHash = await walletClients[i].writeContract({
        address: campaignAddress,
        abi: MilestoneEscrowAbi as Abi,
        functionName: "offer",
        args: [parts, 100, fundingDeadline],
        gas: (estOffer * marginBps) / 10_000n,
        chain: monadTestnet,
        account: accounts[i],
      });
      await publicClient.waitForTransactionReceipt({ hash: offerHash });

      const updatedAg = (await publicClient.readContract({
        address: campaignAddress,
        abi: MilestoneEscrowAbi,
        functionName: "agreements",
        args: [accounts[i].address],
      })) as readonly unknown[];
      const offerId = updatedAg[0] as Hex;

      const estAccept = await publicClient.estimateContractGas({
        address: campaignAddress,
        abi: MilestoneEscrowAbi as Abi,
        functionName: "accept",
        args: [accounts[i].address, offerId],
        account: founderAccount,
      });
      const acceptHash = await founderClient.writeContract({
        address: campaignAddress,
        abi: MilestoneEscrowAbi as Abi,
        functionName: "accept",
        args: [accounts[i].address, offerId],
        gas: (estAccept * marginBps) / 10_000n,
        chain: monadTestnet,
        account: founderAccount,
      });
      await publicClient.waitForTransactionReceipt({ hash: acceptHash });
      didPrepTx = true;
      console.log(`[prep] accepted ${fundMonStr} MON offer for wallet-${i + 1} on Campaign ${campaignLabel}`);
      await sleep(reserveCooldownMs);
    }
  }
  if (didPrepTx) {
    console.log(`[prep] waiting ${reserveCooldownMs}ms reserve-balance cooldown before concurrent burst...\n`);
    await sleep(reserveCooldownMs);
  }

  // Pre-simulate, estimate gas & check MON balance for every wallet BEFORE concurrent burst.
  const gasPrice = await publicClient.getGasPrice();
  const prepared: PreparedTx[] = [];

  for (let i = 0; i < accounts.length; i++) {
    const campaignLabel: "A" | "B" = i % 2 === 0 ? "A" : "B";
    const campaignAddress = campaignLabel === "A" ? demoA : demoB;
    const fn = campaignLabel === "A" ? actionA : actionB;
    const account = accounts[i];

    let args: readonly unknown[] = [];
    let value = 0n;
    if (fn === "fund") {
      const ag = (await publicClient.readContract({
        address: campaignAddress,
        abi: MilestoneEscrowAbi,
        functionName: "agreements",
        args: [account.address],
      })) as readonly unknown[];
      value = ag[1] as bigint; // agreed total wei
    } else {
      args = [campaignLabel === "A" ? phaseA : phaseB];
    }

    await publicClient.simulateContract({
      address: campaignAddress,
      abi: MilestoneEscrowAbi as Abi,
      functionName: fn,
      args,
      value,
      account,
    });
    const gasEstimate = await publicClient.estimateContractGas({
      address: campaignAddress,
      abi: MilestoneEscrowAbi as Abi,
      functionName: fn,
      args,
      value,
      account,
    });
    const gasLimitSent = (gasEstimate * marginBps) / 10_000n;
    const monBalance = await publicClient.getBalance({ address: account.address });
    const maxCost = value + gasLimitSent * gasPrice;
    if (monBalance < maxCost) {
      throw new Error(
        `Insufficient MON on wallet-${i + 1} (${account.address}): have ${formatMon(monBalance)}, need >= ${formatMon(maxCost)} (value + gas).`,
      );
    }

    prepared.push({
      campaignLabel,
      campaignAddress,
      action: fn === "fund" ? "fund (native MON)" : `approve (#${args[0]})`,
      walletLabel: `wallet-${i + 1}`,
      walletAddress: account.address,
      client: walletClients[i],
      gasEstimate,
      gasLimitSent,
      functionName: fn,
      args,
      value,
    });
  }

  // Enforce combined MAX_TOTAL_MON gas cap before firing any burst tx (D29 budget protection)
  const totalEstimatedBurstGasWei = prepared.reduce((acc, item) => acc + item.gasLimitSent * gasPrice, 0n);
  if (totalEstimatedBurstGasWei > maxTotalMonWei) {
    throw new Error(
      `Budget guard (MAX_TOTAL_MON=${maxTotalMonStr}): estimated burst gas ${formatMon(totalEstimatedBurstGasWei)} MON exceeds cap. Aborting before send.`,
    );
  }

  // Fire ALL distinct wallets concurrently (1 in-flight tx per wallet)
  console.log(`Broadcasting ${prepared.length} concurrent v1 transactions across Campaigns A & B...\n`);
  const rows: ParallelRow[] = await Promise.all(
    prepared.map(async (item) => {
      const t0 = performance.now();
      const txHash = await item.client.writeContract({
        address: item.campaignAddress,
        abi: MilestoneEscrowAbi as Abi,
        functionName: item.functionName,
        args: item.args,
        value: item.value,
        gas: item.gasLimitSent,
        chain: monadTestnet,
        account: item.client.account!,
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash });
      const submitToReceiptMs = Math.round(performance.now() - t0);
      if (receipt.status !== "success") {
        throw new Error(`Reverted tx for ${item.walletLabel} on Campaign ${item.campaignLabel}: ${txHash}`);
      }
      const effPrice = receipt.effectiveGasPrice ?? 0n;
      const row: ParallelRow = {
        round: 1,
        campaignLabel: item.campaignLabel,
        campaignAddress: item.campaignAddress,
        action: item.action,
        walletLabel: item.walletLabel,
        walletAddress: item.walletAddress,
        txHash,
        blockNumber: receipt.blockNumber,
        transactionIndex: receipt.transactionIndex,
        gasEstimate: item.gasEstimate,
        gasLimitSent: item.gasLimitSent,
        gasUsed: receipt.gasUsed,
        feePaidLimitWei: item.gasLimitSent * effPrice,
        submitToReceiptMs,
      };
      console.log(
        `[OK] Campaign ${row.campaignLabel} | ${row.walletLabel} | ${row.action.padEnd(18)} | block=${row.blockNumber} (idx ${row.transactionIndex}) | ${row.submitToReceiptMs}ms | ${row.txHash}`,
      );
      return row;
    }),
  );

  rows.sort((a, b) =>
    a.blockNumber === b.blockNumber
      ? a.transactionIndex - b.transactionIndex
      : a.blockNumber < b.blockNumber
        ? -1
        : 1,
  );

  // Honest same-block analysis
  const byBlock = new Map<bigint, ParallelRow[]>();
  for (const r of rows) {
    const list = byBlock.get(r.blockNumber) ?? [];
    list.push(r);
    byBlock.set(r.blockNumber, list);
  }
  const sharedBlocks = [...byBlock.entries()].filter(([, list]) => {
    const campaigns = new Set(list.map((r) => r.campaignLabel));
    return campaigns.has("A") && campaigns.has("B");
  });

  const blockNums = [...byBlock.keys()].sort((a, b) => (a < b ? -1 : 1));
  const blockSpan = blockNums.length > 1 ? Number(blockNums[blockNums.length - 1] - blockNums[0]) + 1 : 1;

  // Build CSV
  const outDir = resolve(process.cwd(), "..", "docs", "measurements");
  mkdirSync(outDir, { recursive: true });

  const csvHeader = [
    "round",
    "campaign_label",
    "campaign_address",
    "action",
    "wallet_label",
    "wallet_address",
    "block_number",
    "tx_index",
    "gas_estimate",
    "gas_limit_sent",
    "gas_used",
    "fee_paid_limit_mon",
    "submit_to_receipt_ms",
    "tx_hash",
  ].join(",");

  const csvLines = rows.map((r) =>
    [
      r.round.toString(),
      r.campaignLabel,
      r.campaignAddress,
      `"${r.action}"`,
      r.walletLabel,
      r.walletAddress,
      r.blockNumber.toString(),
      r.transactionIndex.toString(),
      r.gasEstimate.toString(),
      r.gasLimitSent.toString(),
      r.gasUsed.toString(),
      formatMon(r.feePaidLimitWei),
      r.submitToReceiptMs.toString(),
      r.txHash,
    ].join(","),
  );
  const csvContent = [csvHeader, ...csvLines].join("\n") + "\n";

  // Build Markdown report
  const nowIso = new Date().toISOString();
  const commitHash = getGitCommit();

  const mdRows = rows.map((r) => {
    const shortHash = `${r.txHash.slice(0, 10)}…${r.txHash.slice(-6)}`;
    return `| Campaign ${r.campaignLabel} | ${r.walletLabel} | ${r.action} | \`${r.blockNumber}\` | ${r.transactionIndex} | ${r.gasUsed.toLocaleString("en-US")} | ${formatMon(r.feePaidLimitWei)} | ${r.submitToReceiptMs} | [${shortHash}](${EXPLORER_TX_BASE}${r.txHash}) |`;
  });

  let blockChartSection: string;
  if (sharedBlocks.length > 0) {
    const lines = blockNums.map((bn) => {
      const items = (byBlock.get(bn) ?? [])
        .map((r) => `[Campaign ${r.campaignLabel}:${r.walletLabel}#${r.transactionIndex}]`)
        .join("  ");
      const marker = sharedBlocks.some(([sb]) => sb === bn) ? "  <-- A & B in SAME block" : "";
      return `Block ${bn}: ${items}${marker}`;
    });
    blockChartSection = `## Observed block landing (independent campaigns in the same block)

Both Campaign A (\`${demoA}\`) and Campaign B (\`${demoB}\`) had independent transactions included in **${sharedBlocks.length} shared block(s)** across a ${blockSpan}-block window. Because each campaign deploys its own isolated \`MilestoneEscrow\` + \`ProjectRights\` storage (no global hot mapping), these transactions touch disjoint state slots.

\`\`\`text
${lines.join("\n")}
\`\`\`
`;
  } else {
    const lines = blockNums.map((bn) => {
      const items = (byBlock.get(bn) ?? [])
        .map((r) => `[Campaign ${r.campaignLabel}:${r.walletLabel}#${r.transactionIndex}]`)
        .join("  ");
      return `Block ${bn}: ${items}`;
    });
    blockChartSection = `## Observed block landing

In this run, transactions landed across **${blockNums.length} distinct block(s)** (span: ${blockSpan} blocks) without Campaign A and Campaign B sharing the exact same block (e.g. RPC broadcast timing across 300 ms Monad blocks). Reported honestly without fabricating a same-block claim.

\`\`\`text
${lines.join("\n")}
\`\`\`
`;
  }

  const mdContent = `# MilestoneX v1 Native-MON Parallel Pools Evidence (Monad Testnet)

- **Date (UTC):** ${nowIso}
- **Git commit:** \`${commitHash}\`
- **Chain ID:** \`${chainId}\` (Monad testnet)
- **RPC:** \`${rpcUrl}\`
- **ABI:** \`apps/web/src/abi/v1/\` (PR #34 native MON escrow)
- **Campaign A:** \`${demoA}\`
- **Campaign B:** \`${demoB}\`
- **Concurrency model:** ${rows.length} distinct wallets, strictly **1 in-flight tx per wallet** (Monad reserve-balance rule)

> **Honesty notice:**
> - \`Submit→Receipt (ms)\` is local client round-trip latency, **not** protocol finality.
> - We make **no TPS or protocol finality claims** beyond the official Monad documentation (300 ms block time, 600 ms finality per \`docs/MONAD.md\`).
> - Same-block inclusion shows both independent campaign contracts can be processed concurrently with disjoint state; it is not a benchmark of Monad's maximum throughput.

## Transaction log

| Campaign | Wallet | Action | Block | Tx Index | Gas Used | Fee Paid [Limit] (MON) | Submit→Receipt (ms) | Tx Hash |
|---|---|---|---:|---:|---:|---:|---:|---|
${mdRows.join("\n")}

${blockChartSection}
## Raw CSV

\`\`\`csv
${csvContent.trimEnd()}
\`\`\`
`;

  const csvPath = resolve(outDir, "parallel.csv");
  const mdPath = resolve(outDir, "parallel.md");
  writeFileSync(csvPath, csvContent, "utf8");
  writeFileSync(mdPath, mdContent, "utf8");

  console.log(`\nSaved parallel-pools report to:`);
  console.log(`  - ${mdPath}`);
  console.log(`  - ${csvPath}`);
  console.log(
    sharedBlocks.length > 0
      ? `Result: Campaign A & B shared ${sharedBlocks.length} block(s)!`
      : `Result: Landed across ${blockNums.length} block(s) (span=${blockSpan}); no exact same-block overlap in this run.`,
  );
}

main().catch((err) => {
  console.error("Parallel-pools measurement failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
