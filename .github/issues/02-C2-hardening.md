---
title: "[C2] Contract hardening: security review + missing tests"
labels: area:contracts, P0
owner: GoktugFerdi
---
**Owner:** Göktuğ Ferdi Uylaş · **Priority:** P0 · **Depends on:** #1

### Context
Use the `contract-security` skill and the `contract-auditor` sub-agent on `contracts/src`.

### Tasks
- [ ] Run the auditor; fix CRITICAL/HIGH, document MEDIUM/LOW in CONTRACT_SPEC
- [ ] Add tests: deadline edges (== vs >), vote exactly at reviewEnd, refund after completion, fundWithPermit with bad signature but existing allowance
- [ ] Invariant/fuzz: sum(refunds)+released ≤ funded across 3+ backers
- [ ] (If Foundry ≥ 1.8) enable `network = "monad"` and re-run tests

### 🟡 KARAR
- If the review suggests a behavior change (not just a bug fix) → ask before changing.

### Acceptance
- [ ] Auditor report pasted in the PR, tests green
