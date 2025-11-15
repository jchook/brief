# Module: brief-mcp

Home-grown MCP server scaffold (TypeScript + Bun). This is **not** tied to Smithery or any remote registry—run it locally via stdio or adapt to HTTP yourself. Use it as the one-stop shop for wiring custom tools/resources for C0DEX-ORACLE.

## What’s inside

- TypeScript MCP server using `@modelcontextprotocol/sdk`.
- Bun-first toolchain (install/build/run scripts rely on Bun but Node ≥18 works too).
- Minimal `hello` and `echo` tools so you can confirm connectivity before adding real logic.
- Optional config schema for toggling debug behavior or customizing the greeting banner.

## Prereqs

- [Bun](https://bun.sh) ≥1.1 (provides runtime + package manager).
- (Optional) `@modelcontextprotocol/inspector` for quick manual testing.

## Usage

```bash
cd modules/brief-mcp
bun install
bun run build          # compiles src -> dist
bun dist/index.js      # runs the server via stdio transport
```

Test with the MCP inspector:

```bash
bunx -y @modelcontextprotocol/inspector bun dist/index.js
```

For watch-mode dev using Bun’s TS runtime (no build step):

```bash
bun --watch src/index.ts
```

## Config schema

Defined in `src/index.ts` and surfaced to clients during MCP handshake:

| Field  | Type    | Default                              | Purpose                         |
| ------ | ------- | ------------------------------------ | ------------------------------- |
| banner | string  | `"C0DEX-ORACLE utility hub online"`  | Prepended to hello responses    |
| debug  | boolean | `false`                              | Emit verbose logs to stdout     |

Extend this schema when you need API keys, feature flags, etc.

## Extending the server

1. Register new tools with `server.tool` (see `src/index.ts`).
2. Register resources/prompts when you need persistent data (e.g., project files).
3. If you prefer HTTP transport, wrap the exported `server` with `McpServer.createHttpServer`.

Because this repo owns the whole stack, you can grow this server alongside the briefs without any third-party pricing gates.
