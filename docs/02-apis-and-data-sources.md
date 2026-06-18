# APIs, Data Sources & Why Some Sources Fail

## 🌐 What is an API?

An API (Application Programming Interface) is a way for two programs to talk to each other. Think of it like ordering at a restaurant: you (our server) ask the waiter (the API) for a specific dish (job listings). The waiter goes to the kitchen (the remote server), gets what you ordered, and brings it back on a plate (a JSON or XML response).

In this project, some sources give us a clean menu (a proper JSON API with documented endpoints). Others don't have a menu at all — so we have to look through the kitchen window ourselves (HTML scraping).

---

## 📡 Data Sources

All sources run in **parallel** using `Promise.allSettled()`. This means if Rekrute takes 10 seconds but Remotive finishes in 2, we don't wait — we use Remotive's results immediately and add Rekrute's when they arrive. If one source crashes entirely, the others are unaffected.

---

### 1. Remotive.com — JSON API ✅ Active

**🔗 URL:** `https://remotive.com/api/remote-jobs?category=software-dev&limit=50`

**📥 How we get the data:** Plain HTTP GET request using Axios. No authentication, no API key required. Remotive provides a free public API.

**📦 What we receive:** A JSON object with a `"jobs"` array. Each job has:
```json
{
  "title": "Senior Backend Engineer",
  "company_name": "Stripe",
  "candidate_required_location": "Worldwide",
  "job_type": "full_time",
  "description": "<p>HTML description...</p>",
  "url": "https://remotive.com/remote-jobs/...",
  "tags": ["python", "django", "postgresql"],
  "publication_date": "2025-04-15T10:00:00"
}
```

