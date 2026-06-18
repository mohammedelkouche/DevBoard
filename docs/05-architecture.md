# Project Architecture

This document explains how the project is organised, why it's structured as a monorepo, how the different packages communicate, and how a request flows from browser to database and back.

---

## 🏗️ What is a Monorepo?

A **monorepo** (short for "monolithic repository") is a single Git repository that contains multiple related projects instead of one. DevBoard has five distinct packages — a frontend app, a backend server, a database layer, an API spec, and a generated API client — all living in one repo and sharing code directly.

**Why not five separate repos?**
- Shared types: the `Job` TypeScript type defined in `lib/db` is used in the backend routes, the API spec, and the frontend — in separate repos, you'd have to publish and version each package, adding complexity.
- Atomic changes: if you change the database schema and the API response together, you commit both in one change. In separate repos you'd need to coordinate releases.
- Single command: `pnpm run typecheck` checks all packages in the correct order with one command.

---

## 📂 Directory Structure

```
devboard/
│
├── artifacts/                  ← Deployable applications (run as servers)
│   ├── api-server/             ← Express 5 REST API (port 8080)
│   │   └── src/
│   │       ├── app.ts          ← Express app setup + route registration
│   │       ├── index.ts        ← Server entry point + scheduler
│   │       ├── routes/
│   │       │   └── jobs.ts     ← All job endpoints (list, stats, recent, detail)
│   │       └── lib/
│   │           ├── ingestion.ts         ← Master ingestion pipeline
│   │           ├── logger.ts            ← Pino logger singleton
│   │           └── sources/
│   │               ├── types.ts         ← JobSource interface + helpers
│   │               ├── it-filter.util.ts ← IT keyword filter
│   │               ├── rekrute.source.ts
│   │               ├── linkedin.source.ts
│   │               ├── indeed.source.ts
│   │               ├── anapec.source.ts  (disabled)
│   │               └── browser.util.ts   (Puppeteer launcher)
│   │
│   └── job-board/              ← React + Vite frontend (port varies)
│       └── src/
│           ├── main.tsx        ← App entry point + theme provider
│           ├── App.tsx         ← Router setup
│           ├── pages/
│           │   ├── Home.tsx        ← Job listing + filters
│           │   ├── JobDetail.tsx   ← Single job view
│           │   ├── Stats.tsx       ← Stats dashboard + ingestion trigger
│           │   └── SavedJobs.tsx   ← Bookmarked jobs (localStorage)
│           ├── components/
│           │   ├── JobCard.tsx     ← Job card component
│           │   └── ui/             ← Shadcn/ui base components
│           └── hooks/
│               └── use-saved-jobs.ts ← localStorage bookmark logic
│
├── lib/                        ← Shared libraries (not deployed alone)
│   ├── db/                     ← Database schema + Drizzle client
│   │   └── src/
│   │       ├── schema/jobs.ts  ← Table definition (single source of truth)
│   │       ├── client.ts       ← Drizzle + pg pool setup
│   │       └── index.ts        ← Re-exports
│   │
│   ├── api-spec/               ← OpenAPI YAML (API contract)
│   │   ├── openapi.yaml        ← Single source of truth for all endpoints
│   │   └── orval.config.ts     ← Code generation config
│   │
│   ├── api-zod/                ← Generated Zod validators (from OpenAPI)
│   │   └── src/generated/      ← Auto-generated — do not edit manually
│   │
│   └── api-client-react/       ← Generated React Query hooks (from OpenAPI)
│       └── src/generated/      ← Auto-generated — do not edit manually
│
├── scripts/                    ← One-off utility scripts
├── docs/                       ← This documentation folder
├── pnpm-workspace.yaml         ← Monorepo package declarations
├── tsconfig.base.json          ← Shared TypeScript settings
└── replit.md                   ← Project README + user preferences
```

---

## 🔗 How Packages Depend on Each Other

```
                ┌─────────────────────┐
                │    lib/api-spec      │
                │  (openapi.yaml)      │
                │  Single source of   │
                │  truth for API      │
                └──────────┬──────────┘
                           │ orval codegen
              ┌────────────┴───────────────┐
              │                            │
    ┌─────────▼──────────┐    ┌────────────▼──────────┐
    │    lib/api-zod      │    │  lib/api-client-react  │
    │  Zod request &      │    │  React Query hooks     │
    │  response schemas   │    │  + TypeScript types    │
    └─────────┬───────────┘    └────────────┬───────────┘
              │                             │
              │ used by                     │ used by
              ▼                             ▼
    ┌──────────────────────┐    ┌───────────────────────┐
    │  artifacts/api-server │    │  artifacts/job-board   │
    │  (Express backend)    │    │  (React frontend)      │
    │                       │    │                        │
    │  also uses:           │    │  talks to backend via  │
    │  lib/db               │    │  HTTP (generated hooks)│
    └──────────────────────┘    └───────────────────────┘
              │
              │ uses
              ▼
    ┌──────────────────────┐
    │       lib/db          │
    │  Drizzle schema +     │
    │  PostgreSQL client    │
    └──────────────────────┘
```

