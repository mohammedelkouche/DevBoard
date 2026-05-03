import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, extractStack, sleep, MAX_RETRIES, RETRY_DELAY_MS } from "./types";

/**
 * Freelance.ma source — Morocco's dedicated freelance project marketplace.
 * Strategy: HTTP scraping with Cheerio (server-rendered HTML, no JS required).
 * Targets the web development category which contains most tech missions.
 * URL: https://www.freelance.ma/projets/cat/developpement-web
 *
 * Since this is a freelance platform, all scraped listings use:
 *   type = "Freelance", country = "Morocco", source = "freelancema"
 *
 * Project listings are treated as job opportunities with normalized fields.
 */
export class FreelanceMaSource implements JobSource {
  name = "freelancema";

  private readonly BASE_URL = "https://www.freelance.ma";
  private readonly CATEGORIES = [
    "/projets/cat/developpement-web",
    "/projets/cat/developpement-mobile",
  ];
  private readonly MAX_PAGES = 3;

  private readonly http = axios.create({
    timeout: 12000,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept-Language": "fr-MA,fr;q=0.9",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
  });

  /**
   * Fetches a category page from Freelance.ma with retry logic.
   * @param path - Category path (e.g. "/projets/cat/developpement-web")
   * @param page - Page number (Freelance.ma uses /page/N suffix)
   */
  private async fetchPage(path: string, page: number): Promise<cheerio.CheerioAPI | null> {
    // Freelance.ma pagination: /projets/cat/developpement-web/page/2
    const url = page === 1
      ? `${this.BASE_URL}${path}`
      : `${this.BASE_URL}${path}/page/${page}`;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await this.http.get<string>(url);
        if (res.status === 403 || res.status === 404 || res.status === 429) {
          logger.warn({ source: this.name, status: res.status, url }, "Freelance.ma returned non-200");
          return null;
        }
        return cheerio.load(res.data);
      } catch (err) {
        if (attempt < MAX_RETRIES) {
          await sleep(RETRY_DELAY_MS);
        } else {
          logger.warn({ source: this.name, url, err }, "Freelance.ma fetch failed");
        }
      }
    }
    return null;
  }

  /**
   * Parses project listing cards from a loaded Freelance.ma page.
   * Freelance.ma uses WordPress-style card layouts with .project-card
   * or article elements containing project details.
   */
  private parseProjects($: cheerio.CheerioAPI): Array<{
    title: string;
    budget: string;
    postedAt: Date;
    applyUrl: string;
    descHint: string;
  }> {
    const projects: ReturnType<typeof this.parseProjects> = [];

    // Common Freelance.ma selectors — try article cards first, then generic wrappers
    $("article, .project-item, .projet-item, .mission-item, .job-card, .item-projet").each((_i, el) => {
      try {
        const $el = $(el);

        // Project title / link
        const titleEl = $el.find("h2 a, h3 a, .project-title a, .title a, a.project-link").first();
        const title = titleEl.text().trim();
        if (!title || title.length < 5) return;

        const href = titleEl.attr("href") ?? "";
        const applyUrl = href.startsWith("http") ? href : `${this.BASE_URL}${href}`;

        // Budget — freelance.ma often shows a budget range
        const budget =
          $el.find(".budget, .price, .montant, [class*='budget']").first().text().trim() ||
          "";

        // Date
        const dateText =
          $el.find(".date, time, .posted, [class*='date']").first().text().trim();
        const postedAt = this.parseDate(dateText);

        const descHint = $el.text().trim().slice(0, 400);

        projects.push({ title, budget, postedAt, applyUrl, descHint });
      } catch (err) {
        logger.warn({ source: this.name, err }, "Failed to parse Freelance.ma project card");
      }
    });

    return projects;
  }

  /**
   * Parses French date strings into Date objects.
   */
  private parseDate(raw: string): Date {
    const now = new Date();
    if (!raw) return now;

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
   * Main fetch — scrapes web and mobile dev project listings from Freelance.ma.
   * Covers both /developpement-web and /developpement-mobile categories.
   * Each project is normalized as a Freelance-type job posting.
   */
  async fetch(): Promise<InsertJob[]> {
    const results: InsertJob[] = [];

    for (const category of this.CATEGORIES) {
      for (let page = 1; page <= this.MAX_PAGES; page++) {
        const $ = await this.fetchPage(category, page);
        if (!$) break;

        const projects = this.parseProjects($);
        if (projects.length === 0) break;

        for (const proj of projects) {
          // Infer company name from project title context ("Mission" or "Projet")
          const company = "Freelance.ma Client";

          results.push({
            title: proj.title,
            company,
            location: "Morocco",
            country: "Morocco",
            stack: extractStack(`${proj.title} ${proj.descHint}`),
            level: inferLevel(proj.title),
            type: "Freelance",
            description: `<p><strong>Mission freelance:</strong> ${proj.title}.</p><p>Budget: ${proj.budget || "À négocier"}. Retrouvez les détails complets sur Freelance.ma.</p>`,
            applyUrl: proj.applyUrl,
            source: this.name,
            postedAt: proj.postedAt,
          });
        }

        if (page < this.MAX_PAGES) await sleep(1200);
      }
    }

    logger.info({ source: this.name, count: results.length }, "Freelance.ma fetch complete");
    return results;
  }
}
