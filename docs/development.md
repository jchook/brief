# Develop Brief

## Run the tests

From the repository root, run `bun test` for the full suite. To run one layer, choose the command that covers your change.

| Command | Coverage |
| --- | --- |
| `bun run test:unit` | Individual rules such as duration limits and schedule formatting. |
| `bun run test:int` | Scheduling with SQLite, project locks, and the queue worker. A controlled clock lets the tests advance time. |
| `bun run test:e2e` | CLI and MCP requests through a running daemon, including recovery after a restart. |

The integration and end-to-end tests use disposable projects. A test harness stands in for OMP, and Telegram delivery is simulated.

## Preview a documentation change

1. Edit the Markdown files in `docs/`.
2. Run `bun run site` from the repository root. Open the local URL printed in the terminal to preview your edits.
3. Run `bun run site:build` to build the site and check internal links.

GitHub Pages publishes the site when changes reach `main`.
