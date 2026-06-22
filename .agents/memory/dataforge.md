---
name: DataForge app
description: Architecture and conventions for the AmeriHealth DataForge internal data-extract marketplace.
---

# DataForge

Internal data-extract marketplace for AmeriHealth analysts. Two artifacts: `dataforge` (React+Vite frontend at `/`) and `api-server` (Express under `/api`), plus Postgres/Drizzle.

All external systems are **mocked** in `api-server/src/lib/`: Unity Catalog (domains/tables/columns/row counts), join detection, NLP filter parsing, SFTP test, ADLS output, extract run. No real integrations.

## Key conventions
- Contract-first: `lib/api-spec/openapi.yaml` is source of truth → `pnpm --filter @workspace/api-spec run codegen` regenerates React Query hooks + Zod schemas into `lib/api-client-react`. Server validates with the same Zod schemas.
- Run/activity status values are lowercase: `succeeded`, `failed`, `running`. Match these exactly in frontend badge logic.
- NLP filter parsing matches state abbreviations case-sensitively against the original text to avoid false matches (e.g. word "in" vs Indiana "IN").
- Builder state lives in `extract-builder.tsx`. `tableId` and join `leftTable`/`rightTable` share the same full-name format (`domain.table`). When removing a table, also prune joins referencing it so saved/preview payloads stay consistent.
- No emojis in the UI (user preference).

**Why:** keeps generated client/server in sync and prevents stale joins or mismatched status badges from corrupting extract config or misleading operators.
