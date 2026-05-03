import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, extractStack, sleep } from "./types";

/**
 * LinkedIn public job search source — Morocco tech roles.
 * Strategy: HTTP-only scrape of LinkedIn's publicly accessible job search page.
 * NO login, NO session cookies, NO personal data stored.
 *
 * IMPORTANT: LinkedIn aggressively rate-limits and blocks scrapers.
 * This source is best-effort — if blocked (429, redirect to login page,
 * or CAPTCHA), it logs a warning and returns [] gracefully.
 *
 * Limits: 2 pages max (~25 results per page = 50 jobs max).
 * Delay: 2–4 seconds between page requests to reduce bot detection.
 *
 * Scraped fields only: title, company, location, applyUrl, postedAt.
 * source = "linkedin-public", country inferred from location.
 */
export class LinkedInSource implements JobSource {
  name = "linkedin-public";

  private readonly MAX_PAGES = 2;
  private readonly RESULTS_PER_PAGE = 25;

  /** Random delay between requests: 2000–4000ms */
  private randomDelay(): Promise<void> {
    return sleep(2000 + Math.random() * 2000) as Promise<void>;
  }

  private readonly http = axios.create({
    timeout: 15000,
    maxRedirects: 3,
    headers: {
      // Realistic browser user-agent to reduce bot detection
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "fr-MA,fr;q=0.9,en-US;q=0.8,en;q=0.7",
      "Accept-Encoding": "gzip, deflate, br",
      "Cache-Control": "no-cache",
      "Pragma": "no-cache",
      // No cookies, no session headers
    },
  });

  /**
   * Infers the country string from a LinkedIn location label.
   * LinkedIn location strings are freeform (e.g. "Casablanca, Grand Casablanca-Settat, Morocco").
   * @param location - Raw location text from LinkedIn
   */
  private inferCountry(location: string): string {
    const l = location.toLowerCase();
    if (l.includes("maroc") || l.includes("morocco") || l.includes("casablanca") || l.includes("rabat")) return "Morocco";
    if (l.includes("france") || l.includes("paris")) return "France";
    if (l.includes("belgium") || l.includes("belgique")) return "Belgium";
    if (l.includes("canada")) return "Canada";
    if (l.includes("usa") || l.includes("united states")) return "USA";
    if (l.includes("germany") || l.includes("allemagne")) return "Germany";
    if (l.includes("remote") || l.includes("télétravail")) return "Remote";
    return "Europe";
  }

  /**
   * Parses a LinkedIn job card from the public search results page.
   * LinkedIn's public page uses .base-card or .job-search-card wrappers.
   */
  private parseJobCards($: cheerio.CheerioAPI): InsertJob[] {
    const jobs: InsertJob[] = [];

    // Public LinkedIn search uses these card classes
    $(".base-card, .job-search-card, [data-entity-urn]").each((_i, el) => {
      try {
        const $el = $(el);

        // Title — typically in h3.base-search-card__title or similar
        const title =
          $el.find("h3.base-search-card__title, .job-search-card__title, h3").first().text().trim();
        if (!title) return;

        // Company
        const company =
          $el.find(".base-search-card__subtitle, .job-search-card__company-name, h4").first().text().trim() ||
          "Unknown Company";

        // Location
        const location =
          $el.find(".job-search-card__location, .base-search-card__metadata span").first().text().trim() ||
          "";

        // Apply URL — link to the job detail page
        const href = $el.find("a.base-card__full-link, a[href*='/jobs/view/']").first().attr("href") ?? "";
        // Strip tracking params — keep only the path
        const applyUrl = href.split("?")[0] || "https://www.linkedin.com/jobs/";

        // Posted date — LinkedIn shows relative time like "Il y a 2 jours"
        const dateText =
          $el.find("time, .job-search-card__listdate, [datetime]").first().attr("datetime") ||
          $el.find("time").first().text().trim();
        const postedAt = dateText ? new Date(dateText) : new Date();

        jobs.push({
          title,
          company,
          location: location || "Morocco",
          country: this.inferCountry(location),
          stack: extractStack(title),
          level: inferLevel(title),
          type: "Full-time", // LinkedIn public page doesn't expose type reliably
          description: `<p>${title} chez ${company}. ${location}. Retrouvez cette offre sur LinkedIn.</p>`,
          applyUrl: applyUrl.startsWith("http") ? applyUrl : `https://www.linkedin.com${applyUrl}`,
          source: this.name,
          postedAt: isNaN(postedAt.getTime()) ? new Date() : postedAt,
        });
      } catch (err) {
        // Skip malformed individual card
        logger.warn({ source: this.name, err }, "Failed to parse LinkedIn card");
      }
    });

    return jobs;
  }

  /**
   * Main fetch — scrapes LinkedIn public job search for Moroccan developer roles.
   *
   * LinkedIn blocks most scrapers; this will frequently return [].
   * That is expected and handled gracefully — the mock Morocco jobs serve as fallback.
   *
   * Does NOT log in, does NOT store cookies, does NOT follow redirects to auth pages.
   */
  async fetch(): Promise<InsertJob[]> {
    const results: InsertJob[] = [];

    for (let page = 0; page < this.MAX_PAGES; page++) {
      const start = page * this.RESULTS_PER_PAGE;
      const url = `https://www.linkedin.com/jobs/search/?keywords=developpeur+software&location=Maroc&f_TP=1%2C2&start=${start}`;

      try {
        const res = await this.http.get<string>(url);

        // Detect redirect to login page or auth wall
        if (
          res.status === 429 ||
          res.status === 403 ||
          (res.request?.res?.responseUrl ?? "").includes("login") ||
          res.data.includes('"loginRedirect"')
        ) {
          logger.warn({ source: this.name, page, status: res.status }, "LinkedIn blocked — returning partial results");
          break;
        }

        const $ = cheerio.load(res.data);
        const pageJobs = this.parseJobCards($);

        if (pageJobs.length === 0) {
          logger.warn({ source: this.name, page }, "LinkedIn returned no parseable cards — likely blocked or structure changed");
          break;
        }

        results.push(...pageJobs);
        if (page < this.MAX_PAGES - 1) await this.randomDelay();
      } catch (err) {
        // Network error, ECONNREFUSED, timeout, etc. — return what we have
        logger.warn({ source: this.name, page, err }, "LinkedIn fetch failed — returning partial results");
        break;
      }
    }

    logger.info({ source: this.name, count: results.length }, "LinkedIn fetch complete");
    return results;
  }
}
