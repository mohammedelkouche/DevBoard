# DevBoard — Job Aggregation Platform

## Overview

A full-stack software engineering job board that aggregates roles from multiple sources including Remotive API, Rekrute.com (Puppeteer scraping), and LinkedIn public listings. Features search, filtering, bookmarking, stats, and manual ingestion.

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
- **Scraping**: Puppeteer with system Chromium (headless)

## Features

- Job listing with search + multi-filter (country, stack, level, type)
- Job detail page with full description and apply link
- Save jobs to localStorage (bookmarks)
- Stats dashboard: counts by country, level, type, top stacks
- Manual ingestion trigger on stats page
- Multi-source ingestion (Remotive + Rekrute + LinkedIn) with mock data fallback
- Deduplication by (title + company) on ingestion
- Dark/light mode toggle
- Pagination (page-based)
- Skeleton loading states
- Country filter includes: Morocco, France, Germany, Belgium, Canada, USA, Remote

## API Endpoints

| Method | Path               | Description                        |
|--------|--------------------|------------------------------------|
| GET    | /api/jobs          | List jobs (filters + pagination)   |
| GET    | /api/jobs/stats    | Counts by country/level/type/stack |
| GET    | /api/jobs/recent   | 6 most recently posted jobs        |
| GET    | /api/jobs/:id      | Single job by numeric ID           |
| POST   | /api/ingestion/run | Trigger job ingestion manually     |

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## Artifacts

- **Job Board** (`artifacts/job-board`) — React frontend at `/`
- **API Server** (`artifacts/api-server`) — Express backend at `/api`

## Job Sources

All sources run in parallel via `Promise.allSettled`. Falls back to 35 mock jobs only if ALL live sources return 0.

| Source | Status | Method | Notes |
|--------|--------|--------|-------|
| **Remotive API** | ✅ Active | HTTP | `remotive.com/api/remote-jobs?category=software-dev` |
| **Rekrute.com** | ✅ Active | Puppeteer | Morocco's #1 job board; s=3 = IT category; 50/page; up to 3 pages (~150 jobs) |
| **LinkedIn Public** | ✅ Active | HTTP/axios | Public job search API; ~2–5 results |
| **Emploi.ma** | ⛔ Disabled | — | Returns Cloudflare 520 (server down); re-enable when site recovers |
| **Freelance.ma** | ⛔ Disabled | — | Category URLs return 404 (site restructured); re-enable when URLs found |
| **ANAPEC** | ⛔ Disabled | — | Government site times out (unreachable from this region) |

### Rekrute Selectors (verified 2026-05-03)

- List container: `ul#post-data` (also `ul.job-list`)
- Each card: `li.post-id`
- Title link: `a.titreJob` — text format: `"Job Title | City (Country)"`
- Company: `img.photo[alt]` inside `.col-sm-2`
- Posted date: `em.date span:first-child` — DD/MM/YYYY format
- Contract type: regex match on card text for CDI/CDD/Freelance/Stage

### Puppeteer Setup

System Chromium path (hardcoded in `browser.util.ts`):
`/nix/store/qa9cnw4v5xkxyip6mb9kxqfq1z4x2dx1-chromium-138.0.7204.100/bin/chromium`

If Chromium path changes after a Nix update, run:
`which chromium` or `ls /nix/store/*chromium*/bin/chromium`

## Key Files

- `lib/api-spec/openapi.yaml` — Single source of truth for API contract
- `lib/db/src/schema/jobs.ts` — Drizzle schema for jobs table
- `artifacts/api-server/src/lib/ingestion.ts` — Ingestion pipeline (parallel sources + mock fallback)
- `artifacts/api-server/src/lib/sources/browser.util.ts` — Shared Puppeteer browser utility
- `artifacts/api-server/src/lib/sources/rekrute.source.ts` — Rekrute Puppeteer scraper
- `artifacts/api-server/src/lib/sources/linkedin.source.ts` — LinkedIn public HTTP scraper
- `artifacts/api-server/src/routes/jobs.ts` — Job list, stats, recent, detail routes
- `artifacts/job-board/src/pages/Home.tsx` — Main listing page
- `artifacts/job-board/src/pages/JobDetail.tsx` — Job detail page
- `artifacts/job-board/src/pages/Stats.tsx` — Stats dashboard
- `artifacts/job-board/src/pages/SavedJobs.tsx` — Saved jobs (localStorage)

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
