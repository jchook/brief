# Developing Brief

Brief runs fresh assistant sessions for work that evolves over time. A trainer, for example, can read the owner's workout log each Monday and adjust the coming week's plan. When writing examples, show what changes between sessions and what the assistant does with that information.

## Find the code for a change

- **Project setup and instructions.** `src/brief.ts` defines the CLI and creates project files. `brief create` uses `src/prompts/onboarding.md` for the first interview. `brief init` writes instructions for an objective the owner already knows. Edit `src/prompts/before-run.md` for guidance shared by sessions working in those projects. This repository's `AGENTS.md` is for contributors to Brief.
- **Project discovery and status.** `src/projects.ts` finds registered projects and reads their `STATUS.md` for `brief ls`. Within a project, `HANDOFF.md` tells the next session where to resume.
- **Daemon requests.** The CLI and MCP tools call the native tRPC client at `brief.rpc`, configured in `src/index.ts`. The daemon serves their tRPC procedures from `src/service/router.ts`. Drizzle table definitions live in `src/db/schema.ts`.
- **Scheduled sessions.** `src/scheduling/schedule.ts` parses recurring schedules. `src/scheduling/scheduler.ts` records wake-ups in SQLite and decides which can run. `src/scheduling/activation-queue.ts` delivers due work to the worker. Manual and scheduled sessions use the project lock and harness launcher in `src/launch.ts`.

Keep an empty line between MCP tool registrations and between CLI commands. Use a short comment when a block's purpose is hard to see, such as why the scheduler retries a failed launch.

## Work from the checkout

Install dependencies with `bun install --frozen-lockfile`. Run `bun src/brief.ts --help` to exercise the local CLI. For manual experiments that create projects or start the daemon, set `BRIEF_HOME` to a disposable directory in that shell.

Run `bun run typecheck` for TypeScript changes. Run `bun run site:build` when editing the documentation site in `docs/`.

## Test changes

Put each regression test in the lowest layer that can reproduce the bug.

- **Unit** (`tests/unit`). Test a rule or transformation directly. If the mocks start reproducing the implementation, move the case to an integration test.
- **Integration** (`tests/int`). Exercise the relevant components together. For scheduling, use real SQLite and include the bunqueue worker when queue delivery matters. Inject the clock to advance time and the harness launcher to capture invocations. Keep these tests fast enough to run while editing.
- **End-to-end** (`tests/e2e`). Exercise Brief through its public entry points. Use the CLI, MCP, and a separate daemon process for behaviors such as lock ownership across a restart. Use a disposable Brief home and projects, a fixture harness, and simulated external delivery.

Run one layer with `bun run test:unit`, `bun run test:int`, or `bun run test:e2e`. Run `bun test` for all three.