Key rules:
- `lib/*` packages are **shared libraries** — they can be imported by `artifacts/*`
- `artifacts/*` packages **never import from each other** — they only communicate over HTTP
- Generated files (`lib/api-zod`, `lib/api-client-react`) are **never edited manually** — always regenerated from `openapi.yaml`

---

## 🌐 Request Routing — How Traffic Reaches the Right Service

In production (and in the Replit preview), all traffic goes through a **shared reverse proxy** on port 80. The proxy routes requests based on the URL path:

```
Browser request: GET /api/jobs?limit=20
                 │
                 ▼
         Reverse Proxy (port 80)
                 │
       Path starts with /api ?
                 │
          ┌──────┴──────┐
          YES            NO
          │              │
          ▼              ▼
  api-server:8080   job-board:XXXX
  (Express)          (Vite / static)
```

This means:
- `/api/*` → Express backend
- `/*` (everything else) → React frontend

The frontend uses **relative URLs** (`/api/jobs`, not `http://localhost:8080/api/jobs`) which the proxy resolves correctly in both development and production.

---

## 🔄 The API Contract — OpenAPI as the Single Source of Truth

`lib/api-spec/openapi.yaml` defines every endpoint, request parameter, and response shape in a standard format. It is the **only** place where the API is defined. Everything else is generated from it.

When you run:
```
pnpm --filter @workspace/api-spec run codegen
```

Orval reads `openapi.yaml` and generates:
1. **`lib/api-zod`** — Zod schemas the server uses to validate incoming requests and outgoing responses
2. **`lib/api-client-react`** — React Query hooks the frontend uses to fetch data, fully typed

This means:
- Adding a new query parameter? Update `openapi.yaml` → run codegen → TypeScript shows you everywhere that needs updating
- Changing a response field name? Same process — TypeScript errors appear at every usage site immediately

---

## ⏱️ Lifecycle of the API Server

```
node dist/index.mjs
       │
       ▼
1. Validate PORT env var (crash if missing — explicit failure)
       │
       ▼
2. app.listen(port) — Express starts accepting connections
       │
       ▼
3. scheduleIngestion() called (non-blocking)
       │
       ├── Query DB: any jobs with createdAt > 12h ago?
       │       │
       │       ├── YES → log "skipping", done
       │       │
       │       └── NO → runIngestion()
       │               │
       │               ├── DELETE jobs older than 60 days
       │               ├── Fetch from all sources in parallel
       │               ├── IT filter each source's results
       │               ├── Deduplicate against existing DB rows
       │               └── INSERT new jobs
       │
       └── setInterval(runIngestionCycle, 12h) — repeats forever
```

The ingestion runs **after** `app.listen()` returns, so the server is ready to handle HTTP requests immediately even while the first ingestion is still running in the background.

---

## 🗄️ Database Connection

**File:** `lib/db/src/client.ts`

The database client is a **singleton** — one shared connection pool created when the module first imports. All route handlers import the same `db` object:

```typescript
import { db, jobsTable } from "@workspace/db";
```

The connection uses the `DATABASE_URL` environment variable (set automatically in Replit). The pool manages multiple simultaneous connections so parallel queries don't block each other.

---

## 🎨 Frontend Data Flow

```
User changes filter (e.g. clicks "Morocco")
           │
           ▼
React state updates (setCountries)
           │
           ▼
useListJobs() hook re-runs with new params
           │
           ▼
React Query checks cache:
  - Is there a cached result for this exact query?
       ├── YES (< 30s old) → render immediately, no HTTP request
       └── NO → GET /api/jobs?country=Morocco&...
                        │
                        ▼
               Express validates params
                        │
                        ▼
               Drizzle builds + runs SQL
                        │
                        ▼
               JSON response
                        │
                        ▼
               React Query caches result
                        │
                        ▼
               React re-renders job cards
```

**Skeleton loading:** Between "fetching" and "data ready", `isLoading: true` causes `JobCardSkeleton` components to render — grey animated placeholders the exact same size as real cards. This prevents layout shifts.

---

## 🔐 Environment Variables

| Variable | Used by | Purpose |
|---|---|---|
| `DATABASE_URL` | `lib/db` | PostgreSQL connection string |
| `PORT` | `artifacts/api-server` | Port the Express server listens on |
| `SESSION_SECRET` | (reserved) | For future authentication |
| `NODE_ENV` | both | `"development"` or `"production"` |

Variables are managed by Replit's built-in secrets system and injected at runtime. They are **never hardcoded** in source files.

---

## 📦 Build Process

**Backend (api-server):**
```
TypeScript source → esbuild → dist/index.mjs (single bundled file)
```
ESBuild compiles all TypeScript files and bundles every `node_modules` dependency into one `.mjs` file. Startup is instant — Node reads one file instead of thousands.

**Frontend (job-board):**
```
TypeScript + JSX → Vite → dist/ (HTML + JS chunks + CSS)
```
Vite tree-shakes unused code, splits JS into chunks for parallel loading, and produces a `dist/` folder that can be served as static files.
