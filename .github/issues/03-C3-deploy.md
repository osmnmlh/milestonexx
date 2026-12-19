---
title: "[C3] Deploy to Monad testnet + publish addresses/ABIs"
labels: area:contracts, P0, needs-decision
owner: GoktugFerdi
---
**Owner:** Göktuğ Ferdi Uylaş · **Priority:** P0 (first deploy within hour 1, redeploy after C1/C2 changes) · **Depends on:** #1

### Tasks
- [ ] Follow `monad-deploy-demo` skill: keystore, faucet MON, chain check
- [ ] `forge script script/Deploy.s.sol --rpc-url monad_testnet --account monad-deployer --broadcast`
- [ ] Fill README "Deployed" table with explorer links; share `NEXT_PUBLIC_*` values with the team (not secrets)
- [ ] `./script/export-abi.sh`, commit ABIs
- [ ] Verify contracts on MonadVision if time allows

### 🟡 KARAR
- **D5** Review window & deadlines for the live demo (current 60 s; funding 2 h; submit +3/+5/+7 h)
- Which wallet is the demo **founder** (deployer = founder in current script)?

### Acceptance
- [ ] Real addresses + at least one real tx hash in README
