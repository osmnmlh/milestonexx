---
title: "[B1] Gas cost per action — real measurement on Monad testnet"
labels: area:demo, P1, needs-decision, owner:goktug
owner: sudeeOz
---
**Owner:** @sudeeOz (Sudenur) · **Priority:** P1 · **Depends on:** #3

### Context
For the "why Monad" part of the video we want real numbers, not claims: what does each user action cost on Monad testnet? Remember: **Monad charges the gas LIMIT, not gas used** — measure both and the effect of our ×1.15 limit in `apps/web/src/lib/tx.ts`.

### Tasks
- [ ] Script (`scripts/measure-gas.ts`, viem) that runs fund / fundWithPermit / submitMilestone / vote / finalizeMilestone / claimRefund on a test campaign from team wallets
- [ ] Per action: gasUsed, gas limit sent, effective gas price, fee paid in MON (from receipts), tx hash
- [ ] Output `docs/measurements/gas.md` (table + raw CSV) with date/time and commit hash
- [ ] Compare "limit charged vs used" → recommend the margin (keep or change 1.15)

### 🟡 KARAR
- **D14** Do these numbers go into the video (segment / single slide / skip)?
- Any USD conversion shown? (MON has no "real" testnet price — recommended: show MON + gas units only)

### Acceptance
- [ ] Reproducible script + raw data committed; every number traceable to a tx hash
