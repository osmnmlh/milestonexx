---
name: contract-development
description: Implement or change MilestoneX Solidity contracts (state machine, accounting, events, ABI) and their Foundry tests in contracts/.
---
1. Read docs/CONTRACT_SPEC.md and docs/DECISIONS.md. If the change touches D2/D3/D4/D9/D10/D11 and it is OPEN → ask the human first (AGENTS.md decision protocol).
2. Write/adjust tests first (`contracts/test/MilestoneEscrow.t.sol`; use `vm.warp` for windows, `deal` for tokens).
3. Keep invariants: one escrow+rights per project; payment and rights checkpoint atomic; pull refunds once; refund = C*(F-R)/F; investor rights ≤ pool; released ≤ target; yes-majority is never cancelled.
4. Monad: `block.timestamp` only, SafeERC20 only, no global hot storage, no reliance on mempool/historical state.
5. `forge fmt && forge build && forge test -vv`. Then run the contract-security skill / contract-auditor sub-agent.
6. ABI changed → `./script/export-abi.sh`, update docs/CONTRACT_SPEC.md "Interface", tell web owners in the PR.
