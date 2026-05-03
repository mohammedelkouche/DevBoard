import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";

/**
 * Freelance.ma source — Morocco's primary freelance marketplace.
 *
 * Status (checked 2026-05-03): the previously used category URLs
 *   /projets/cat/developpement-web
 *   /projets/cat/developpement-mobile
 * both return HTTP 404. The site appears to have changed its URL structure.
 *
 * To re-enable: discover the new listing URL (check the live site navigation),
 * then implement Puppeteer scraping with the updated path.
 */
export class FreelanceMaSource implements JobSource {
  name = "freelancema";

  async fetch(): Promise<InsertJob[]> {
    logger.info(
      { source: this.name },
      "Freelance.ma: skipped — category URLs return 404 (site restructured)"
    );
    return [];
  }
}
