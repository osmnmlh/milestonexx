---
name: web3-integration
description: Build or debug the MilestoneX Next.js app (apps/web): wagmi/viem wallet, chain guard, contract reads/writes from generated ABIs, tx states.
---
- ABIs: `apps/web/src/abi/*.ts` (generated, `as const` → typed reads). Addresses: `src/lib/contracts.ts` from `.env.local`. Chain: `src/lib/chain.ts`.
- Writes go through `useTx()` (`src/lib/tx.ts`): simulate → estimate → gas ×1.15 → write → wait receipt → refetch. It shows pending / revert reason / success + explorer link and a *local* timing.
- Never fire two txs from one wallet without awaiting the receipt (Monad reserve balance). Prefer `fundWithPermit` (signTypedData) over approve+fund.
- Reads: `useReadContracts` batched; live pages poll ~1.5 s or use `watchContractEvent` over WebSocket.
- Show only valid actions for (state × role): Funding→fund (not founder) / cancelExpired after deadline; Active→founder submit / anyone cancelExpired after deadline; Review→backer vote once / anyone finalize; Cancelled→claimRefund; Completed→none.
- Disclose risks in UI: majority rule, deadlines, "rights are non-transferable testnet units".
- `npm run lint && npm run build` before PR. No private keys in client except an explicitly labeled testnet burner (decision D6).
