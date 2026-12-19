---
title: "[F2] Project page: funding, milestones, vote, actions by state"
labels: area:web, P0
owner: Skylowerr
---
**Owner:** @Skylowerr (Emirhan) · **Priority:** P0 · **Depends on:** #5, #3

### Tasks
- [ ] Finish `/p/[escrow]`: header stats (funded/target, released, in escrow), milestone timeline with status, evidence link+hash, yes/no bars vs total funded with 50% line, countdown to reviewEnd
- [ ] Actions per (state × role) from `web3-integration` skill; founder submit form (URL → keccak hash)
- [ ] Rights panel: my units, founder units, "rights follow money" explainer
- [ ] Risk disclosure box (majority rule, deadlines, non-transferable testnet units)
- [ ] Use `fundWithPermit` (signTypedData) if D2 = MockUSD
- [ ] Map custom errors (AlreadyVoted, VotingClosed, NotBacker, FundingClosed, WrongState, NotFounder…) to clear messages; insufficient MON for gas → guidance

### Acceptance
- [ ] Full testnet flow from UI: fund → submit → vote → finalize → rights visible; reject → refund
