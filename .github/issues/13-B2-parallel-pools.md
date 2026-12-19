---
title: "[B2] Parallel pools evidence (honest measurement)"
labels: area:demo, P1, needs-decision, owner:goktug
owner: sudeeOz
---
**Owner:** @sudeeOz (Sudenur) · **Priority:** P1 · **Depends on:** #3

### Tasks
- [ ] Script (`scripts/parallel-pools.ts`, viem) sending independent fund/vote txs from several wallets to campaigns A and B concurrently (one in-flight tx per wallet — Monad reserve-balance rule)
- [ ] Log tx hash, block number, local submit→receipt ms; output `docs/measurements/parallel.md` + CSV
- [ ] One chart/screen: "independent campaigns land in the same blocks" — only if the data shows it

### 🟡 KARAR
- **D14** Include in the video or not

### Acceptance
- [ ] Reproducible script + raw log; no TPS/finality claims beyond Monad docs
