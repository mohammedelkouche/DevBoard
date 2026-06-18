# Technologies, Frameworks & Tools Used — and Why

## Introduction

DevBoard is a job board that collects software engineering and IT job listings from multiple websites and displays them in one place. Instead of visiting Rekrute, Remotive, LinkedIn, and Indeed separately, DevBoard aggregates all of them, removes non-IT noise, and lets you filter by country, level, tech stack, and date. The project is a **monorepo** (one repository containing multiple related apps) built entirely in TypeScript, from the database layer to the user interface.

---

## 🖥️ Frontend — what the user sees

### ⚛️ React 18
**What it is:** A JavaScript library for building user interfaces out of reusable pieces called "components". Instead of manually updating the HTML when data changes, React does it automatically.

**Why we chose it:** React is the most widely used UI library in the industry, which makes it easy to find help and hire for. The job cards, filter panel, pagination, and dark-mode toggle are all individual React components that can be updated independently without reloading the whole page.

**Where it appears:** Every page — `Home.tsx`, `JobDetail.tsx`, `Stats.tsx`, `SavedJobs.tsx` — is a React component tree.

---

### ⚡ Vite
**What it is:** A build tool that compiles and bundles your React code into files a browser can read. It also runs a fast development server with instant hot-reloading (changes appear in the browser the moment you save a file).

**Why we chose it:** Vite starts in milliseconds even in large projects, because it only compiles the file you changed — not the whole app. The older alternative (Webpack / Create React App) can take 10–30 seconds to restart. Vite is also the official tool recommended by the React team.

**Where it appears:** `artifacts/job-board/vite.config.ts` — configures the dev server port, base path, and allowed proxy hosts.

---

### 🎨 Tailwind CSS
**What it is:** A CSS framework where you style things by adding short class names directly in your HTML/JSX, instead of writing separate CSS files. For example, `className="text-sm font-bold text-primary"` gives you small, bold, brand-coloured text.

**Why we chose it:** Tailwind eliminates the need to invent class names and keeps styles co-located with the component they describe. The design stays consistent because you pull from a fixed palette of spacing, colour, and typography tokens rather than freehand pixel values.

**Where it appears:** Every component — the dark card backgrounds (`bg-card`), the teal accent colour (`text-primary`), the filter checkboxes, and the skeleton loaders all use Tailwind classes.

---

### 🌙 next-themes (dark/light mode)
**What it is:** A tiny React library that manages the user's colour-scheme preference and persists it in `localStorage` so it survives page refreshes.

**Why we chose it:** Toggling dark/light mode correctly requires handling the initial page flash (when CSS loads before JS). next-themes solves that with a blocking script injected in the `<head>`.

**Where it appears:** `artifacts/job-board/src/main.tsx` — wraps the whole app in `<ThemeProvider>`. The moon/sun icon in the top-right corner triggers it.

---

### 🔷 TypeScript
**What it is:** TypeScript is JavaScript with types added. A "type" is a label that says "this variable must be a number" or "this function must return a string". If you write the wrong thing, TypeScript tells you before you even run the code.

**Why we chose it:** The frontend talks to the backend through a generated API client. TypeScript means that if the API changes shape, every place in the UI that reads from it shows a red underline immediately — no runtime surprises.

**Where it appears:** Every `.tsx` and `.ts` file. The shared types live in `lib/api-zod` and `lib/api-client-react`.

---

## ⚙️ Backend — the server, hidden from users

### 🚂 Express 5
**What it is:** A minimal web framework for Node.js. It listens on a port, receives HTTP requests, runs your code, and sends back a response. Think of it as the traffic manager of the server.

**Why we chose it:** Express is the most battle-tested Node.js framework — tiny surface area, zero magic, easy to debug. Express 5 (the latest major version) adds native async/await error handling so you don't need try/catch in every route handler.

**Where it appears:** `artifacts/api-server/src/app.ts` — registers all routes under `/api`. The job list, stats, recent, and ingestion endpoints are all Express router handlers.

---

### 🟢 Node.js 24
**What it is:** The runtime that lets you run JavaScript (and TypeScript, after compilation) on a server instead of in a browser.

**Why we chose it:** Node 24 is the current LTS (Long-Term Support) release, meaning it receives security patches for years. It also supports native fetch and built-in test utilities.

