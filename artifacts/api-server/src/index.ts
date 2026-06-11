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

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  // Auto-ingest on startup if the DB has no jobs ingested in the last 7 days.
  // This ensures the board always shows fresh results after a server restart.
  bootstrapIngestion().catch((e) => logger.error({ err: e }, "Bootstrap ingestion failed"));
});

async function bootstrapIngestion(): Promise<void> {
  try {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(jobsTable)
      .where(gte(jobsTable.createdAt, cutoff));

    const recentCount = Number(row?.count ?? 0);

    if (recentCount === 0) {
      logger.info("No jobs ingested in the last 7 days — running startup ingestion");
      const result = await runIngestion();
      logger.info(
        { newJobs: result.newJobs, totalFetched: result.totalFetched, sources: result.sources },
        "Startup ingestion complete"
      );
    } else {
      logger.info({ recentCount }, "DB has recent jobs — skipping startup ingestion");
    }
  } catch (e) {
    logger.error({ err: e }, "bootstrapIngestion error — continuing without auto-ingest");
  }
}
