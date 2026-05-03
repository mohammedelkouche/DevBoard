import { Router, type IRouter } from "express";
import { runIngestion } from "../lib/ingestion";
import { RunIngestionResponse } from "@workspace/api-zod";

const router: IRouter = Router();

/**
 * POST /ingestion/run
 * Manually triggers the job ingestion pipeline.
 * Fetches from Remotive API (falls back to mock data) and inserts new jobs.
 */
router.post("/ingestion/run", async (req, res): Promise<void> => {
  const result = await runIngestion();
  res.json(
    RunIngestionResponse.parse({
      ...result,
      timestamp: new Date().toISOString(),
    })
  );
});

export default router;
