# Why Monad (use only facts we can source)

## Network facts (https://monad.xyz, https://docs.monad.xyz/ai/current-facts)
- New block every **300 ms**; finality **600 ms** (2 slots), speculative finality 300 ms.
- ~**10,000 TPS** design capacity; network fees a **fraction of a cent**.
- **Bytecode-compatible with Ethereum** — Solidity, OpenZeppelin, Foundry, wagmi/viem work as-is.
- Mainnet live since Nov 24, 2025 (chain 143). Testnet chain **10143**, RPC `https://testnet-rpc.monad.xyz`.
- Optimistic **parallel execution** + pipelined (asynchronous) consensus/execution.

## How MilestoneX uses it (the pitch)
| Monad property | Product consequence |
|---|---|
| 600 ms finality | A vote reaches majority and the tranche + rights land almost immediately — shown in the video with real tx hashes |
| Sub-cent fees | A 10 mUSD student/supporter contribution and a vote cost less than a cent → micro-backers are viable |
| Parallel execution | One escrow + rights contract per project: different campaigns touch disjoint state and can execute in parallel; no global hot storage in fund/vote/payout paths |
| EVM bytecode compatible | Shipped in a day with OpenZeppelin + Foundry; portable audits/tooling |
| P256 precompile (`0x0100`) | Roadmap: passkey wallets for students (no seed phrase) |

## Versus other ecosystems (keep claims qualitative unless sourced)
- **Ethereum L1:** same EVM tooling, but ~12 s blocks and multi-minute finality make a live
  "vote → paid" moment and micro-contributions impractical.
- **Optimistic/ZK L2s:** cheap and EVM, but depend on a sequencer for soft confirmations and on L1
  for final settlement; Monad gives L1 finality directly.
- **Non-EVM high-performance chains:** fast, but require new languages/tooling; we'd lose OZ/Foundry.

## Monad-specific engineering we handled (shows depth to the jury)
- **Gas limit is charged** → web sets explicit gas = estimate × 1.15 (`apps/web/src/lib/tx.ts`).
- **Reserve balance** → never fire two txs from one wallet within ~3 blocks; one-tx native `fund()` (no token approval step).
- **300 ms blocks** → all windows use `block.timestamp`.
- **2300-gas stipend** may fail → SafeERC20 only.

## Honesty rules
No measured TPS/latency claims without a reproducible log. Local submit→receipt times are not
protocol finality. Quote the docs numbers as "per Monad docs".
