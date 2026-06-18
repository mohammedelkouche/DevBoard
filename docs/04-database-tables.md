# Database Tables — Complete Reference

DevBoard uses a single PostgreSQL database with one table: **`jobs`**. This document explains every column, the choices behind each one, how queries work, and the maintenance rules that keep the database lean.

---

## 🗄️ What is a Database Table?

A database table is like a spreadsheet. Each **row** is one record (one job listing). Each **column** is a field that every row has (like "title" or "company"). Unlike a spreadsheet, the database enforces rules: a column marked `NOT NULL` will refuse to save a row that's missing that field.

---

## 📋 The `jobs` Table

**Defined in:** `lib/db/src/schema/jobs.ts`

```
┌──────────────┬─────────────────────────────┬──────────┬──────────────────────────────┐
│ Column       │ Type                        │ Required │ Description                  │
├──────────────┼─────────────────────────────┼──────────┼──────────────────────────────┤
│ id           │ SERIAL (auto integer)       │ auto     │ Unique row identifier        │
│ title        │ TEXT                        │ YES      │ Job title                    │
│ company      │ TEXT                        │ YES      │ Employer name                │
│ location     │ TEXT                        │ YES      │ City + country text          │
│ country      │ TEXT                        │ YES      │ Normalised country name      │
│ stack        │ TEXT[] (array)              │ YES      │ Tech tags, e.g. ["React"]    │
│ level        │ TEXT                        │ YES      │ Junior / Mid / Senior / Lead │
│ type         │ TEXT                        │ YES      │ Full-time / Contract / etc.  │
│ description  │ TEXT                        │ YES      │ Full job description (HTML)  │
│ apply_url    │ TEXT                        │ YES      │ Link to apply                │
│ source       │ TEXT                        │ YES      │ remotive / rekrute / etc.    │
│ posted_at    │ TIMESTAMPTZ                 │ YES      │ Original posting date        │
│ created_at   │ TIMESTAMPTZ (default NOW()) │ auto     │ When WE ingested the job     │
└──────────────┴─────────────────────────────┴──────────┴──────────────────────────────┘
```

---

## 🔍 Column Details

### `id` — Serial Primary Key

```sql
id SERIAL PRIMARY KEY
```

An auto-incrementing integer. PostgreSQL assigns the next available number each time a row is inserted. You never set this manually. It's the unique identifier used in the URL when viewing a job: `/jobs/142`.

**Why integer and not UUID?** UUIDs (like `f47ac10b-58cc-4372-a567-0e02b2c3d479`) are globally unique across all servers, which is useful in distributed systems. We have one server and one database, so sequential integers are simpler, smaller to store, and faster to query.

---

### `title` — Job Title

```sql
title TEXT NOT NULL
```

The raw job title as scraped from the source. Examples:
- `"Développeur Full Stack Junior"`
- `"Senior Backend Engineer"`
- `"Ingénieur Devops Cloud H/F"`

Titles are used in the keyword search (`ILIKE '%react%'`) and in deduplication (a job is considered a duplicate if `(title, company)` already exists).

**Why TEXT and not VARCHAR(255)?** `TEXT` in PostgreSQL has no length limit. Job descriptions from some sources can be very long. Using `VARCHAR(255)` would risk truncation errors. PostgreSQL stores both types identically on disk, so there's no performance cost.

---

### `company` — Employer Name

```sql
company TEXT NOT NULL
```

The company or organisation posting the job. Examples: `"Stripe"`, `"Sofrecom Morocco"`, `"Orange"`.

Used in keyword search and in the deduplication check alongside `title`.

---

### `location` — Human-Readable Location

```sql
location TEXT NOT NULL
```

A free-form location string as it comes from the source. Examples:
- `"Casablanca, Maroc"`
- `"Paris (75)"`
- `"Remote — Worldwide"`

This is displayed in the UI. The structured `country` field is used for filtering.

---

### `country` — Normalised Country for Filtering

```sql
country TEXT NOT NULL
```

A cleaned, English country name used exclusively for the country filter. Examples: `"Morocco"`, `"France"`, `"Remote"`, `"USA"`.

**Why a separate column?** The `location` field from different sources is inconsistent — one source writes `"Maroc"`, another writes `"Morocco"`, another writes `"MA"`. Normalising to a single controlled value in `country` means the filter `country = 'Morocco'` works regardless of which source the job came from.

**Possible values (inferred at ingestion):**
`Morocco`, `France`, `Germany`, `Belgium`, `Canada`, `USA`, `Remote`, or the raw location string if no match is found.

---

### `stack` — Technology Tags (Array)

```sql
stack TEXT[] NOT NULL DEFAULT '{}'
```

A PostgreSQL native array of technology names. Examples:
```
{"React","TypeScript","Node.js","PostgreSQL"}
{"Python","Django","Redis"}
{}
```

This is the most architecturally interesting column. Storing tags as a native array allows a single SQL query to filter jobs that use **any** of the selected technologies:

```sql
-- "Show me jobs that use React OR Vue.js OR Angular"
WHERE stack && '{"React","Vue.js","Angular"}'::text[]
```

The `&&` operator is PostgreSQL's array overlap operator — it returns true if the two arrays share at least one element.

**How tags are extracted:** At ingestion time, `extractStack(title + description)` scans the text for ~50 known technology names (`React`, `Python`, `Docker`, `AWS`, etc.). Up to 6 matching names are stored. See `lib/db/src/sources/types.ts`.

