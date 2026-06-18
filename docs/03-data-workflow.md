# Data Workflow — How a Job on Rekrute Ends Up on Your Screen

This document traces the full life of a single job listing — from the moment we request it from a remote website to the moment it appears as a card in your browser. Every step is real code; file paths are included so you can follow along.

---

## 🗺️ Big Picture

```
┌─────────────────────────────────────────────────────────────────┐
│                        Every 12 hours                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐       │
│  │ Remotive │  │ Rekrute  │  │ LinkedIn │  │  Indeed  │       │
│  │ JSON API │  │ HTML     │  │ HTML     │  │ RSS XML  │       │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────┬─────┘       │
│       └─────────────┴──────────────┴──────────────┘            │
│                            │ Promise.allSettled()               │
│                            ▼                                    │
│                    [ Raw job arrays ]                           │
│                            │                                    │
│                            ▼                                    │
│                   🔍 IT Keyword Filter                          │
│              (remove commercial, journalist, etc.)              │
│                            │                                    │
│                            ▼                                    │
│                   🔁 Deduplication                              │
│           (skip if title + company already in DB)               │
│                            │                                    │
│                            ▼                                    │
│                   🗄️ PostgreSQL (jobs table)                    │
└─────────────────────────────────────────────────────────────────┘
                             │
                      HTTP GET /api/jobs
                             │
┌─────────────────────────────────────────────────────────────────┐
│                   Express API Server                            │
│   Validate query params → Build SQL → Query DB → Return JSON   │
└─────────────────────────────────────────────────────────────────┘
                             │
                      JSON response
                             │
┌─────────────────────────────────────────────────────────────────┐
│                    React Frontend                               │
│   React Query fetches → renders Job Cards → user sees results  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Step 1 — Trigger: Server startup or 12-hour timer

**File:** `artifacts/api-server/src/index.ts`

When the API server starts, it immediately calls `scheduleIngestion()`. This function:

1. Checks if there are any jobs in the database with `createdAt >= now - 12 hours`
2. **If yes:** skips — data is fresh enough
3. **If no:** calls `runIngestion()` right away

After the initial run, `setInterval` calls the same logic every 12 hours automatically. This means the board is always at most 12 hours stale, even after a server restart.

```
Server starts
    │
    ▼
Any jobs ingested in last 12h?
    ├── YES → log "skipping", wait 12h, repeat
    └── NO  → call runIngestion() now
```

---

## Step 2 — Parallel fetch from all sources

**File:** `artifacts/api-server/src/lib/ingestion.ts` → `runIngestion()`

First, jobs older than **60 days** are deleted from the database (TTL cleanup). Then all sources are fired simultaneously:

```typescript
const [remotiveResult, ...scraperResults] = await Promise.allSettled([
  fetchRemotiveJobs(),        // JSON API
  new RekruteSource().fetch(), // HTML scraping
  new LinkedInSource().fetch(), // HTML scraping
  new IndeedSource().fetch(),   // RSS XML scraping
]);
```

`Promise.allSettled()` is important: unlike `Promise.all()`, it **never throws** even if some sources fail. Each result is either `{ status: "fulfilled", value: [...] }` or `{ status: "rejected", reason: Error }`. Failed sources are logged as warnings and skipped.

---

## Step 3 — Per-source fetch, parse, and normalize

Each source is a class implementing the `JobSource` interface (`lib/sources/types.ts`):

```typescript
interface JobSource {
  name: string;
  fetch(): Promise<InsertJob[]>;  // must never throw — return [] on error
}
```

### Example: Rekrute (`rekrute.source.ts`)

```
1. Axios GET https://www.rekrute.com/offres.html?s=3&p=1&o=1&c=19
       │
2. Cheerio parses the HTML
       │
3. For each <li class="post-id"> card:
   - title  ← a.titreJob text, split on " | "
   - company ← img.photo[alt]
   - location ← the part after " | " in the title
   - country ← text in parentheses, e.g. "(Maroc)" → "Morocco"
   - postedAt ← em.date span:first-child, parsed from "DD/MM/YYYY"
   - type ← regex on card text: "CDI" → Full-time, "Stage" → Internship
   - stack ← scan title + description for known tech names
   - level ← inferred from title: "Junior", "Senior", "Lead", etc.
       │
4. Apply isITJob() filter → keep only genuine IT roles
       │
5. Return array of InsertJob objects
```

### Example: Remotive (`ingestion.ts` → `fetchRemotiveJobs()`)

```
1. Axios GET https://remotive.com/api/remote-jobs?category=software-dev&limit=50
       │
2. Response is already JSON — no parsing needed
       │
3. For each job in response.data.jobs:
   - Map field names (company_name → company, etc.)
   - Parse publication_date string to Date object
   - Extract country from candidate_required_location
   - Copy tags array as stack
       │
