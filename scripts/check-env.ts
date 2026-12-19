import "dotenv/config";
import { createPublicClient, fallback, formatEther, formatGwei, http, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const MONAD_TESTNET_CHAIN_ID = 10143;
const DEFAULT_RPC_URL = "https://testnet-rpc.monad.xyz";
const FALLBACK_RPC_URLS = [
  "https://monad-testnet.drpc.org",
  "https://rpc-testnet.monadinfra.com",
];

function isSet(val?: string): val is string {
  const s = val?.trim();
  return Boolean(s && !/^0x0+$/.test(s));
}

async function main() {
  const rpcUrl = process.env.RPC_URL?.trim() || DEFAULT_RPC_URL;
  const rpcUrls = [...new Set([rpcUrl, ...FALLBACK_RPC_URLS])];
  const client = createPublicClient({
    transport: fallback(rpcUrls.map((u) => http(u, { retryCount: 1 }))),
  });

  const t0 = performance.now();
  const [chainId, blockNumber, gasPrice] = await Promise.all([
    client.getChainId(),
    client.getBlockNumber(),
    client.getGasPrice(),
  ]);
  const rttMs = Math.round(performance.now() - t0);

  console.log("=== Monad Testnet RPC Preflight (read-only, 0 MON spent) ===");
  console.log(`RPC URL:       ${rpcUrl}`);
  console.log(`Chain ID:      ${chainId} ${chainId === MONAD_TESTNET_CHAIN_ID ? "(OK: Monad testnet)" : "(WARNING: NOT 10143!)"}`);
  console.log(`Latest block:  ${blockNumber}`);
  console.log(`Gas price:     ${Number(formatGwei(gasPrice)).toFixed(4)} gwei (${gasPrice} wei)`);
  console.log(`RPC roundtrip: ${rttMs} ms\n`);

  const contracts: [string, string | undefined][] = [
    ["FACTORY_ADDRESS", process.env.FACTORY_ADDRESS],
    ["EXISTING_ESCROW", process.env.EXISTING_ESCROW],
    ["DEMO_A_ADDRESS", process.env.DEMO_A_ADDRESS],
    ["DEMO_B_ADDRESS", process.env.DEMO_B_ADDRESS],
  ];

  console.log("=== v1 Native-MON Contract Addresses ===");
  for (const [label, addr] of contracts) {
    if (!isSet(addr)) {
      console.log(`  [PENDING] ${label.padEnd(18)} not set in scripts/.env`);
      continue;
    }
    const code = await client.getCode({ address: addr.trim() as Address });
    const deployed = Boolean(code && code !== "0x");
    console.log(`  [${deployed ? "LIVE   " : "NO CODE"}] ${label.padEnd(18)} ${addr.trim()}`);
  }

  const wallets: [string, string | undefined][] = [
    ["FOUNDER", process.env.FOUNDER_PRIVATE_KEY],
    ["BACKER1", process.env.BACKER1_PRIVATE_KEY],
    ["BACKER2", process.env.BACKER2_PRIVATE_KEY],
  ];
  if (isSet(process.env.PARALLEL_WALLET_KEYS)) {
    process.env.PARALLEL_WALLET_KEYS.split(",")
      .map((k) => k.trim())
      .filter(isSet)
      .forEach((k, idx) => wallets.push([`PARALLEL_${idx + 1}`, k]));
  }

  console.log("\n=== Wallet MON Balances (D29 shared 200 MON budget) ===");
  let totalWei = 0n;
  for (const [label, key] of wallets) {
    if (!isSet(key)) {
      console.log(`  [PENDING] ${label.padEnd(12)} not set in scripts/.env`);
      continue;
    }
    const acct = privateKeyToAccount(key.trim() as Hex);
    const bal = await client.getBalance({ address: acct.address });
    totalWei += bal;
    const status = bal > 0n ? "FUNDED " : "EMPTY  ";
    console.log(`  [${status}] ${label.padEnd(12)} ${acct.address} -> ${Number(formatEther(bal)).toFixed(6)} MON`);
  }
  if (totalWei > 0n) {
    console.log(`  Total across configured wallets: ${Number(formatEther(totalWei)).toFixed(6)} MON`);
  }
}

main().catch((err) => {
  console.error("Preflight check failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