**Why not a separate `job_tags` junction table?** A normalisation purist would store tags in a separate table. For this use case — read-heavy, infrequent writes, a bounded list of ~50 technologies — the array column is simpler, faster to query, and doesn't require a JOIN.

---

### `level` — Experience Level

```sql
level TEXT NOT NULL
```

One of four values: `"Junior"`, `"Mid"`, `"Senior"`, `"Lead"`.

Inferred at ingestion by scanning the job title for signals:
| Title contains | → level |
|---|---|
| "junior", "jr", "débutant", "stage", "intern" | Junior |
| "senior", "sr", "confirmé", "expérimenté" | Senior |
| "lead", "principal", "staff", "architect", "directeur" | Lead |
| (nothing) | Mid |

---

### `type` — Contract Type

```sql
type TEXT NOT NULL
```

One of: `"Full-time"`, `"Contract"`, `"Freelance"`, `"Internship"`.

Mapped from source-specific vocabulary at ingestion:
| Source says | → type |
|---|---|
| "CDI", "full_time", "Full-time" | Full-time |
| "CDD", "contract", "contrat" | Contract |
| "Freelance", "mission", "indépendant" | Freelance |
| "Stage", "intern", "stage pfe" | Internship |

---

### `description` — Job Description

```sql
description TEXT NOT NULL
```

The full job description, often containing HTML tags (`<p>`, `<ul>`, `<li>`, etc.). The frontend renders this as HTML in the job detail page.

**Why store HTML and not plain text?** Stripping HTML at ingestion time is lossy — you lose formatting (bold key requirements, bullet lists of skills) that improves readability. Rendering HTML in the frontend with `dangerouslySetInnerHTML` is safe here because we control the sources and the HTML comes from established job boards, not user input.

---

### `apply_url` — Application Link

```sql
apply_url TEXT NOT NULL
```

The direct URL to apply for the job. Clicking "Apply" in the UI opens this in a new tab. May point to the source site's job page (Rekrute, LinkedIn) or the company's own careers page (Remotive jobs often link directly to the company).

---

### `source` — Data Origin

```sql
source TEXT NOT NULL
```

Which source provided this job. Possible values: `"remotive"`, `"rekrute"`, `"linkedin"`, `"indeed"`, `"mock"`.

Used for debugging and attribution. Not currently shown in the UI but visible in API responses and useful for identifying which scraper produced a bad result.

---

### `posted_at` — Original Posting Date

```sql
posted_at TIMESTAMPTZ NOT NULL
```

The date the company posted the job on the **source website**. `TIMESTAMPTZ` means "timestamp with timezone" — PostgreSQL stores it in UTC and converts to local time when needed.

Used for:
- Ordering jobs (newest first): `ORDER BY posted_at DESC`
- TTL cleanup: jobs with `posted_at < NOW() - 60 days` are deleted

---

### `created_at` — Our Ingestion Date

```sql
created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
```

The timestamp when **we** saved the job to our database. Set automatically by PostgreSQL (`DEFAULT NOW()`) — you never set this in application code.

This is different from `posted_at`. A job originally posted on Rekrute 3 weeks ago will have:
- `posted_at = 3 weeks ago` (when Rekrute published it)
- `created_at = today` (when our ingestion run saved it)

Used for:
- The "Posted Within" date filter: `created_at >= NOW() - 7 days OR posted_at >= NOW() - 7 days`
- The startup ingestion check: "are there any jobs with `created_at > 12 hours ago`?"

---

## 🔄 Deduplication Strategy

Before inserting new jobs, we check for duplicates using a composite key of `(title, company)`:

```sql
SELECT title, company FROM jobs
WHERE (title, company) IN (
  ('Développeur Full Stack', 'Sofrecom'),
  ('Senior Backend Engineer', 'Stripe'),
  ...
)
```

A job is considered a duplicate if its exact `(title, company)` pair already exists. This is a pragmatic choice:
- **Pros:** Simple, fast, catches the same job re-appearing on Rekrute across multiple ingestion runs
- **Cons:** Two different companies named "Acme" posting the same generic title would be incorrectly deduplicated. In practice this is rare for software jobs.

---

## 🗑️ TTL — Automatic Cleanup

At the start of every ingestion run, jobs older than **60 days** are deleted:

```sql
DELETE FROM jobs WHERE posted_at < NOW() - INTERVAL '60 days'
```

This prevents the database from growing indefinitely. A job posted more than 2 months ago is almost certainly no longer accepting applications.

---

## 📊 Typical Query Examples

**List 20 Senior React jobs in Morocco, newest first:**
```sql
SELECT * FROM jobs
WHERE country ILIKE '%Morocco%'
  AND level = 'Senior'
  AND stack && '{"React"}'::text[]
ORDER BY posted_at DESC
LIMIT 20 OFFSET 0;
```

**Count jobs by country:**
```sql
SELECT country, COUNT(*) as count
FROM jobs
GROUP BY country
ORDER BY count DESC;
```

**Top 10 most common technologies:**
```sql
SELECT unnested_stack AS label, COUNT(*) AS count
FROM jobs, unnest(stack) AS unnested_stack
GROUP BY unnested_stack
ORDER BY count DESC
LIMIT 10;
```

**Jobs ingested in the last 12 hours:**
```sql
SELECT COUNT(*) FROM jobs
WHERE created_at >= NOW() - INTERVAL '12 hours';
```