4. Return array of InsertJob objects
```

---

## Step 4 — IT keyword filter

**File:** `artifacts/api-server/src/lib/sources/it-filter.util.ts`

Every source calls `isITJob(title, description)` before returning results. The function applies a 3-step test:

```
1. Does the title contain a BLOCKLIST term?
   (e.g. "commercial", "journaliste", "matériaux")
        │
        YES → reject immediately
        NO  → continue
        │
2. Does the title contain an IT keyword?
   (e.g. "développeur", "software engineer", "python", "devops")
        │
        YES → accept
        NO  → continue
        │
3. Does the description contain 2+ IT keywords?
        │
        YES → accept (neutral title like "Stage PFE" with clear IT description)
        NO  → reject
```

This three-step logic prevents false positives like "Ingénieur Commercial" (blocked at step 1) and "Journalist Digital Web" (blocked at step 1 by "journalist") while allowing genuine edge cases like "Stage PFE Data Science" (no match at step 2, but 3+ IT keywords in the description).

---

## Step 5 — Deduplication

**File:** `artifacts/api-server/src/lib/ingestion.ts` → `deduplicateJobs()`

Before inserting anything, we query the database for all existing jobs by `(title, company)` pairs:

```
New jobs from all sources: 150 fetched
       │
Query DB: SELECT title, company FROM jobs WHERE (title, company) IN (...)
       │
Filter out any job whose (title + company) already exists
       │
Result: e.g. 23 genuinely new jobs
```

This means running ingestion twice in a row never creates duplicates. A job from Rekrute that was ingested 3 days ago won't be inserted again even if it's still showing on Rekrute today.

---

## Step 6 — Database insert

**File:** `artifacts/api-server/src/lib/ingestion.ts`

The deduplicated new jobs are inserted in a single batch:

```typescript
await db.insert(jobsTable).values(newJobs);
```

Each row gets an auto-incremented `id` and a `createdAt` timestamp set to the current time (`defaultNow()`). The `postedAt` field holds the original date from the source (when the company actually posted the job).

---

## Step 7 — API request from the browser

**File:** `artifacts/api-server/src/routes/jobs.ts`

When the React frontend needs jobs, it calls `GET /api/jobs` with query parameters like:

```
GET /api/jobs?postedWithin=7&country=Morocco&level=Senior,Mid&limit=20&page=1
```

The route handler:
1. **Validates** the query params using Zod — rejects bad values with a 400 error
2. **Builds SQL conditions** dynamically based on which filters were provided
3. **Runs two queries in parallel** — one for the total count (for pagination), one for the page of results
4. **Returns JSON** validated against a Zod response schema

The date filter is especially careful — it matches jobs where **either** `createdAt` (when we ingested it) **or** `postedAt` (when the source posted it) falls within the requested window. This ensures that a job originally posted 2 weeks ago but ingested yesterday still shows up in "Last 7 days".

---

## Step 8 — Rendering in React

**File:** `artifacts/job-board/src/pages/Home.tsx`

The frontend uses **React Query** (via a generated hook `useListJobs()`) to fetch data:

```typescript
const { data, isLoading } = useListJobs({
  postedWithin: 7,
  country: "Morocco",
  level: "Senior,Mid",
  page: 1,
  limit: 20,
});
```

React Query:
1. Makes the HTTP request automatically when the component mounts
2. Shows `isLoading: true` while waiting → the UI renders skeleton cards
3. On success, updates `data` → React re-renders with real job cards
4. Caches the result for 30 seconds — navigating back to the list doesn't re-fetch

Each `JobCard` component receives a single job object and renders the title, company, location, stack tags, level badge, type badge, and "save" bookmark.

---

## Complete Timeline (Happy Path)

```
T+0:00  Server starts
T+0:01  bootstrapIngestion() detects no recent jobs in DB
T+0:02  runIngestion() begins — all sources fire in parallel
T+0:12  Remotive responds (2 seconds)  → 48 jobs
T+0:17  Rekrute page 1 responds (5s)  → 17 IT jobs after filter
T+0:22  Rekrute page 2 responds       → 14 IT jobs after filter
T+0:27  Rekrute page 3 responds       → 11 IT jobs after filter
T+0:32  LinkedIn returns 0 (blocked)
T+0:32  Indeed returns 0 (blocked)
T+0:33  Deduplication: 90 total → 87 new (3 already in DB)
T+0:33  INSERT 87 rows into jobs table
T+0:33  "Ingestion cycle complete" logged

T+??:?? User opens DevBoard in browser
T+??:?? GET /api/jobs?postedWithin=7&limit=20
T+??:?? Server queries DB → returns 87 jobs, page 1
T+??:?? React renders 20 job cards with correct filters
```
