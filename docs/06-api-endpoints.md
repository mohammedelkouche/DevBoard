# API Endpoints — Complete Reference

The DevBoard API is a REST API served by the Express backend at `/api`. All endpoints return JSON. The full contract is defined in `lib/api-spec/openapi.yaml` — this document is the human-readable version.

---

## Base URL

| Environment | Base URL |
|---|---|
| Development (Replit preview) | `https://<your-repl>.replit.dev/api` |
| Local (via proxy) | `http://localhost:80/api` |

> Note: Never call the backend port directly (e.g. `localhost:8080`). Always go through the shared proxy on port 80.

---

## 📋 Endpoints Overview

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/jobs` | Paginated, filtered list of jobs |
| `GET` | `/api/jobs/stats` | Aggregated counts by country, level, type, stack |
| `GET` | `/api/jobs/recent` | 6 most recently posted jobs |
| `GET` | `/api/jobs/:id` | Single job by ID |
| `POST` | `/api/ingestion/run` | Trigger a manual ingestion run |

---

## GET `/api/jobs`

Returns a paginated, filtered list of jobs. All filters are optional and combinable.

### Query Parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| `search` | string | — | Keyword search across title, company, and description (case-insensitive) |
| `country` | string | — | Comma-separated country names. OR logic — `Morocco,France` returns jobs from either. Partial match (e.g. `Moroc` matches `Morocco`) |
| `level` | string | — | Comma-separated levels: `Junior`, `Mid`, `Senior`, `Lead`. OR logic. |
| `type` | string | — | Comma-separated types: `Full-time`, `Contract`, `Freelance`, `Internship`. OR logic. |
| `stack` | string | — | Comma-separated tech names: `React,Node.js`. Returns jobs whose stack overlaps with any of these. |
| `postedWithin` | number | — | Number of days. `7` = last 7 days. Matches if either `postedAt` or `createdAt` falls within the window. |
| `page` | integer | `1` | Page number for pagination |
| `limit` | integer | `20` | Results per page (max: 100) |

### Example Requests

```http
# All jobs (default)
GET /api/jobs

# Senior React developers in Morocco, last 7 days
GET /api/jobs?country=Morocco&level=Senior&stack=React&postedWithin=7

# Search for "python" across all countries, page 2
GET /api/jobs?search=python&page=2&limit=20

