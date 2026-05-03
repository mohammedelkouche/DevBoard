import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";

/**
 * Emploi.ma source — Morocco's #2 job board.
 *
 * Status (checked 2026-05-03): site returns Cloudflare 520 (unknown server error)
 * for all requests including headless Chromium. The origin server is down behind
 * Cloudflare's WAF.  This source is temporarily disabled until the site recovers.
 *
 * To re-enable: replace the stub below with Puppeteer scraping logic using:
 *   URL: https://www.emploi.ma/recherche-jobs-maroc/informatique-r16.html?page=N
 *   When the site recovers, confirmed selectors will need to be re-inspected.
 */
export class EmploiMaSource implements JobSource {
  name = "emploima";

  async fetch(): Promise<InsertJob[]> {
    logger.info(
      { source: this.name },
      "Emploi.ma: skipped — site currently returns Cloudflare 520 (server down)"
    );
    return [];
  }
}
