# AmeriHealth DataForge

An internal data-extract marketplace for AmeriHealth analysts. Browse a mocked Unity Catalog of healthcare tables, build extracts by drag-and-drop (tables, columns, auto-suggested joins), define filter rules in plain English (NLP → visual rule builder), preview generated SQL, schedule runs, and deliver output to configurable SFTP targets. All external systems (Unity Catalog, Tidal scheduler, ADLS, SFTP) are mocked.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (served under `/api`)
- `pnpm --filter @workspace/dataforge run dev` — run the frontend (Vite, served at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Frontend: React + Vite, @dnd-kit drag-and-drop, TanStack Query (generated hooks), shadcn/ui
- Build: esbuild (CJS bundle)

## Where things live

- Frontend artifact: `artifacts/dataforge` — pages in `src/pages/`, builder UI in `src/components/builder/`
- API artifact: `artifacts/api-server` — routes in `src/routes/`, mock/business helpers in `src/lib/`
- API contract (source of truth): `lib/api-spec/openapi.yaml` → generates hooks & schemas in `lib/api-client-react`
- DB schema: `lib/db/src/schema/{extracts,connections,extractRuns}.ts`

## Architecture decisions

- Contract-first: OpenAPI spec drives generated React Query hooks and Zod schemas; server validates with the same schemas.
- The Unity Catalog (domains, tables, columns, row counts), join detection, SFTP test, and extract run are all mocked in `api-server/src/lib/` — no real external systems.
- NLP filter parsing matches state abbreviations case-sensitively against the original text to avoid false hits (e.g. the word "in" vs Indiana "IN").
- Extract builder state lives in `extract-builder.tsx`; removing a table also prunes joins that reference it to keep saved/preview payloads consistent.

## Product

- Dashboard: extract/schedule/run counts, success rate, recent activity.
- Extract Builder: drag tables & columns from catalog, auto-suggested joins, NLP → visual rule builder, preview rows + generated SQL, delivery target + schedule, run history.
- Connections: add / test / delete SFTP delivery targets.

## User preferences

- No emojis in the UI.

## Gotchas

- Run `pnpm run typecheck:libs` before api-server typecheck after schema changes (stale lib declarations otherwise).
- React: hooks like `useSensors`/`useSensor` must be called before any early return — never inline inside JSX that sits after a conditional return.
- Run/activity status values are lowercase (`succeeded`, `failed`, `running`); match these exactly in frontend badge logic.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
