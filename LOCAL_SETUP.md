# Running DevBoard Locally

## Prerequisites

Install these before anything else.

| Tool | Version | Install |
|---|---|---|
| **Node.js** | v24.x | https://nodejs.org — pick "Current" (v24) |
| **pnpm** | v10.x | `npm install -g pnpm@10` |
| **PostgreSQL** | v15 or v16 | https://www.postgresql.org/download/ |
| **Git** | any | https://git-scm.com |

> **macOS users:** Install Node.js via [nvm](https://github.com/nvm-sh/nvm) or [Homebrew](https://brew.sh) (`brew install node@24`). Install PostgreSQL via Homebrew (`brew install postgresql@16`).
>
> **Windows users:** Use [WSL2](https://learn.microsoft.com/en-us/windows/wsl/) (Ubuntu) and follow the Linux instructions inside it. Running natively on Windows is not supported — the project uses Linux-only binary overrides for esbuild, rollup, and Tailwind.

---

## ⚠️ Important: Platform Compatibility

The `pnpm-workspace.yaml` file contains `overrides` that strip out native binaries for every platform **except Linux x64** (to keep Replit's install size small). On macOS or Windows you must remove those overrides before installing, otherwise `pnpm install` will fail with missing binary errors.

Open `pnpm-workspace.yaml` and **delete the entire `overrides:` block** (roughly lines 50–130, all the entries that look like `"esbuild>@esbuild/darwin-arm64": "-"`). Keep everything else.

---

## 1. Clone the repo

```bash
git clone <your-repo-url>
cd devboard
```

---

## 2. Fix platform overrides (macOS / non-Linux only)

Open `pnpm-workspace.yaml` and remove the `overrides:` section entirely. It looks like this — delete all of it:

```yaml
overrides:
  "esbuild>@esbuild/darwin-arm64": "-"
  "esbuild>@esbuild/darwin-x64": "-"
  # ... many more lines ...
```

Linux x64 users can skip this step.

---

## 3. Install dependencies

```bash
pnpm install
```

This installs all packages across all 7 workspace packages in one command.

---

## 4. Set up the database

Create a PostgreSQL database for the project:

```bash
# Start PostgreSQL if it's not running
# macOS: brew services start postgresql@16
# Linux: sudo systemctl start postgresql

# Create the database
psql -U postgres -c "CREATE DATABASE devboard;"
```

Note your connection string — it will look like:
```
postgresql://postgres:yourpassword@localhost:5432/devboard
```

---

## 5. Create environment files

You need two `.env` files — one for the API server and one for the frontend.

### `artifacts/api-server/.env`

```env
DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/devboard
SESSION_SECRET=any-long-random-string-here
PORT=8080
NODE_ENV=development
LOG_LEVEL=info
```

### `artifacts/job-board/.env`

```env
PORT=3000
BASE_PATH=/
NODE_ENV=development
```

> **Generating SESSION_SECRET:** Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` in your terminal and paste the output.

---

## 6. Push the database schema

This creates all tables in your PostgreSQL database:

```bash
pnpm --filter @workspace/db run push
```

When prompted, type `yes` to confirm.

---

## 7. Build the shared libraries

The frontend and backend both import from shared `lib/*` packages. Build them once:

```bash
pnpm run typecheck:libs
```

---

## 8. Run the two services

Open **two terminal windows** and run one command in each.

### Terminal 1 — API Server (backend)

```bash
pnpm --filter @workspace/api-server run dev
```

The API server starts on `http://localhost:8080`. On first run it will trigger a job ingestion automatically (fetching live data from Remotive, Rekrute, LinkedIn). This takes about 30–60 seconds.

### Terminal 2 — Frontend

```bash
pnpm --filter @workspace/job-board run dev
```

The frontend starts on `http://localhost:3000`.

Open **http://localhost:3000** in your browser.

---

## 9. (Optional) Puppeteer / Rekrute scraping

Rekrute scraping uses Puppeteer (headless Chrome). On your local machine:

- **macOS:** Install Chrome or Chromium. Puppeteer will find it automatically.
- **Linux:** `sudo apt install chromium-browser` (Ubuntu/Debian) or `sudo dnf install chromium` (Fedora).
- **Windows (WSL2):** Install Chromium inside WSL: `sudo apt install chromium-browser`.

If scraping fails, Puppeteer will fall back to its own bundled Chromium. The Rekrute source will return `[]` and the board will still work with data from Remotive and LinkedIn.

---

## All commands at a glance

```bash
# Install
pnpm install

# DB schema push
pnpm --filter @workspace/db run push

# Build libs
pnpm run typecheck:libs

# Run API server (terminal 1)
pnpm --filter @workspace/api-server run dev

# Run frontend (terminal 2)
pnpm --filter @workspace/job-board run dev

# Typecheck everything
pnpm run typecheck

# Regenerate API hooks + Zod schemas from openapi.yaml (after API contract changes)
pnpm --filter @workspace/api-spec run codegen
```

---

## Ports summary

| Service | Port | URL |
|---|---|---|
| API Server | 8080 | http://localhost:8080/api/jobs |
| Frontend | 3000 | http://localhost:3000 |

---

## Troubleshooting

**`pnpm install` fails with "No matching version found" or binary errors**
→ You're on macOS/Windows. Remove the `overrides:` block from `pnpm-workspace.yaml` (see Step 2) and retry.

**`DATABASE_URL` error on startup**
→ Your `.env` file is missing or in the wrong folder. Make sure it's at `artifacts/api-server/.env`.

**`PORT` or `BASE_PATH` error when starting the frontend**
→ Make sure `artifacts/job-board/.env` exists with both `PORT=3000` and `BASE_PATH=/`.

**`drizzle-kit push` fails with "connection refused"**
→ PostgreSQL isn't running. Start it: `brew services start postgresql@16` (macOS) or `sudo systemctl start postgresql` (Linux).

**Jobs board is empty after startup**
→ The initial ingestion runs in the background. Wait ~60 seconds and refresh. If still empty, check the API server logs in Terminal 1 for source errors. The board will show mock data if all live sources fail.

**Rekrute scraping fails with Chromium error**
→ Chromium isn't in your PATH. Install it (see Step 9). Other sources (Remotive, LinkedIn) will still work.
