# Develop Brief

## Run the tests

Run `bun test` from the checkout for the full suite. To exercise one layer, use its script.

| Command | What it exercises |
| --- | --- |
| `bun run test:unit` | Duration limits and project schedule formatting. |
| `bun run test:int` | The scheduler with temporary SQLite databases, an embedded bunqueue worker, real project locks, a controlled clock, and an in-process harness stand-in. |
| `bun run test:e2e` | The CLI, MCP client, Unix socket, daemon, and worker against disposable projects. A shell fixture replaces OMP and the test simulates Telegram delivery. |

## Edit the documentation

Edit the Markdown files in `docs/` and run `bun run site` to preview changes. Run `bun run site:build` to check links and build the static site. The Pages workflow deploys the built site on pushes to `main`.
