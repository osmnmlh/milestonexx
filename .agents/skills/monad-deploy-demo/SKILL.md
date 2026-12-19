---
name: monad-deploy-demo
description: Verify Monad testnet details, deploy tested MilestoneX contracts, record real addresses/ABIs, and rehearse the demo.
---
1. Re-read https://docs.monad.xyz/ai/current-facts (chain 10143, RPC, explorers, faucet). Foundry ≥ 1.8 → enable `network = "monad"` in contracts/foundry.toml.
2. `cast wallet import monad-deployer --interactive` (never paste keys in chat/repo). Fund from https://faucet.monad.xyz.
3. `forge test` green → `forge script script/Deploy.s.sol --rpc-url monad_testnet --account monad-deployer --broadcast` (script refuses other chain IDs).
4. Copy the logged NEXT_PUBLIC_* lines into apps/web/.env.local and README "Deployed" table with explorer links. Run `./script/export-abi.sh`.
5. Optional verify on MonadVision (Sourcify): https://docs.monad.xyz/guides/verify-smart-contract/foundry.md
6. Rehearse docs/DEMO.md end to end with 3 wallets; record real tx hashes. Report failures honestly. No mainnet.
