---
name: contract-security
description: Review MilestoneX contracts for access control, reentrancy, accounting, deadline and voting exploits; add regression tests before deployment.
---
Map every external function to: allowed caller, allowed state, effects, external calls.
Attack list: double vote, vote by non-backer, vote after window, double release, repeat finalize, double refund, refund after completion, founder self-funding, deposit after Active, oversubscription rounding, stuck dust, payout revert leaving rights advanced, forced token transfers inflating refunds (we use tracked F/R, not balanceOf), reentrant token, cancel while yes-majority exists, deadline edge (== vs >).
For each finding: severity (CRITICAL/HIGH/MEDIUM/LOW), reproduction (a failing Foundry test), fix. Never claim "audited" or production-safe.
