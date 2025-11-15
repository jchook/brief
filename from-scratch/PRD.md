# Daily Brief MVP — MCP‑First PRD

Last updated: 2025-10-30

## 1) Pivot Overview
- Use OpenAI Agents with MCP servers (e.g., Brave) via `@openai/agents` to handle search/news out of the box.
- Avoid building a browser extension; orchestrate tool calls directly in the agent runtime.
- Keep API + DB persistence to store artifacts; UI consumes these via lightweight endpoints.
- Motivation: leverage existing MCP servers (brave_web_search, brave_news_search, etc.) for discovery; reduce custom connector work.

## 2) Core User — Investor with Targeted Positions
- Wants to “listen for rumblings” before price moves.
- Uses custom prompts and a watchlist (e.g., Vista Energy) with context on geopolitical/regulatory dependencies.
- Accepts structured, compact output; values confidence/impact scoring and minimal fluff.

## 3) Use Case Focus — Vista Energy Monitor (US–Argentina)
Objective: Reduce blindsides and surface early warning signals affecting Vista Energy (VIST) with heavy dependence on US–Argentina relations, regulatory posture, macro/FX, and key political actors.

Signals of interest (examples):
- Geopolitical/diplomatic: US–AR bilateral statements, sanctions rhetoric, ambassador/minister remarks, State Dept/DOE notices.
- Regulatory/policy: Argentina energy policy shifts, licensing/royalty changes, export quotas, currency controls, tax adjustments.
- Macro/FX: ARS policy interventions, parallel FX spreads, IMF milestones, inflation prints, reserves levels.
- Company/sector: Vista/peer operational updates, capex/production guidance, pipeline capacity, well results, logistics disruptions.
- Market structure: Subsidies/removals, price caps, import/export regimes, energy subsidies, labor actions.
- Political timeline: Elections, cabinet reshuffles, legislative agendas, court rulings touching energy/currency/policy.
- Sentiment/rumors: Credible press leaks, union statements, think‑tank notes; de‑prioritize low‑cred social noise unless corroborated.

Outcome criteria:
- Raise early alerts before headline price action when credible signals appear.
- Map each signal to Vista exposure pathways and expected directionality.
- Provide a composite impact score tied to your stated goal: “win big on Vista Energy” while protecting downside.

## 4) Goals (MVP)
- One‑page brief each weekday by a configured time.
- Top section lists the most consequential items first (≤7 bullets).
- Items include short summary (≤35 words), impact score, confidence, and tags.
- Vista‑specific monitor included as a first‑class section.

## 5) Architecture and Stack (MCP)
- Agent runtime: Node/Bun service using `@openai/agents` and MCP integration.
- MCP servers: Brave (web/news search). Others can be added later (e.g., RSS, link expanders) as supported.
- API: Minimal Fastify service for artifact persistence and retrieval.
- DB: Postgres with Drizzle for `brief_artifacts`.
- UI: React (Mantine) to view the latest brief and artifacts; generated client optional later.

## 6) Persistence
- Store artifacts in Postgres via API; during early dev, local file/json store is acceptable but DB is preferred for runs history.
- Server schema:
```sql
create table if not exists brief_artifacts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  run_date date not null,
  profile text not null default 'default',
  stage text not null,              -- context|ingest|draft|rank|synthesis|final
  task text not null,               -- macro|sectors|portfolio|calendar|vista|rank_all|format
  kind text not null,               -- snippet|draft|ranked|summary|final
  format text not null,             -- json|markdown|text
  content jsonb not null,
  model text,
  tokens int,
  source_urls text[],
  created_at timestamptz not null default now(),
  unique (run_id, stage, task, kind, id)
);
```
 - Minimal `runs` table can be added later for scheduling/metadata.

## 7) MCP Tooling
- Approach: attach MCP servers to the agent so the model can call them as tools.
- Initial tools (via Brave MCP server):
  - `brave_web_search(query: string, count?: number)` → list of URLs + snippets.
  - `brave_news_search(query: string, count?: number)` → recent news items with titles/links/snippets.
- Configuration:
  - Supply Brave API credentials via environment variables (e.g., `BRAVE_API_KEY`).
  - Register the Brave MCP server per openai‑agents‑js MCP guide and pass to the agent runtime.
- Guardrails and usage:
  - Constrain domains in prompts (gov/major outlets) and require links.
  - The agent merges results, dedupes by canonical URL, and persists source links with artifacts.