**🔄 How we transform it:**
- `title` → `title` (direct copy)
- `company_name` → `company`
- `candidate_required_location` → `location` and `country` (we try to extract a known country name from the location string; falls back to "Remote")
- `job_type` → `type` (mapped: `"full_time"` → `"Full-time"`, `"contract"` → `"Contract"`, etc.)
- `tags` → `stack` (direct copy — Remotive's tags are already clean tech names)
- `publication_date` → `postedAt`
- Level is **inferred** from the title: "Senior" in the title → `"Senior"`, "Jr" or "Junior" → `"Junior"`, etc.
- `"remotive"` → `source`

**🌍 What jobs it provides:** Fully remote positions worldwide — US, EU, and global companies. Strong in Python, JavaScript, DevOps, and data engineering roles.

**⚠️ Limitations:** Capped at 50 results per request (the free API limit). Jobs are only remote — no office or hybrid positions.

---

### 2. Rekrute.com — HTML Scraping ✅ Active (most reliable)

**🔗 URL:** `https://www.rekrute.com/offres.html?s=3&p={page}&o=1&c=19`
- `s=3` = IT & Télécommunications sector
- `c=19` = Informatique / Réseaux / Télécoms sub-category
- `p=1,2,3` = page number (we scrape up to 3 pages → ~150 jobs per run)

**📥 How we get the data:** Rekrute renders job listings directly in the server's HTML response (server-side rendering). This means a plain Axios HTTP GET request returns the full page with all job cards visible — no JavaScript execution required. We parse the HTML with Cheerio.

**📦 What the HTML contains:** Each job is an `<li class="post-id">` element with:
```
a.titreJob    → "Développeur Full Stack | Casablanca (Maroc)"
img.photo[alt] → company name
em.date span:first-child → "15/05/2025" (DD/MM/YYYY)
card text → contract type (CDI / CDD / Freelance / Stage)
.info span → description excerpt
```

**🔄 How we transform it:**
- Title: extracted and split on `" | "` — the part before is the actual title, the part after contains city and country
- Country: parsed from the parentheses `(Maroc)` → `"Morocco"`; we map French country names to English
- Date: converted from `DD/MM/YYYY` to a JavaScript `Date` object
- Contract: regex-matched from card text — "CDI" → `"Full-time"`, "CDD" → `"Contract"`, "Freelance" → `"Freelance"`, "Stage" → `"Internship"`
- Stack: extracted by scanning the title and description for known tech names (React, Python, Java, etc.)
- Level: inferred from the title ("Junior", "Senior", "Lead", etc.)

**🌍 What jobs it provides:** Moroccan IT jobs, primarily in Casablanca, Rabat, and Marrakech. Covers developers, network engineers, sysadmins, and data roles.

**⚠️ Limitations:** Rekrute's HTML structure can change without notice — if selectors break, the scraper returns 0 results silently. The verified selectors (as of May 2026) are documented in `replit.md`. Rekrute does not block Replit's datacenter IPs, making it the most reliable non-API source.

---

### 3. LinkedIn Public Listings — HTTP Scraping ✅ Active (may be blocked)

**🔗 URL:** `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords=software+developer&location=Morocco&start=0`

**📥 How we get the data:** LinkedIn provides a semi-public endpoint for its job search that returns HTML fragments. We make an Axios GET with a browser-like User-Agent header and parse the response with Cheerio.

**📦 What we receive:** HTML list items containing job card snippets with title, company name, location, and a link to the full posting.

**🔄 How we transform it:**
- Title, company, and location are extracted from the HTML structure
- The apply URL points to the LinkedIn job page
- Stack, level, and type are inferred from the title (no description is available in the listing view)
- `"linkedin"` → `source`

**🌍 What jobs it provides:** A small number of Moroccan and international software roles (typically 2–10 results per run due to LinkedIn's rate limiting).

**⚠️ Limitations:** LinkedIn actively rate-limits and blocks scrapers. From Replit's shared datacenter IPs, requests are frequently rejected with 429 (Too Many Requests) or 403 (Forbidden). When blocked, the source returns `[]` gracefully — it never crashes the ingestion pipeline. This is **expected behaviour**, not a bug.

---

### 4. Indeed — RSS Feed Scraping ✅ Active (often blocked)

**🔗 URLs:**
- `https://www.indeed.com/rss?q=software+developer&sort=date&limit=50` (worldwide)
- `https://fr.indeed.com/rss?q=développeur+informatique&sort=date&limit=50` (France)
- `https://ma.indeed.com/rss?q=développeur+informatique&sort=date&limit=50` (Morocco)

**📥 How we get the data:** Indeed provides RSS feeds (Really Simple Syndication) — a standard XML format for publishing updates. We fetch the XML with Axios and parse it with Cheerio in XML mode.

**📦 What an RSS item looks like:**
```xml
<item>
  <title>Software Engineer - Acme Corp</title>
  <link>https://ma.indeed.com/rc/clk?jk=abc123</link>
  <description>Job description HTML...</description>
  <pubDate>Mon, 15 Apr 2025 10:00:00 GMT</pubDate>
</item>
```

**🔄 How we transform it:**
- Title: split on ` - ` to separate job title from company name. "Software Engineer - Acme Corp" → `title: "Software Engineer"`, `company: "Acme Corp"`
- Description: HTML-stripped to plain text
- `pubDate` → `postedAt`
- Country is derived from which RSS feed responded (indeed.com → "Remote", fr.indeed.com → "France", ma.indeed.com → "Morocco")

**🌍 What jobs it provides:** International remote roles (indeed.com), French IT jobs (fr.indeed.com), and Moroccan IT jobs (ma.indeed.com).

**⚠️ Limitations:** Indeed's RSS endpoints are protected by Cloudflare. From Replit's datacenter IPs, all three feeds return **403 Forbidden**. The source returns `[]` gracefully. This is **not a bug** — it is Cloudflare bot detection operating as designed. Indeed RSS works fine from residential IPs and local development.

---

### 5. ANAPEC — ⛔ Disabled

**Why disabled:** ANAPEC is Morocco's national employment agency. Their public website and API are unreachable from Replit's datacenter region — every request times out after 15 seconds. This is a government network firewall issue, not a code problem. The source class exists in `anapec.source.ts` and returns `[]` immediately when called, so re-enabling it is safe — just slow.

---

### 6. Emploi.ma — ⛔ Disabled

**Why disabled:** The site returns Cloudflare error 520 ("Web server returned an unknown error"), meaning the origin server behind Cloudflare is down. Re-enable when the site recovers.

---

### 7. Mock Data — Fallback only

**When it activates:** If **all** live sources return zero jobs (every API is blocked or down simultaneously), the ingestion pipeline falls back to 35 realistic mock job listings covering all countries, stacks, and levels in the project's data model.

**Purpose:** Ensures the job board is never completely empty, even during total network outages. Mock jobs are labelled with `source: "mock"` in the database.

---

## 🛡️ Why Scraping Sometimes "Fails" — and Why That's Normal

Scraping is inherently fragile because we're reading websites that were designed for human browsers, not automated servers. Three things commonly cause scrapers to return zero results:

| Cause | What it looks like | What we do |
|---|---|---|
| **IP blocking** | 403 Forbidden, 429 Too Many Requests | Return `[]`, log a warning, continue with other sources |
| **Bot detection (Cloudflare)** | 403 with Cloudflare headers | Same — return `[]` gracefully |
| **HTML structure changed** | Cheerio finds no matching elements | Return `[]`, log a warning — requires a selector update |
| **Server unreachable** | Timeout after 15 seconds | Return `[]`, log a warning |

The ingestion pipeline uses `Promise.allSettled()` which **guarantees** that a failure in one source never stops the others from running. Even if three out of four sources fail, the fourth succeeds and its jobs are saved.
