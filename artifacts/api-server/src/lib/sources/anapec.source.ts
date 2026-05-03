import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";

/**
 * ANAPEC source — Morocco's official government employment agency.
 *
 * Status (checked 2026-05-03): the site consistently times out after 30 s even
 * with headless Chromium.  ANAPEC's infrastructure is slow or geographically
 * restricted and cannot be reliably scraped from this environment.
 *
 * To re-enable: test connectivity to https://www.anapec.org from the deployment
 * region, increase timeout to 60 s, and confirm the listing URL:
 *   https://www.anapec.org/sigec-app-rv/fr/demandeurs/rechercheoffre/index?filiere=INFORMATIQUE
 */
export class AnapecSource implements JobSource {
  name = "anapec";

  async fetch(): Promise<InsertJob[]> {
    logger.info(
      { source: this.name },
      "ANAPEC: skipped — site times out (government server unreachable from this region)"
    );
    return [];
  }
}
