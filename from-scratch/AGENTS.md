# Repository Guidelines

## Project Structure & Module Organization
- `client/` React 19 app (rsbuild, TanStack Router/Query, Kubb). Source in `client/src/`; production assets in `client/dist/`.
- `server/` Fastify API (TypeScript, Drizzle ORM, BullMQ). Source in `server/src/`; API docs in `server/spec/`.
- `docs/` project docs; `infra/` deployment assets; `justfile` task runner; `docker-compose*.yml` local/prod stacks.

## Architecture & Local Services
- Core stack: Fastify + Postgres/Drizzle + BullMQ/Redis; React 19 + Mantine; Bun runtime; Caddy in production.
- Local URLs: API http://localhost:3000; Docs http://localhost:3000/meta/docs; Client http://localhost:9000; DB admin http://localhost:8081.

## Build, Test, and Development Commands
- Start full stack (dev): `just up` (API, worker, DB, Redis, client). Logs: `just logs`; shell on API: `just sh`.
- Client dev (HMR): `cd client && bun dev` → http://localhost:9000
- Build client: `cd client && bun run build` (or `just build`).
- Database migrations: `just db push` (Drizzle Kit in API container).
- Regenerate API spec + client hooks after schema/route changes: `cd client && just gen` (updates `server/spec/openapi.json` and `client/src/gen/`).

## Coding Style & Naming Conventions
- TypeScript everywhere; 2‑space indent via `.editorconfig`.
- Linting: ESLint configured in `client/` and `server/` (TypeScript + rules for unused vars, prefer‑const, etc.).
- Formatting: Prettier available; align with existing code style.
- Client: PascalCase component files in `client/src/components/`; TanStack Router file routes in `client/src/routes/` (follow existing patterns like `orders_.$orderId.tsx`).

## Testing Guidelines
- No formal unit test suite yet. Validate endpoints via Swagger UI at `http://localhost:3000/meta/docs` and flows via the client.
- Prefer adding tests alongside code (`client/src/**/__tests__`, `server/src/**/__tests__`) if introducing complex logic. No coverage threshold enforced.

## Commit & Pull Request Guidelines
- Commits: short, imperative subject; prefix scope when helpful (e.g., `server:`, `client:`, `infra:`). Example: `server: add orders endpoint`.
- PRs: clear description of change and rationale; link issues; screenshots for UI; logs for infra changes.
- Checklist before review: build passes (`just build`), API docs regenerate if needed (`cd server && just gen`), client types/hooks regenerated (`cd client && just gen`), docs updated.

## Security & Configuration
- Never commit secrets. Use `.env` (local) with `.env.defaults` as baseline. Required: `GEMINI_API_KEY`.
- Mounted storage paths (defaults): `/mnt/documents`, `/mnt/artifacts` — keep large or sensitive files out of git.
