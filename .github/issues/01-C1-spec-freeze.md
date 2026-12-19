---
title: "[C1] Spec freeze: take contract decisions & align draft v0"
labels: area:contracts, P0, needs-decision
owner: osmnmlh
---
**Owner:** @osmnmlh (decisions) with @sudeeOz (code changes) · **Priority:** P0 · **Do first (0–30 min) · decision owner: @osmnmlh**
**Depends on:** —

### Context
Draft v0 contracts are implemented and tested (`contracts/src`, 22 tests). Before anyone builds on the ABI, the team must confirm the open contract choices. See docs/CONTRACT_SPEC.md and docs/DECISIONS.md.

### Tasks
- [ ] Walk the team through docs/CONTRACT_SPEC.md (5 min)
- [ ] Get answers for the decisions below, record them in docs/DECISIONS.md
- [ ] Change code/tests only where a decision differs from the current draft
- [ ] `forge test -vv` green, `./script/export-abi.sh`

### 🟡 KARAR (agent: STOP and ask the human)
- **D2** Funding asset: MockUSD ERC20 + permit (current) vs native testnet MON
- **D3** Approval mode for demo campaigns: Majority / Optimistic / one of each (current)
- **D4** Rights split investor/founder (current 20/80)
- **D9** Oversubscription: accept remaining (current) vs revert
- **D10** Evidence format: URL + keccak (current) / GitHub commit required / IPFS
- **D11** Arbiter in MVP: none (current) vs simple arbiter address

### Acceptance
- [ ] All six decisions `DECIDED` in docs/DECISIONS.md
- [ ] Tests green, ABI exported, P2/P3 notified of any interface change
