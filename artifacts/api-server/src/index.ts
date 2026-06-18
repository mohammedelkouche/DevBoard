import app from "./app";
import { logger } from "./lib/logger";
import { db, jobsTable } from "@workspace/db";
import { sql, gte } from "drizzle-orm";
import { runIngestion } from "./lib/ingestion";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // Run on startup, then every 12 hours to keep the board fresh.
  scheduleIngestion();
});

async function scheduleIngestion(): Promise<void> {
  // Run immediately on first call
  await runIngestionCycle();

  // Then repeat every 12 hours
  setInterval(() => {
    runIngestionCycle().catch((e) =>
      logger.error({ err: e }, "Scheduled ingestion failed")
    );
  }, TWELVE_HOURS_MS);
}

async function runIngestionCycle(): Promise<void> {
  try {
    // Check if we already have jobs ingested in the last 12 hours to avoid
    // redundant runs (e.g. if the server restarts shortly after a scheduled run).
    const cutoff = new Date(Date.now() - TWELVE_HOURS_MS);
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(jobsTable)
      .where(gte(jobsTable.createdAt, cutoff));

    const recentCount = Number(row?.count ?? 0);

    if (recentCount > 0) {
      logger.info({ recentCount }, "DB has jobs ingested in last 12 h — skipping cycle");
      return;
    }

    logger.info("Starting scheduled ingestion cycle");
    const result = await runIngestion();
    logger.info(
      { newJobs: result.newJobs, totalFetched: result.totalFetched, sources: result.sources },
      "Ingestion cycle complete"
    );
  } catch (e) {
    logger.error({ err: e }, "runIngestionCycle error");
  }
}
