# C0DEX-ORACLE (Agents SDK Edition)

TypeScript workspace that re-implements the Codex daily brief workflow using the [OpenAI Agents SDK](https://platform.openai.com/docs/guides/agents) plus MCP tooling (Brave search/news, Context7 docs, etc.).

## Quick start

```bash
cd agents
bun install
cp .env.example .env            # fill in API keys
bun run tsx src/index.ts        # or `bun run workflow`
```

CLI accepts optional arguments:

```bash
bun run tsx src/index.ts <project-slug> "<custom prompt>"
```

If omitted, `projectSlug` defaults to `vista` and the agent pulls context from `../projects/<slug>/project.md`.

## Configuration

### Environment

Copy `.env.example` and provide the following:

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Required for the Agents SDK |
| `BRAVE_API_KEY` | Enables Brave MCP search/news servers |
| `CONTEXT7_API_KEY`, `CONTEXT7_BASE_URL`, `CONTEXT7_LIBRARY_ID` | Activates the Context7 lookup tool |

Optional overrides:

- `OPENAI_RESEARCH_MODEL`, `OPENAI_SUMMARY_MODEL`
- `TRACE_SOURCE` (shows up inside OpenAI traces)
- `BRIEF_REPO_ROOT` / `BRIEF_AGENTS_ROOT` if the directory layout differs

### MCP servers

By default we bootstrap the Brave Search MCP server (STDIO). Additional servers can be defined in `config/mcp.servers.json` (see `config/mcp.servers.example.json` for syntax). Example Brave News entry:

```json
{
  "servers": [
    {
      "name": "brave-news-search",
      "command": "npx",
      "args": ["-y", "@brave/brave-search-mcp-server", "--transport", "stdio", "--mode", "news"],
      "env": {
        "BRAVE_API_KEY": "YOUR_API_KEY_HERE"
      }
    }
  ]
}
```

Each run instantiates the configured MCP servers and shuts them down on completion.

## Workflow outline

1. Load project context (`projects/<slug>/project.md`) plus optional notes.
2. `C0DEX-ORACLE:Recon` agent:
   - Consumes project brief and operator prompt.
   - Queries MCP tools (Brave, Context7) for developments in the last ~72h.
   - Emits structured findings (`macroSignals`, `findings`, `watchItems`).
3. `C0DEX-ORACLE:Briefing` agent:
   - Reads the recon output.
   - Generates TL;DR + signal summary + status vs thesis + posture.
4. CLI prints both payloads (can be persisted or piped elsewhere).

Both agents run under `withTrace(...)`, so the workflow appears in the OpenAI traces UI with `workflow=investor-brief`.

## Development scripts

| Script | Description |
| --- | --- |
| `bun run workflow` | Execute `src/index.ts` once |
| `bun run dev` | Watch mode |
| `bun run typecheck` | `tsc --noEmit` |

## Next steps

- Attach guardrails (input/output) for even tighter schema validation.
- Expand `config/mcp.servers.json` with additional research backends.
- Persist results back into `briefs/YYYY/MM/DD.md` after the summarizer succeeds.
