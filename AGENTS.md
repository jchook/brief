# Testing Brief

Put each regression test in the lowest layer that can reproduce the bug.

- **Unit** (`tests/unit`). Test a rule or transformation directly. If the mocks start reproducing the implementation, move the case to an integration test.
- **Integration** (`tests/int`). Exercise the relevant components together. For scheduling, use real SQLite and include the bunqueue worker when queue delivery matters. Inject the clock to advance time and the harness launcher to capture invocations. Keep these tests fast enough to run while editing.
- **End-to-end** (`tests/e2e`). Exercise Brief through its public entry points. Use the CLI, MCP, and a separate daemon process for behaviors such as lock ownership across a restart. Use a disposable Brief home and projects, a fixture harness, and simulated external delivery.

Run one layer with `bun run test:unit`, `bun run test:int`, or `bun run test:e2e`. Run `bun test` for all three.
