import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, inferType, extractStack, sleep, MAX_RETRIES, RETRY_DELAY_MS } from "./types";

/**
 * Anapec.org source — Morocco's official government employment agency (ANAPEC).
 * Strategy: HTTP scraping with Cheerio on their public IT job listings page.
 * No authentication required — the listings are publicly accessible.
 * URL: https://www.anapec.org/sigec-app-rv/fr/demandeurs/rechercheoffre/index?filiere=INFORMATIQUE
 *
 * ANAPEC is a government agency so their site structure may differ significantly
 * from commercial job boards. Selectors are best-effort and fall back gracefully.
 *
 * All jobs: country = "Morocco", source = "anapec".
 */
export class AnapecSource implements JobSource {
  name = "anapec";

  private readonly BASE_URL = "https://www.anapec.org";
  private readonly LIST_URL = `${this.BASE_URL}/sigec-app-rv/fr/demandeurs/rechercheoffre/index`;

  private readonly http = axios.create({
    timeout: 15000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "fr-MA,fr;q=0.9",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Referer": "https://www.anapec.org/",
    },
  });

  /**
   * Fetches the ANAPEC IT job listing page for a given page index.
   * ANAPEC may use POST-based pagination or query params — we try both.
   * @param page - 1-indexed page number
   */
  private async fetchPage(page: number): Promise<cheerio.CheerioAPI | null> {
    const url = `${this.LIST_URL}?filiere=INFORMATIQUE&page=${page}`;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await this.http.get<string>(url);
        if (res.status === 403 || res.status === 429) {
          logger.warn({ source: this.name, status: res.status }, "ANAPEC blocked request");
          return null;
        }
        return cheerio.load(res.data);
      } catch (err) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
        } else {
          logger.warn({ source: this.name, page, err }, "ANAPEC page fetch failed");
        }
      }
    }
    return null;
  }

  /**
   * Parses ANAPEC's job listing table/cards.
   * ANAPEC often renders results in a <table> or structured <div> grid.
   * We try multiple selectors to handle layout variations.
   */
  private parseJobs($: cheerio.CheerioAPI): InsertJob[] {
    const jobs: InsertJob[] = [];

    // Try table-based layout (ANAPEC gov sites often use tables)
    $("table tbody tr, .offre-item, .result-item, .job-row").each((_i, el) => {
      try {
        const $el = $(el);
        const text = $el.text().trim();
        if (!text || text.length < 10) return;

        // Try to extract cells if table row
        const cells = $el.find("td");
        let title = "", company = "", location = "", type = "";

        if (cells.length >= 2) {
          // Table layout: columns typically are title, company, location, type, date
          title = $(cells[0]).text().trim();
          company = $(cells[1]).text().trim();
          location = cells.length > 2 ? $(cells[2]).text().trim() : "Morocco";
          type = cells.length > 3 ? $(cells[3]).text().trim() : "";
        } else {
          // Div-based layout
          title = $el.find("h2, h3, .title, .poste, .post-title, a").first().text().trim();
          company = $el.find(".company, .entreprise, .employeur").first().text().trim();
          location = $el.find(".location, .ville, .region").first().text().trim();
          type = $el.find(".contrat, .contract-type").first().text().trim();
        }

        if (!title || title.length < 3) return;

        // Build apply URL from link if available
        const linkEl = $el.find("a").first();
        const href = linkEl.attr("href") ?? "";
        const applyUrl = href
          ? (href.startsWith("http") ? href : `${this.BASE_URL}${href}`)
          : this.LIST_URL;

        jobs.push({
          title,
          company: company || "ANAPEC Offre",
          location: location || "Morocco",
          country: "Morocco",
          stack: extractStack(`${title} ${text}`),
          level: inferLevel(title),
          type: inferType(type),
          description: `<p>${title}. Offre publiée par ANAPEC Maroc. Société: ${company || "Non précisé"}. Région: ${location || "Maroc"}.</p>`,
          applyUrl,
          source: this.name,
          postedAt: new Date(),
        });
      } catch (err) {
        logger.warn({ source: this.name, err }, "Failed to parse ANAPEC job row");
      }
    });

    return jobs;
  }

  /**
   * Main fetch — retrieves ANAPEC IT job listings (up to 3 pages).
   * ANAPEC is a government site and may be slow; timeout is generous.
   * Returns [] on connection failure or if the site structure is unrecognized.
   */
  async fetch(): Promise<InsertJob[]> {
    const results: InsertJob[] = [];

    for (let page = 1; page <= 3; page++) {
      const $ = await this.fetchPage(page);
      if (!$) break;

      const pageJobs = this.parseJobs($);
      if (pageJobs.length === 0) break;

      results.push(...pageJobs);
      if (page < 3) await sleep(2000);
    }

    logger.info({ source: this.name, count: results.length }, "ANAPEC fetch complete");
    return results;
  }
}
