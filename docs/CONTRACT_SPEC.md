# Native MON contracts · v1

**Status** · Implemented in `contracts/src` (#34), [deployed on Monad testnet](../README.md#monad-testnet--chain-10143) (#45) and used by the main web pages (#44). Automated review done (see end of file); no human audit yet. Use the three ABIs in `apps/web/src/abi/v1/` together.

## Integration sequence for #29

1. Read `getMilestone(i)` (zero-based) and disclose the full fee schedule from `exitRateBps(i)`. The short demo uses 0.020/0.040/0.040 MON targets and 0.012/0.024/0.024 MON minimums. No upfront transfer. A buyer may choose zero for individual phases.
2. Investor calls `offer(partsWei, units, expirySecondsUTC)` and founder reads `agreements(investor)` and `getTranches(investor)` at the same block. One funded agreement per wallet per project. Unaccepted offers can be replaced. Founder calls `accept(investor, expectedId)` with the exact bytes32 offer ID they reviewed. The investor calls `fund()` with the full agreed total as native value before expiry. Anyone may free an unused reservation with `expireOffer(investor)` after expiry or funding closes.
3. Founder calls `start()` once funding is ready. Anyone can start a funded campaign from the funding deadline through the first submission deadline. Founder calls `submitMilestone(evidenceHash, uri)` before or at the submission deadline. Anyone may call `cancelExpired()` after missed delivery. The founder can call `stop()` before completion.
4. A funded investor whose `next` equals the current phase can call `approve(i)` or `reject(i, reasonCode)` strictly before reviewEnd. Use a public bytes32 reason code without personal data. Once approved wei meet the minimum, anyone can call `settle(investor, i)` for each approved tranche, including after termination. Anyone can call `finalizeMilestone()` at or after reviewEnd.
5. Read `refundableOf(investor)` for protected claims and call `claimRefund()` from the funding wallet. For voluntary exits during Active, show both values from `withdrawalQuote(investor)` before calling `withdraw(i)`. Anyone can trigger `claimFees()`, which only pays the founder. Pending and settled commitments are included in `committedOf`. Use `totalFunded - totalReleased - totalRefunded - feesClaimed` for tracked escrow liabilities.
6. Read the project's `rights()` contract. Each unit represents 0.01% of 10,000 test units. `balanceOf` reports vested investor units or the founder's unallocated balance. `reserved` shows the unpaid reservation. Vested units are rounded down once on cumulative payment, including out-of-order settlement.

## AI report and notification

The platform operator publishes a report using the [AI backend](../backend/ai-review/README.md). For optional anchoring, configure a separate trusted `REPORTER_ADDRESS` at deployment. That wallet calls `publishReport(i, evidenceHash, reportHash)` during the review window. Use the phase's exact on-chain evidenceHash and the backend's SHA-256 of canonicalJson. A zero reporter disables anchoring. Check the configured reporter's identity before relying on it.

The signed-in investor sees an in-page notification while viewing a pending phase with a full GitHub commit URL and a configured `NEXT_PUBLIC_AI_REVIEW_URL`. Only an advisory report matching the escrow, chain, phase and evidence URL is shown. The client checks the on-chain digest if present and labels unanchored reports. The digest alone cannot prove work quality. No browser key, automatic payment, or automatic operator transaction is involved.

## Core rules
- Each project has isolated escrow and rights state. Factory is discovery only.
- **No monetary funding cap:** project and milestone budgets are goals/minimums, never maximums. A 100 MON phase may receive 300 MON; investors choose any positive amount they can afford and founder accepts exact terms. The demo uses small amounts because faucet balance is limited, not because the protocol caps funds.
- An offer specifies investor, project, exact native MON tranche amount for each phase, reserved project-right allocation, and expiry. Founder accepts before investor deposits the exact agreed total. Terms are frozen after acceptance; new commitments cannot dilute existing agreements. Offer expiry releases unused reservations.
- Rights are non-transferable testnet units, not legal shares. The total allocation cannot exceed 100% of project units, but this is not a monetary cap. Founder retains unallocated units. Earned rights persist; unused reservations are released on exit.
- Milestone evidence is a GitHub commit or demo URL with a commitment. AI report is advisory, Turkish, with positive/negative/unknown findings and sources. Report hash integrity is optional in demo; no AI or platform authority over funds. Missing AI does not block manual review.

## Payment mechanics
1. Investor funds the accepted agreement into the specific project escrow. Store each investor's exact unpaid tranches separately; never aggregate funding as power over other wallets.
2. Founder submits evidence. Review opens (120 s demo). Each investor independently approves their own current tranche or rejects and exits; silence is not approval. Approval cannot be repeated or transferred.
3. A milestone's minimum approval budget is immutable in its terms. Approvals before deadline count toward this minimum. Below threshold nothing is payable; once threshold reached, authorized tranches become irrevocably payable (including later approvals before deadline). Use individual pull/permissionless settlement, no loop over investors. Only actual payment of a tranche updates its corresponding rights atomically; revert both on failure.
4. Rejection and timeout unlock that investor's remaining unreleased, uncommitted funds to their original funding wallet. Other investors continue. If review ends without threshold, pending authorizations are void and unspent funds become refundable; failed project terminates. Founder may stop due to funding shortfall but cannot cancel payable authorizations. Outstanding authorized payments and refunds remain claimable after phase advance/termination.
5. Any finalized phase may advance after review expiry; approved payable tranches can be settled later. No next-phase payout before its independent approval conditions. Review and offer expiry use block.timestamp.
6. Store amounts in wei, exact integer agreed allocations. Ensure escrow liabilities are conserved, never use total native balance as an entitlement. No owner sweep, no private keys. Use checks-effects-interactions and reentrancy guard; native MON call or pull payments as appropriate. Rights vest proportional to actual agreed paid capital per investor using cumulative precision math.

## Dynamic voluntary exit (D45)
- Apply only to an optional voluntary exit while project is active and outside review. For 3 phases: 5%, 3%, 1% of the investor's **uncommitted remaining principal**; for N > 1, rateBps = 500 - floor(400 * phaseIndex / (N - 1)), zero-based; single phase 500 bps. Fixed terms are disclosed before funding. Use Math.mulDiv for fee calculation, then refund = uncommitted - fee. The founder receives a separately tracked claim for the fee; it does not mint rights. No deductions from payable claims or already vested rights.
- Protected exit paths (rejection in review, review timeout, delivery missed, threshold failed, founder/project cancellation) have zero fee. Derive reason from contract state, not caller-provided labels; preserve already payable claims. No second AI or arbitration. Emit exit/refund/fee accounting events and prevent repeat withdrawal. Include tests for 5/3/1 rates, zero-fee paths, rounding and conservation.
- Backend `/exit-quote` is an illustrative preview only. Actual settlement must use contract state, not the backend.

## Demo
0.1 MON and 0.01 MON are examples only. Prepare fresh campaigns before recording; configurable funding and phase submission deadlines (D5). Demo both approved tranche + vested rights, and investor exit/refund while another continues. Show actual explorer links.

## Required acceptance tests
- Unlimited target overfunding; exact offer/deposit; expired or unauthorized offer; immutable terms and no dilution; reservations cannot exceed allowed rights; reject/expiry release only unused rights.
- Separate investor approvals; no whale control; minimum threshold; deadline equality; later individual approvals; partial refunds; duplicate vote/settlement/refund; founder termination cannot erase payable claim.
- No payout before threshold; failed transfer rolls back rights; individual settlement/refund and outstanding claim after phase advance; liability invariant paid + refunded + owed/locked <= deposited; actual amounts and ratios, rounding.
- Re-export ABI and notify frontend; verify native testnet deploy with real tx IDs. Until then v0 code/tests/ABI are historical and must not be presented as v1.

## Automated review of the merged v1 contracts (2026-12-19)
No critical/high findings. Invariant fuzzing (≈15k random calls, 4 investors) held: balance == funded − released − refunded − feesClaimed; drain always ends at zero balance and zero reserved rights. Known limits, to disclose rather than claim otherwise:
- **Sock-puppet minimum (M):** a founder-controlled wallet can fund and approve to reach a phase minimum; approvals stay individual, but the minimum is not a guarantee against a hostile founder.
- **Rejecting founder wallet (L):** if the founder address rejects MON, approved tranches and fees stay in escrow and reserved rights do not vest. Use an EOA founder.
- **Late finalize (L):** finalize right at `reviewEnd`; a finalize after the next submit deadline lets anyone `cancelExpired`.
- **Unfunded accepted offer (L):** pins its rights until expiry; founders should accept only short-expiry offers.
- **Exit fee (L):** investors can wait for review and `reject` fee-free, so D45 mainly applies before submission.
- **Reservations of inactive investors (L)** stay until they call `claimRefund`; `backerCount` is never decremented (show it as "funded backers", not "active").
