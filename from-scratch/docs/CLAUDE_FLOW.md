# Claude Flow: Quick Outline for This Repo

This project includes Claude Flow as a developer orchestration tool. It helps coordinate multi‑agent workflows ("hive mind"), batch edits, verification, and monitoring while keeping our existing stack (Fastify + Drizzle + BullMQ + React 19 + Bun) intact.

## Purpose
- Coordinate parallel agent work for repo tasks (API, client, infra).
- Speed up safe edits, verification, and progress tracking.
- Keep state in project (SQLite + JSON) for resume/metrics.

## Installed Components
- CLI wrapper: `claude-flow` (root launcher; falls back to `npx`).
- Docs/commands: `.claude/commands/**`, skills and hooks.
- MCP servers: `.mcp.json` (claude-flow, ruv-swarm, flow-nexus).
- Hive state/config: `.hive-mind/` (SQLite `hive.db`, configs under `config/`).
- Metrics: `.claude-flow/metrics/*.json`.

## Quick Start
```bash
# Initialize hive system (creates/updates .hive-mind/*)
claude-flow hive-mind init

# Spawn a swarm for a goal
claude-flow hive-mind spawn "Build API endpoint"

# Check current sessions and metrics
claude-flow hive-mind status
claude-flow hive-mind metrics
```

Tip: Add `--claude` to `spawn` to generate Claude Code Task commands if you prefer to run agents via Claude Code’s Task tool.

## Useful Workflows for This Repo

API work (Fastify + Drizzle):
```bash
claude-flow hive-mind spawn \
  "server: add Fastify orders endpoint; Drizzle schema + migration; update server/spec/openapi.json"
```

Client work (React 19 + TanStack):
```bash
claude-flow hive-mind spawn \
  "client: add route orders_.$orderId.tsx (Mantine UI) and call generated hooks"
```

Full flow including type regen:
```bash
# After server routes/schema change
cd client && just gen   # updates server/spec/openapi.json and client/src/gen/
```

Local stack reminders (from AGENTS.md):
```bash
just up         # start API, worker, DB, Redis, client
just logs       # tail logs
cd client && bun dev   # HMR at http://localhost:9000
```

## Where Things Live
- Command docs: `.claude/commands/hive-mind/` (usage, options, examples).
- Hive configs: `.hive-mind/config/queens.json`, `.hive-mind/config/workers.json`.
- State/DB: `.hive-mind/hive.db`, sessions/logs/backups under `.hive-mind/`.
- Settings & hooks: `.claude/settings.json` (pre/post command/edit hooks enabled).

## Tips
- Keep to repo conventions: TypeScript, 2‑space indentation, client code in `client/src/`, server code in `server/src/`.
- Prefer using swarms to coordinate broader tasks, then let agents produce changes consistent with our structure.
- Consider ignoring metrics/state in VCS if noisy: `.claude-flow/metrics/*`, `.hive-mind/logs/*`, `.hive-mind/backups/*`.
- Wrapper prefers local install; to pin version, add `claude-flow` as a devDependency.

## References
- CLI help: `claude-flow --help`
- Hive Mind docs: `.claude/commands/hive-mind/README.md`
- Project guidelines: `AGENTS.md`

