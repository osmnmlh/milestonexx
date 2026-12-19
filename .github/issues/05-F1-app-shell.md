---
title: "[F1] Web app shell, wallet & design direction"
labels: area:web, P0, needs-decision
owner: Skylowerr
---
**Owner:** @Skylowerr (Emirhan) · **Priority:** P0 · **Depends on:** —

### Context
`apps/web` skeleton builds (Next 15, wagmi v2, viem). Has ConnectBar, project list, project page draft, `useTx` helper (Monad gas rules).

### Tasks
- [ ] Run locally with `.env.local`; fix anything broken
- [ ] Layout, typography, color system, logo/wordmark
- [ ] Wallet connect + wrong-chain guard polished; add "Add Monad Testnet" fallback
- [ ] Global tx toast (pending / reverted reason / success + explorer link)

### 🟡 KARAR
- **D1** Product name & tagline
- **D12** Visual direction / brand colors
- **D13** UI language (TR / EN)

### Acceptance
- [ ] `npm run lint && npm run build` green; looks great in a 1080p screen recording (this UI is what the video shows)
