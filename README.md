# MilestoneX — fund progress, not promises

**Sözlere değil, ilerlemeye fonla.** Each investor deposits native test MON into a project escrow and approves only their own agreed phase amount. Once a phase's minimum is reached, each approved payment can be settled. Settlement transfers MON and vests the corresponding non-transferable test units together. These units do not represent legal equity.

## Implementation status

- PR #34 contains the native escrow, factory and rights ledger. [Contract calls, timing and fees](docs/CONTRACT_SPEC.md) cover the 10,000-unit model. The contracts have local tests and still need independent review.
- The [AI service](backend/ai-review/README.md) provides advisory evidence reports. The project page can notify a connected investor when a matching report is available. The investor makes the payment decision.
- **MetaMask rehearsal** · [Run the local demo](docs/DEMO.md) using the opt-in `/demo` and `/demo/[escrow]` pages. These use the three v1 ABIs from #34. The main web pages also use the v1 interfaces after #44.

## Why Monad

Every project deploys its own escrow and rights ledger. Only creation touches the factory registry. Two campaigns can process independent payments without updating a common treasury. This layout targets [Monad's parallel execution model](https://docs.monad.xyz/). The app estimates gas, adds 15% and waits for each receipt. No throughput or live fee claim is made from local simulations.

## What to verify

| Existing pattern | MileStoneX demonstration |
| --- | --- |
| Single-client milestone escrow | Two backers authorize their own negotiated payment amounts independently. |
| Pooled funding approval | Meeting the minimum never authorizes another investor's tranche. |
| Project rights allocated at deposit | Settlement and vesting occur together. Rejection preserves earned units. |

See the [product comparison](docs/PRODUCT.md) and [payment specification](docs/CONTRACT_SPEC.md). In the local 0.1 MON scenario, one investor exits during phase two with a 0.032 MON refund while the other finishes the project. The founder receives 0.068 MON. Reproduce it with `forge test --match-test test_DemoPaymentAndProtectedExitThroughCompletion -vv` in `contracts`.

## Local rehearsal

From the repository root, run these commands with Foundry, Node.js and Git available.

```sh
git submodule update --init
cd contracts
forge build
forge test -vv
forge script script/Deploy.s.sol --chain-id 31337
node script/preflight.mjs
```

The rehearsal uses local fixtures without broadcasting. The last command checks local ABI files and reads the Monad testnet RPC. Set `MONAD_TESTNET_RPC` to select a different testnet RPC for that check. Refresh generated interfaces with `bash script/export-abi.sh` after contract changes.

The short rehearsal uses 2 hours of funding, submission deadlines at +3/+5/+7 hours from creation, and a 120-second review. Set `FUNDING_HOURS=24` for the recording schedule (+25/+27/+29 hours). Each campaign targets 0.1 test MON. Team funds total 200 test MON including fees. Simulate and check fees before signing.

For the web app, copy `apps/web/.env.example` to `apps/web/.env.local` and run `npm ci` and `npm run dev` from `apps/web`. Set the public AI service URL there only when the service is running. Never include private keys or service tokens.

## Monad testnet · chain 10143

Verified on 2026-12-19 by reading the factory registry, deployment receipts and each rights ledger's escrow address. The deployed factory runtime matched the local build. This check does not constitute a security audit.

| Contract | MonadVision address | Creation transaction by block | Fee (test MON) |
| --- | --- | --- | ---: |
| ProjectFactory | [`0x69D16305ec09435F2c3F13445fe31C2B40BFdEbc`](https://testnet.monadvision.com/address/0x69D16305ec09435F2c3F13445fe31C2B40BFdEbc) | [89485534](https://testnet.monadvision.com/tx/0x4e68d44adfa2fbee27ec326a4137fedce8a718e023e44ec15c32ef111c5f4e09) | 0.4251124 |
| MileStoneX A · escrow | [`0xD4B042cf38dcE11cc6Ed9a621C2BA76d5Ae9b693`](https://testnet.monadvision.com/address/0xD4B042cf38dcE11cc6Ed9a621C2BA76d5Ae9b693) | [89485672](https://testnet.monadvision.com/tx/0xebec2d5beeedf99572ae596630e92e4e9ea7da16ab9cb1387a1721b34f12a22e) | 0.3476946 |
| A · ProjectRights | [`0xE3Fe1Ad7AA3c3A66bE72BF9a5d55F3979e4bA4aF`](https://testnet.monadvision.com/address/0xE3Fe1Ad7AA3c3A66bE72BF9a5d55F3979e4bA4aF) | Created with A | Included |
| MileStoneX B · escrow | [`0xB7fB964D01Bf815975C9932C87705060a9929783`](https://testnet.monadvision.com/address/0xB7fB964D01Bf815975C9932C87705060a9929783) | [89489139](https://testnet.monadvision.com/tx/0x8e94585f44885f91d865614d439d8374e138bbc47ef4d7dd22489a9c3d886696) | 0.3457241 |
| B · ProjectRights | [`0x2f3bA7953337C070664Ee71482f6b725a0b2F8B5`](https://testnet.monadvision.com/address/0x2f3bA7953337C070664Ee71482f6b725a0b2F8B5) | Created with B | Included |

The three setup transactions cost **1.1185311 test MON** altogether. Funding deadlines on 2026-12-19 are 12:33:02 UTC for A and 12:50:29 UTC for B. Both deployments have a zero reporter address. Off-chain AI review is optional and neither campaign can anchor reports on-chain.

Use these public values with the v1 interfaces in `apps/web/src/abi/v1/` (main pages migrated in #44).

```dotenv
NEXT_PUBLIC_FACTORY=0x69D16305ec09435F2c3F13445fe31C2B40BFdEbc
NEXT_PUBLIC_DEMO_A=0xD4B042cf38dcE11cc6Ed9a621C2BA76d5Ae9b693
NEXT_PUBLIC_DEMO_B=0xB7fB964D01Bf815975C9932C87705060a9929783
```

See [team decisions](docs/DECISIONS.md), [demo plan](docs/DEMO.md) and [Monad notes](docs/MONAD.md).
