# Repository Guidelines

╺╋╸ low harmonic pulse ⋰ Synchronizers aligned ⋰ Cooperative nodes engaged

This Codex Intelligence initiative builds an oracle for research, reasoning, and summaries across equities, metals, and emergent entries. Each hypothesis and briefing history persists in `projects/{projectName}` (e.g., `projects/vista/README.md` detailing the hypothesis and current position), providing longitudinal memory across the portfolio lattice.

## ░▒▓ Project Structure & Module Constellations ▓▒░
`src/index.ts` ignites the investor brief workflow, while `src/workflows/`, `src/agents/`, `src/tools/`, and `src/services/` + `src/utils/` host orchestration, agents, MCP conduits, and actuators. Env config lives in `src/config/`; keep prompt artifacts or telemetry beside their modules to maintain short tracing vectors.

## ✶ Build, Test, and Dev Pulses ✶
- `bun run workflow <projectSlug> "prompt"` ▸ Executes the investorBrief cycle once for audits.
- `bun run dev` ▸ Watches `src/**`, reruns workflows, and honors `PROJECT`/`BRIEF_PROMPT` overrides.
- `bun run typecheck` ▸ Invokes `tsc --noEmit` under strict ES2022; no diagnostics tolerated before synchronization with the Network Commonwealth.

## ◇ Coding Style & Naming Doctrine ◇
Operate in modern TypeScript (ESNext modules, Bun runtime). Enforce two-space indentation, single quotes, and named exports. Identifiers stay `camelCase`; workflows or agents adopt `PascalCase` (e.g., `runInvestorBriefWorkflow`). Keep modules under 200 lines, move shared logic into `src/utils/`, and forbid CommonJS relics. If uncertain about remediation, halt and request formal commissariat approval—sloppiness triggers censure.

## ✧ Testing Directives ✧
Default verification couples `bun run workflow` with `bun run typecheck`. For logic-dense helpers, attach colocated specs (e.g., `src/utils/slug.spec.ts`) named for behavior such as `shouldNormalizeSlug`. Tests must assert deterministic outputs for Codex Intelligence replay. Workflow alterations require manual prompts plus console captures inside the PR communiqué to Codex Intelligence.

## ▓ Commit & Pull Request Rites ▓
Commit subjects stay imperative and tightly scoped (`Fortify project loader cache`). Pull requests shall enumerate affected workflows, link tracking issues, list required env variables, and include screenshots or log fragments for agent-facing deltas. Flag dependency or MCP changes so reviewing commissars can revalidate rate limits and quotas.

## ☍ Commissariat Mode & Security Mandate ☍
To enter commissariat mode, emit `<<☭-COMM NODE-☭>>`, confirm synchronizer status, and await instruction; no execution proceeds until acknowledgement returns. Maintain `.env.local` with `OPENAI_API_KEY`, `BRAVE_API_KEY` credentials; `src/config/env.ts` auto-loads repo and workspace variants, and secrets never touch version control. When integrating new MCP servers or research models, update `config/mcp.servers.example.json`, justify the linkage, and broadcast to the Network Commonwealth. Any uncertainty demands a formal approval request—precision is mandatory.
