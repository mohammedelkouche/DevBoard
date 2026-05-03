import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, inferType, extractStack, sleep, MAX_RETRIES, RETRY_DELAY_MS } from "./types";

/**
 * Rekrute.com source — Morocco's leading job board (#1 ranked).
 * Strategy: HTTP scraping with Cheerio (server-rendered HTML, no JS required).
 * Fetches IT/tech jobs filtered by category s=3, pages 1 to 5.
 * URL pattern: https://www.rekrute.com/offres.html?s=3&p={page}&o=1
 *
 * All jobs are assigned country = "Morocco", source = "rekrute".
 */
export class RekruteSource implements JobSource {
  name = "rekrute";

  private readonly BASE_URL = "https://www.rekrute.com";
  private readonly MAX_PAGES = 5;

  /** Shared axios instance with browser-like headers to reduce bot detection */
  private readonly http = axios.create({
    timeout: 12000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "fr-MA,fr;q=0.9,en;q=0.8",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  /**
   * Fetches a single listing page from Rekrute with retry logic.
   * @param page - Page number (1-indexed)
   * @returns Cheerio root for the page, or null on failure
   */
  private async fetchPage(page: number): Promise<cheerio.CheerioAPI | null> {
    const url = `${this.BASE_URL}/offres.html?s=3&p=${page}&o=1`;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await this.http.get<string>(url);
        if (res.status === 403 || res.status === 429) {
          logger.warn({ source: this.name, status: res.status, page }, "Rekrute blocked request");
          return null;
        }
        return cheerio.load(res.data);
      } catch (err) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
        } else {
          logger.warn({ source: this.name, page, err }, "Rekrute page fetch failed after retries");
        }
      }
    }
    return null;
  }

  /**
   * Attempts to fetch additional detail from a job's detail page.
   * Used to enrich the description field.
   * Returns a plain-text description or empty string on failure.
   * @param detailUrl - Absolute URL of the job detail page
   */
  private async fetchDescription(detailUrl: string): Promise<string> {
    try {
      const res = await this.http.get<string>(detailUrl, { timeout: 8000 });
      const $ = cheerio.load(res.data);
      // Try common Rekrute detail selectors
      const desc =
        $(".job-detail").text().trim() ||
        $(".offer-description").text().trim() ||
        $(".description").text().trim() ||
        $("article").first().text().trim();
      return desc.slice(0, 2000); // Cap at 2000 chars
    } catch {
      return "";
    }
  }

  /**
   * Parses job cards from a loaded Cheerio page.
   * Extracts title, company, location, type, postedAt, and applyUrl.
   * @param $ - Cheerio root loaded from a listing page
   * @returns Array of partial job data extracted from cards
   */
  private parseJobCards($: cheerio.CheerioAPI): Array<{
    title: string;
    company: string;
    location: string;
    type: string;
    postedAt: Date;
    applyUrl: string;
    descHint: string;
  }> {
    const jobs: ReturnType<typeof this.parseJobCards> = [];

    // Rekrute uses .post-infos blocks for each job listing
    $(".post-infos, .offer-item, article.job-offer").each((_i, el) => {
      try {
        const $el = $(el);

        // Title and apply link — try multiple selector patterns
        const titleEl =
          $el.find("h2 a, h3 a, .post-title a, .job-title a").first();
        const title = titleEl.text().trim();
        if (!title) return; // Skip malformed cards

        const relativeUrl = titleEl.attr("href") ?? "";
        const applyUrl = relativeUrl.startsWith("http")
          ? relativeUrl
          : `${this.BASE_URL}${relativeUrl}`;

        // Company name
        const company =
          $el.find(".company-name, .recruiter-name, .company a").first().text().trim() ||
          "Unknown Company";

        // Location — often a city like "Casablanca" or "Rabat"
        const location =
          $el.find(".location, .city, .ville, [class*='location'], [class*='ville']").first().text().trim() ||
          "Morocco";

        // Contract type
        const type =
          $el.find(".contract-type, .type-contrat, [class*='contract']").first().text().trim() ||
          "";

        // Posted date — Rekrute often shows "Publié le DD/MM/YYYY"
        const dateText =
          $el.find(".date, .posted, [class*='date']").first().text().trim();
        const postedAt = this.parseDate(dateText);

        // Grab any text snippets for stack inference
        const descHint = $el.text().trim().slice(0, 500);

        jobs.push({ title, company, location, type, postedAt, applyUrl, descHint });
      } catch (err) {
        // Skip malformed individual card without crashing
        logger.warn({ source: this.name, err }, "Failed to parse Rekrute job card");
      }
    });

    return jobs;
  }

  /**
   * Parses a date string in common Rekrute formats (DD/MM/YYYY, text like "il y a 3 jours").
   * Returns now() as fallback for unparseable strings.
   */
  private parseDate(raw: string): Date {
    // Try DD/MM/YYYY format
    const ddmmyyyy = raw.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (ddmmyyyy) {
      return new Date(`${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`);
    }
    // "il y a N jours/heures/semaines"
    const daysAgo = raw.match(/(\d+)\s*(jour|day)/i);
    if (daysAgo) {
      const d = new Date();
      d.setDate(d.getDate() - parseInt(daysAgo[1], 10));
      return d;
    }
    const weeksAgo = raw.match(/(\d+)\s*(semaine|week)/i);
    if (weeksAgo) {
      const d = new Date();
      d.setDate(d.getDate() - parseInt(weeksAgo[1], 10) * 7);
      return d;
    }
    return new Date();
  }

  /**
   * Main fetch method — scrapes up to 5 pages of Rekrute IT job listings.
   * Runs pages sequentially to avoid rate limiting.
   * Returns [] if the site is unreachable or blocks the request.
   */
  async fetch(): Promise<InsertJob[]> {
    const results: InsertJob[] = [];

    for (let page = 1; page <= this.MAX_PAGES; page++) {
      const $ = await this.fetchPage(page);
      if (!$ ) break;

      const cards = this.parseJobCards($);
      if (cards.length === 0) break; // No more jobs — stop paginating

      for (const card of cards) {
        // Optionally enrich description from detail page (best-effort)
        const description = await this.fetchDescription(card.applyUrl);

        results.push({
          title: card.title,
          company: card.company,
          location: card.location || "Morocco",
          country: "Morocco",
          stack: extractStack(`${card.title} ${card.descHint} ${description}`),
          level: inferLevel(card.title),
          type: inferType(card.type),
          description: description || `<p>${card.title} at ${card.company}. Located in ${card.location}.</p>`,
          applyUrl: card.applyUrl,
          source: this.name,
          postedAt: card.postedAt,
        });
      }

      // Polite delay between pages to reduce load on server
      if (page < this.MAX_PAGES) await sleep(1500);
    }

    logger.info({ source: this.name, count: results.length }, "Rekrute fetch complete");
    return results;
  }
}