**Where it appears:** Configured in `.nvmrc` and `package.json` `engines` field.

---

### 📡 Axios
**What it is:** An HTTP client — a tool for making network requests from your server code. For example, `axios.get("https://remotive.com/api/remote-jobs")` fetches JSON from Remotive's API.

**Why we chose it:** Axios provides automatic JSON parsing, configurable timeouts, and easy per-client header defaults (like setting a realistic `User-Agent` header to avoid being blocked by scraped sites). The browser's built-in `fetch` doesn't support per-instance config.

**Where it appears:** Every scraper (`rekrute.source.ts`, `linkedin.source.ts`, `indeed.source.ts`) creates its own Axios instance with source-specific headers and timeouts.

---

### 🌿 Cheerio
**What it is:** A fast HTML parser for Node.js that works like jQuery (a browser tool for reading and manipulating HTML). You give it an HTML string and can then do things like `$("li.post-id a.titreJob").text()` to extract text from matching elements.

**Why we chose it:** Rekrute renders job listings directly in its HTML response (server-side rendering), so we can fetch the raw HTML with Axios and parse it without running a real browser. Cheerio is 10× faster and 100× less resource-intensive than Puppeteer for sites that don't require JavaScript to render.

**Where it appears:** `rekrute.source.ts` — parses job cards, titles, companies, dates, and contract types from Rekrute's HTML.

---

### 🤖 Puppeteer
**What it is:** A library that controls a real (headless — no visible window) Chrome browser from your code. You can tell it to open a URL, wait for JavaScript to run, click buttons, and read the resulting HTML. It's used when a website builds its content in the browser with JavaScript and a plain HTTP request would return a blank page.

**Why we chose it:** Some job boards (like ANAPEC) use JavaScript-heavy rendering. Puppeteer is the standard tool for those cases. In this project Puppeteer is set up and available but ANAPEC is currently disabled because the government server times out from Replit's datacenter IPs — this is an infrastructure limitation, not a code bug.

**Where it appears:** `artifacts/api-server/src/lib/sources/browser.util.ts` — a shared utility that launches and reuses a single Chromium instance.

---

### ⏰ setInterval (Node.js built-in scheduler)
**What it is:** A built-in JavaScript function that runs a piece of code repeatedly on a timer. `setInterval(fn, 12 * 60 * 60 * 1000)` calls `fn` every 12 hours.

**Why we chose it:** We don't need a full cron-job library (like `@nestjs/schedule` or `node-cron`) for a single recurring task. Node's built-in `setInterval` is zero-dependency and fits perfectly here.

**Where it appears:** `artifacts/api-server/src/index.ts` — `scheduleIngestion()` runs ingestion on startup and then every 12 hours automatically.

---

### 📝 Pino (logging)
**What it is:** A fast structured logger for Node.js. Instead of `console.log("Job count:", 120)`, you write `logger.info({ count: 120 }, "Ingestion complete")`. The output is JSON, which is easy to search and filter in production.

**Why we chose it:** `console.log` in a server produces unstructured text that's hard to search. Pino produces JSON lines with timestamps, log levels, and structured fields. It's also the fastest Node.js logger available.

**Where it appears:** `artifacts/api-server/src/lib/logger.ts` — the singleton logger used throughout the server.

---

## 🗄️ Database — where data is stored

### 🐘 PostgreSQL
**What it is:** A database — a program that stores data in organised tables (like Excel spreadsheets, but much more powerful and reliable). PostgreSQL is the most feature-rich open-source database available.

**Why we chose it:** We use one PostgreSQL-specific feature that simpler databases lack: **array columns**. The `stack` field on each job is stored as a native `text[]` array, which allows us to query "jobs where the stack overlaps with ['React', 'Node.js']" in a single SQL statement using the `&&` operator.

**Where it appears:** Hosted as a Replit-managed PostgreSQL database. Connection string is in the `DATABASE_URL` environment variable.

---

### 🔷 Drizzle ORM
**What it is:** An ORM (Object-Relational Mapper) — a tool that lets you write database queries in TypeScript instead of raw SQL. Instead of writing:
```sql
SELECT * FROM jobs WHERE country = 'Morocco' ORDER BY posted_at DESC LIMIT 20;
```
you write:
```typescript
db.select().from(jobsTable)
  .where(eq(jobsTable.country, "Morocco"))
  .orderBy(desc(jobsTable.postedAt))
  .limit(20);
```