## 8) Orchestration Pipeline (Agent‑Run)
1) Context: load profile/watchlist and prompts; compute `run_id` and `run_date`.
2) Ingest: model calls MCP tools (`brave_web_search`, `brave_news_search`) with seed queries; store `kind=snippet` with links/snippets.
3) Drafts: prompt model to transform snippets to structured items (strict JSON, 5–12 items) with source links; store `kind=draft`.
4) Rank: compute scores (impact/time/novelty/confidence) and composite; store `kind=ranked`.
5) Synthesis: dedupe/merge, add Vista exposure notes; store `kind=summary`.
6) Format: output ≤350‑word Markdown one‑pager; store `kind=final` with `format=markdown`.
7) Notify/UI: show the latest final brief for `run_date`.

## 9) Scoring Rubric (Portfolio‑Aligned)
Per item fields: `impact_on_portfolio (0–5)`, `time_sensitivity (0–5)`, `novelty (0–3)`, `confidence (0–1)`.
Composite: `(impact*0.5 + time_sensitivity*0.3 + novelty*0.2) * (0.7 + 0.3*confidence)`.
Vista tweaks (configurable): overweight regulatory/FX, penalize uncorroborated social, elevate items with direct Vista pathways.
Alert thresholds: Alert ≥3.8 or (impact ≥4 and time_sensitivity ≥4); Watch ≥3.2 with novelty ≥2.

## 10) Data Sources
- MVP: Brave MCP search/news for discovery; require links and short source notes.
- Optional: curated query templates per watchlist (e.g., Vista‑specific queries).
- Phase 2+: Additional MCP servers (RSS, webpage loader) or direct APIs as needed.

## 11) Prompting Strategy
- System: grounded; cite links; conservative claims; de‑prioritize unverified social.
- Ingest: instruct model to call MCP search/news with constrained domains and return normalized snippets with links.
- Draft: convert to structured JSON items with fields needed for scoring.
- Rank: compute rubric‑based scores and composite; return ordered items.
- Synthesis/Format: produce concise Markdown with ≤7 top bullets and a Vista section.

## 12) Frontend
- Minimal UI to trigger a run, view today’s brief, and browse artifacts by stage/task.
- Later, generate a typed client (Kubb) if OpenAPI is added; not required for MVP.

## 13) Frontend (Mantine)
- Pages: Today’s Brief (top bullets + Markdown), Runs (recent dates), Artifacts (debug view by stage/task), Settings (prompts/watchlist display for now).
- Features: filter by Alert/Watch; quick copy/share; manual “Run now” trigger.

## 14) Scheduling
- Worker/cron inside the agent service (Bun/Node). Skips weekends by default. Idempotency key: `run_date + profile`.

## 15) Observability & Resilience
- Persist all stage outputs in `brief_artifacts`; include tool call inputs/outputs where feasible.
- Retries: 2 per OpenAI call with backoff; respect Brave quotas/rate limits.
- Cache: dedupe identical search queries per run; conservative timeouts.

## 16) Security & Privacy
- Store only necessary tool inputs/outputs; redact API keys and sensitive content.
- Limit outbound calls to MCP servers in use; rate limit and sanitize queries.

## 17) Acceptance Criteria (MVP)
- An agent using `@openai/agents` runs locally and can call MCP servers (Brave) for search/news.
- A single CLI/API trigger performs the full pipeline and stores each stage in `brief_artifacts`.
- Final brief ≤350 words, ≤7 top bullets, Vista section included; links present for all items used.
- Runs are reproducible; artifacts retrievable via a simple API or CLI output.

## 18) Roadmap
- Week 1: Agent scaffold with MCP (Brave) integration; CLI to trigger run; DB schema/migration; persist artifacts.
- Week 2: Prompt flows (draft → rank → synthesize → format); simple API + UI page to view today’s brief.
- Week 3: Scheduling/cron; caching/dedupe; polish and error handling.
- Optional: additional MCP servers (RSS, webpage loader), email export, multi‑profile.

## 19) Risks & Mitigations
- MCP server limits/quotas: handle rate limiting/backoff; add caching and query dedupe.
- Tool variability: Brave responses may change format; parse defensively and validate required fields.
- Cost control: cap OpenAI tokens and Brave queries per run.
- Vendor coupling: keep tool usage abstracted so alternate MCP servers can be swapped.

## 20) Open Questions
- Confirm Brave MCP server function names/params and required env vars.
- How many queries per run and per day are acceptable (budget)?
- Keep UI minimal (single page) or add Artifacts/Runs views now?
- Store prompts/watchlists in files (YAML) vs. DB config table for UI edits?
