@AGENTS.md

## Claude Code specifics
- Skills live in `.agents/skills/` (symlinked as `.claude/skills/`): `contract-development`,
  `contract-security`, `monad-deploy-demo`, `web3-integration`, `pitch`.
  Load the matching skill before starting an issue.
- **Decision protocol:** when an issue or task hits a 🟡 KARAR / `OPEN` item in
  `docs/DECISIONS.md`, call **AskUserQuestion** with 2–4 options (recommended first) and wait.
  Write the answer to `docs/DECISIONS.md`.
- Use the `contract-auditor` sub-agent (`.claude/agents/`) after any change in `contracts/src`.
- Pull issues with `gh issue view <n>`; reference them in commits/PRs.
- Never commit `.env*`, keystores or private keys.