# Full-time OR Contract jobs in France OR Belgium
GET /api/jobs?country=France,Belgium&type=Full-time,Contract
```

### Response

```json
{
  "jobs": [
    {
      "id": 142,
      "title": "Développeur Full Stack React/Node.js",
      "company": "Sofrecom",
      "location": "Casablanca, Maroc",
      "country": "Morocco",
      "stack": ["React", "Node.js", "TypeScript", "PostgreSQL"],
      "level": "Mid",
      "type": "Full-time",
      "description": "<p>Nous recherchons un développeur full stack...</p>",
      "applyUrl": "https://www.rekrute.com/offre.html?id=...",
      "source": "rekrute",
      "postedAt": "2025-04-12T09:00:00.000Z",
      "createdAt": "2025-04-14T08:23:11.000Z"
    }
    // ... up to `limit` more jobs
  ],
  "total": 87,
  "page": 1,
  "limit": 20,
  "totalPages": 5
}
```

### How Filtering Works Internally

Each filter adds a SQL `WHERE` condition. Multiple filters are combined with `AND` (all must match). Within a single filter, multiple values are combined with `OR`.

```
country=Morocco,France   → WHERE (country ILIKE '%Morocco%' OR country ILIKE '%France%')
level=Senior,Mid         → WHERE level IN ('Senior', 'Mid')
stack=React,Vue.js       → WHERE stack && '{"React","Vue.js"}'::text[]
search=python            → WHERE (title ILIKE '%python%' OR company ILIKE '%python%' OR description ILIKE '%python%')
postedWithin=7           → WHERE (created_at >= now-7d OR posted_at >= now-7d)
```

---

## GET `/api/jobs/stats`

Returns aggregated counts grouped by country, level, type, and top technologies. Used by the Stats dashboard page.

> **Important:** This endpoint must be defined **before** `/api/jobs/:id` in the router, because Express would otherwise interpret `stats` as a job ID and return a 404.

### Example Request

```http
GET /api/jobs/stats
```

### Response

```json
{
  "total": 120,
  "byCountry": [
    { "label": "Morocco", "count": 68 },
    { "label": "France",  "count": 29 },
    { "label": "Remote",  "count": 23 }
  ],
  "byLevel": [
    { "label": "Mid",    "count": 51 },
    { "label": "Senior", "count": 38 },
    { "label": "Junior", "count": 20 },
    { "label": "Lead",   "count": 11 }
  ],
  "byType": [
    { "label": "Full-time",  "count": 95 },
    { "label": "Contract",   "count": 14 },
    { "label": "Freelance",  "count": 7 },
    { "label": "Internship", "count": 4 }
  ],
  "byStack": [
    { "label": "JavaScript", "count": 44 },
    { "label": "React",      "count": 38 },
    { "label": "Python",     "count": 31 },
    { "label": "Java",       "count": 27 },
    { "label": "TypeScript", "count": 22 }
  ]
}
```

The `byStack` counts are computed using PostgreSQL's `unnest()` function, which expands the `stack` array column into individual rows so each technology can be counted separately:

```sql
SELECT unnested_stack AS label, COUNT(*) AS count
FROM jobs, unnest(stack) AS unnested_stack
GROUP BY unnested_stack
ORDER BY count DESC
LIMIT 15;
```

---

## GET `/api/jobs/recent`

Returns the 6 most recently posted jobs. Used for the "Latest" highlight section on the home page. No parameters.

### Example Request

```http
GET /api/jobs/recent
```

### Response

An array of up to 6 job objects (same shape as a single item in `/api/jobs`), ordered by `posted_at` descending.

```json
[
  {
    "id": 201,
    "title": "Senior DevOps Engineer",
    "company": "OCP Group",
    ...
  },
  ...
]
```

---

## GET `/api/jobs/:id`

Returns a single job by its numeric ID. Used by the job detail page.

### Path Parameter

| Parameter | Type | Description |
|---|---|---|
| `id` | integer | The job's unique ID (from the `id` column) |

### Example Request

```http
GET /api/jobs/142
```

### Success Response

A single job object (same shape as items in `/api/jobs`).

### Error Responses

```json
// 400 — ID is not a valid number
{ "error": "Invalid job ID" }

// 404 — No job found with that ID
{ "error": "Job not found" }
```

---

## POST `/api/ingestion/run`

Triggers an ingestion run manually — fetches from all sources, filters, deduplicates, and inserts new jobs. This is the same function called automatically every 12 hours. Available on the Stats page via the "Run Ingestion" button.

### Request Body

None required. The endpoint takes no input.

### Example Request

```http
POST /api/ingestion/run
```

### Response

```json
{
  "newJobs": 23,
  "totalFetched": 87,
  "sources": ["remotive", "rekrute"]
}
```

| Field | Description |
|---|---|
| `newJobs` | How many jobs were actually inserted (after deduplication) |
| `totalFetched` | How many jobs were collected from all sources before deduplication |
| `sources` | Which sources returned at least one job |

---

## ❌ Error Handling

All endpoints follow the same error pattern:

| HTTP Status | When it happens |
|---|---|
| `400 Bad Request` | A query param or path param failed Zod validation (e.g. `?page=abc`) |
| `404 Not Found` | `/api/jobs/:id` called with an ID that doesn't exist in the database |
| `500 Internal Server Error` | An unexpected database error (rare — Drizzle and pg handle most edge cases) |

Error responses always include an `error` field:
```json
{ "error": "Human-readable description of what went wrong" }
```

---

## 🛡️ Validation

Every endpoint validates its inputs using **Zod schemas** defined in `lib/api-zod/src/`. The schemas are generated from `openapi.yaml` and used by Express route handlers:

```typescript
const parsed = ListJobsQueryParams.safeParse(req.query);
if (!parsed.success) {
  res.status(400).json({ error: parsed.error.message });
  return;
}
// From here, `parsed.data` is fully typed and safe to use
```

This means invalid input always returns a descriptive 400 error instead of crashing the server or producing a silent database error.