**Why we chose it over Prisma:** Drizzle keeps you close to SQL — it generates queries that are predictable and easy to read. Prisma abstracts more but generates complex queries that can be slow or surprising. Drizzle also has first-class support for PostgreSQL-specific features like the `&&` array overlap operator, which Prisma cannot do without raw SQL escapes.

**Where it appears:** `lib/db/src/schema/jobs.ts` — defines the table shape. All queries in `artifacts/api-server/src/routes/jobs.ts` use Drizzle's query builder.

---

### ✅ Zod
**What it is:** A validation library. You define the "shape" of data you expect, then call `.parse()` or `.safeParse()` on incoming data. If it doesn't match, you get a clear error message. If it does, you get a TypeScript-typed result.

**Why we chose it:** Every API request is validated with Zod before it touches the database. A bad query parameter (e.g. `?limit=abc`) returns a structured 400 error instead of crashing the server or producing a silent SQL error.

**Where it appears:** `lib/api-zod/src/` — defines schemas for all request params and response shapes. The same schemas are used on both server (validation) and client (type inference).

---

## 🔧 Dev Tools

### 📦 pnpm Workspaces (Monorepo)
**What it is:** pnpm is a package manager (like npm or yarn, but faster and more disk-efficient). "Workspaces" is a feature that lets one repository contain multiple packages that share dependencies.

**Why we chose it:** The frontend, backend, database schema, API spec, and API client are separate packages but tightly related. Workspaces let them import each other with `@workspace/db` and `@workspace/api-client-react` instead of publishing to npm.

**How it's structured:**
```
artifacts/job-board/       ← React frontend
artifacts/api-server/      ← Express backend
lib/db/                    ← Drizzle schema + DB client
lib/api-spec/              ← OpenAPI definition (single source of truth)
lib/api-zod/               ← Generated Zod validators
lib/api-client-react/      ← Generated React Query hooks
```

---

### 📐 Orval (API code generation)
**What it is:** A tool that reads an OpenAPI specification (a YAML file describing your API) and automatically generates TypeScript client code — React hooks, Zod schemas, and fetch functions — so you never manually write `fetch("/api/jobs")` and parse the response by hand.

**Why we chose it:** The API contract lives in one file (`lib/api-spec/openapi.yaml`). Changing it and running `pnpm --filter @workspace/api-spec run codegen` regenerates all client code automatically. The frontend is always in sync with the backend, guaranteed by TypeScript.

---

### 🏷️ ESBuild
**What it is:** A bundler — a tool that takes many TypeScript files and compiles them into a single JavaScript file the server can run. ESBuild is written in Go and is 10–100× faster than alternatives like Webpack.

**Why we chose it:** The API server needs to be compiled before it starts. ESBuild does it in under 400ms even for a large codebase with many dependencies bundled in.

---

## 📊 Why This Stack and Not Another?

| Thing | What we use | Alternative we didn't use | Why we chose ours |
|---|---|---|---|
| Frontend framework | React + Vite | Next.js | We don't need server-side rendering — the data comes from our own API. Vite is simpler and faster for a pure client-side SPA. |
| Backend framework | Express 5 | NestJS | NestJS adds decorators and dependency injection, which is powerful for large teams but introduces significant complexity for a focused project like this. Express stays out of your way. |
| Database | PostgreSQL | MongoDB | We need the `&&` array overlap operator for stack filtering. PostgreSQL's native array type handles this in one query; MongoDB would need a more complex aggregation pipeline. |
| ORM | Drizzle | Prisma | Drizzle generates readable SQL and supports PostgreSQL-specific operators natively. Prisma is more powerful for complex relations but heavier and less transparent. |
| HTML scraping | Cheerio | Puppeteer (for most sources) | Rekrute renders server-side, so a full headless browser would be overkill and slower. Cheerio parses HTML in milliseconds with no browser overhead. |
| Scheduling | Node setInterval | node-cron / @nestjs/schedule | We have exactly one recurring task. A full cron library would add a dependency with no benefit. |
| Logging | Pino | Winston | Pino is 5× faster and produces cleaner JSON output. Winston is more configurable but that flexibility isn't needed here. |
