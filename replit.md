# DevBoard — Job Aggregation Platform

## Overview

A full-stack software engineering job board that aggregates roles from Remotive API (with mock data fallback). Features search, filtering, bookmarking, stats, and manual ingestion.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite + Tailwind CSS (artifacts/job-board)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM (lib/db)
- **Validation**: Zod (zod/v4), drizzle-zod
- **API codegen**: Orval (from OpenAPI spec in lib/api-spec)
- **Build**: esbuild (CJS bundle for server)

## Features

- Job listing with search + multi-filter (country, stack, level, type)
- Job detail page with full description and apply link
- Save jobs to localStorage (bookmarks)
- Stats dashboard: counts by country, level, type, top stacks
- Manual ingestion trigger on stats page
- Remotive API ingestion with mock data fallback (20 realistic jobs)
- Deduplication by (title + company) on ingestion
- Dark/light mode toggle
- Pagination (page-based)
- Skeleton loading states

## API Endpoints

| Method | Path              | Description                        |
|--------|-------------------|------------------------------------|
| GET    | /api/jobs         | List jobs (filters + pagination)   |
| GET    | /api/jobs/stats   | Counts by country/level/type/stack |
| GET    | /api/jobs/recent  | 6 most recently posted jobs        |
| GET    | /api/jobs/:id     | Single job by numeric ID           |
| POST   | /api/ingestion/run | Trigger job ingestion manually    |

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Artifacts

- **Job Board** (`artifacts/job-board`) — React frontend at `/`
- **API Server** (`artifacts/api-server`) — Express backend at `/api`

## Job Sources

1. **Remotive API** — `https://remotive.com/api/remote-jobs?category=software-dev&limit=50` (free, no auth)
2. **Mock data** — 20 realistic static jobs across Morocco, France, Belgium, Canada, USA, Europe, Remote

## Key Files

- `lib/api-spec/openapi.yaml` — Single source of truth for API contract
- `lib/db/src/schema/jobs.ts` — Drizzle schema for jobs table
- `artifacts/api-server/src/lib/ingestion.ts` — Ingestion pipeline (Remotive + mock)
- `artifacts/api-server/src/routes/jobs.ts` — Job list, stats, recent, detail routes
- `artifacts/job-board/src/pages/Home.tsx` — Main listing page
- `artifacts/job-board/src/pages/JobDetail.tsx` — Job detail page
- `artifacts/job-board/src/pages/Stats.tsx` — Stats dashboard
- `artifacts/job-board/src/pages/SavedJobs.tsx` — Saved jobs (localStorage)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
