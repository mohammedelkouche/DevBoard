import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, inferType, extractStack, sleep, MAX_RETRIES, RETRY_DELAY_MS } from "./types";

/**
 * Emploi.ma source — Morocco's second-largest job board.
 * Strategy: HTTP scraping with Cheerio (server-rendered HTML).
 * Targets IT sector jobs at the informatique category URL.
 * URL pattern: https://www.emploi.ma/recherche-jobs-maroc/informatique-r16.html?page={page}
 *
 * All jobs are assigned country = "Morocco", source = "emploima".
 */
export class EmploiMaSource implements JobSource {
  name = "emploima";

  private readonly BASE_URL = "https://www.emploi.ma";
  private readonly LIST_PATH = "/recherche-jobs-maroc/informatique-r16.html";
  private readonly MAX_PAGES = 5;

  private readonly http = axios.create({
    timeout: 12000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "fr-MA,fr;q=0.9",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  /**
   * Fetches a single listing page from Emploi.ma with retry on transient failure.
   * @param page - 1-indexed page number
   */
  private async fetchPage(page: number): Promise<cheerio.CheerioAPI | null> {
    const url = `${this.BASE_URL}${this.LIST_PATH}?page=${page}`;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await this.http.get<string>(url);
        if (res.status === 403 || res.status === 429) {
          logger.warn({ source: this.name, status: res.status }, "Emploi.ma blocked request");
          return null;
        }
        return cheerio.load(res.data);
      } catch (err) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
        } else {
          logger.warn({ source: this.name, page, err }, "Emploi.ma page fetch failed");
        }
      }
    }
    return null;
  }

  /**
   * Parses job listing cards from a loaded Cheerio page.
   * Handles the Emploi.ma card structure which uses .job-card or .offre-item wrappers.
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

    // Emploi.ma typically uses .job-item or .offre-emploi containers
    $(".job-item, .offre-emploi, .job-card, article[class*='job'], .item-job").each((_i, el) => {
      try {
        const $el = $(el);

        // Job title link — try multiple fallback selectors
        const titleEl = $el.find("h2 a, h3 a, .job-title a, .title-job a, a.title").first();
        const title = titleEl.text().trim();
        if (!title) return;

        const href = titleEl.attr("href") ?? "";
        const applyUrl = href.startsWith("http") ? href : `${this.BASE_URL}${href}`;

        // Company name
        const company =
          $el.find(".company, .entreprise, .company-name, [class*='company'], [class*='entreprise']").first().text().trim() ||
          "Unknown Company";

        // Location — city within Morocco
        const location =
          $el.find(".location, .ville, .city, [class*='location'], [class*='ville']").first().text().trim() ||
          "Morocco";

        // Contract type text
        const type =
          $el.find(".contract, .type-contrat, .contract-type, [class*='contract']").first().text().trim() ||
          "";

        // Date posted
        const dateText =
          $el.find(".date, .posted-date, time, [class*='date']").first().text().trim();
        const postedAt = this.parseDate(dateText);

        const descHint = $el.text().trim().slice(0, 400);

        jobs.push({ title, company, location, type, postedAt, applyUrl, descHint });
      } catch (err) {
        logger.warn({ source: this.name, err }, "Failed to parse Emploi.ma card");
      }
    });

    return jobs;
  }

  /**
   * Parses French date formats common on Moroccan job boards.
   * Supports DD/MM/YYYY, "il y a N jours", "aujourd'hui", "hier".
   */
  private parseDate(raw: string): Date {
    const now = new Date();
    const lower = raw.toLowerCase();

    if (lower.includes("aujourd") || lower.includes("today")) return now;
    if (lower.includes("hier") || lower.includes("yesterday")) {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      return d;
    }

    const daysAgo = raw.match(/(\d+)\s*(jour|day)/i);
    if (daysAgo) {
      const d = new Date(now);
      d.setDate(d.getDate() - parseInt(daysAgo[1], 10));
      return d;
    }

    const ddmmyyyy = raw.match(/(\d{2})[\/\-](\d{2})[\/\-](\d{4})/);
    if (ddmmyyyy) {
      return new Date(`${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`);
    }

    return now;
  }

  /**
   * Main fetch — scrapes up to 5 pages of Emploi.ma IT job listings.
   * Stops early if a page returns no job cards (end of results).
   */
  async fetch(): Promise<InsertJob[]> {
    const results: InsertJob[] = [];

    for (let page = 1; page <= this.MAX_PAGES; page++) {
      const $ = await this.fetchPage(page);
      if (!$) break;

      const cards = this.parseJobCards($);
      if (cards.length === 0) break;

      for (const card of cards) {
        results.push({
          title: card.title,
          company: card.company,
          location: card.location,
          country: "Morocco",
          stack: extractStack(`${card.title} ${card.descHint}`),
          level: inferLevel(card.title),
          type: inferType(card.type),
          description: `<p>${card.title} — ${card.company}. ${card.location}.</p>`,
          applyUrl: card.applyUrl,
          source: this.name,
          postedAt: card.postedAt,
        });
      }

      if (page < this.MAX_PAGES) await sleep(1500);
    }

    logger.info({ source: this.name, count: results.length }, "Emploi.ma fetch complete");
    return results;
  }
}
