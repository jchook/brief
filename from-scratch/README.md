# Madi AI Refinancing Quality Check

The Madi AI QC application ingests a mortgage refinancing search request and search report, and returns a formatted pdf report highlighting inaccuracies in captured client information. The application uses Gemini's AI Studio API to parse the two documents and reports on matching or mismatching data. The types of fields that go through the quality check include, name, address, counties, legal descriptions, and deed history. Additionally, Gemini will provide feedback on potentially problematic litigation and legal judgements based on the state guidelines that have been provided.

# Technology options

## Current Target:

- Entire codebase in TypeScript
- Bun for TypeScript native engine

### Server:

- Docker compose to orchestrate services:
- Nginx, Postgres, Redis, Adminer, all on Alpine Linux
- Fastify to define API schemas and implementation
- Drizzle for ORM and server-side DB access
- Fastify Swagger to generate OpenAPI spec and serve API docs

### Client:

- React 19 for UI
- Mantine for UI components + Vanilla-Extract for type-safe styles in TS
- rsbuild for HMR and client side build
- Kubb for type-safe API client generation (integrated with Tanstack Query)
  - Solid alternatives:
    - https://github.com/hey-api/openapi-ts
    - Orval
- Tanstack Router for client-side routing
  - Solid alternatives:
    - React Router
-

### Server

- https://rsbuild.dev/
- https://elysiajs.com/at-glance.html

### UI

- https://refine.dev/
- https://mui.com/toolpad/core/introduction/
