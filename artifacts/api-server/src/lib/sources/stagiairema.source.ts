import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, extractStack } from "./types";
import { getPage, randomDelay } from "./browser.util";
import { isITJob, isBlocked } from "./it-filter.util";
import type { Browser } from "puppeteer";

/**
 * Stagiaire.ma source — Morocco's leading internship/stage portal (IT domain).
 * Strategy: Puppeteer (headless Chromium) with networkidle2 wait.
 *
 * URL pattern: https://www.stagiaire.ma/offres-de-stage/?domaine=informatique&page={n}
 *
 * All listings: type = 'Internship', country = 'Morocco', source = 'stagiairema'.
 * Applies isITJob() filter after scraping to ensure only tech internships are kept.
 */
export class StagiaireSource implements JobSource {
  name = "stagiairema";

  private readonly BASE_URL = "https://www.stagiaire.ma";
  private readonly MAX_PAGES = 4;

  /**
   * Scrapes up to MAX_PAGES of Stagiaire.ma IT internship listings.
   * Applies IT keyword filter before returning.
   * Closes the browser in the finally block even if an error is thrown.
   */
  async fetch(): Promise<InsertJob[]> {
    let browser: Browser | undefined;
    const allScraped: InsertJob[] = [];

    try {
      const { page, browser: b } = await getPage();
      browser = b;

      for (let pageNum = 1; pageNum <= this.MAX_PAGES; pageNum++) {
        const url = `${this.BASE_URL}/offres-de-stage/?domaine=informatique&page=${pageNum}`;

        try {
          await page.goto(url, { waitUntil: "networkidle2", timeout: 25000 });
        } catch {
          logger.warn({ source: this.name, pageNum }, "Stagiaire.ma: navigation timeout");
          break;
        }

        const pageTitle = await page.title();
        if (isBlocked(pageTitle)) {
          logger.warn({ source: this.name, pageTitle }, "Stagiaire.ma: blocked — aborting");
          break;
        }

        try {
          await page.waitForSelector(
            "article, .offer-item, .stage-item, .offre, [class*='stage'], [class*='offer'], .card",
            { timeout: 15000 }
          );
        } catch {
          logger.info({ source: this.name, pageNum }, "Stagiaire.ma: no cards found — end of results");
          break;
        }

        const baseUrl = this.BASE_URL;
        const pageJobs = await page.evaluate((base: string) => {
          const cards = Array.from(
            document.querySelectorAll(
              "article, .offer-item, .stage-item, .offre, [class*='stage-card'], [class*='offer-card'], .card"
            )
          );

          return cards.map((card) => {
            const titleEl = card.querySelector(
              "h2 a, h3 a, .title a, a[href*='/stage'], a[href*='/offre'], [class*='title'] a"
            ) as HTMLAnchorElement | null;
            const title = titleEl?.textContent?.trim() ?? null;
            if (!title || title.length < 5) return null;

            const href = titleEl?.getAttribute("href") ?? "";
            const applyUrl = href.startsWith("http") ? href : href ? `${base}${href}` : base;

            const company =
              card.querySelector(".company, .entreprise, [class*='company'], [class*='entreprise']")?.textContent?.trim() ||
              "Unknown Company";

            const location =
              card.querySelector(".location, .ville, [class*='location'], [class*='ville'], .city")?.textContent?.trim() ||
              "Morocco";

            const dateText =
              card.querySelector("time, .date, [class*='date'], [datetime]")?.textContent?.trim() || "";

            const fullText = card.textContent ?? "";
            return { title, company, location, dateText, applyUrl, fullText };
          }).filter(Boolean);
        }, baseUrl);

        const itJobs = pageJobs.filter((j) => isITJob(j!.title, j!.fullText));
        logger.info(
          { source: this.name, pageNum },
          `[stagiairema] ${pageJobs.length} scraped → ${itJobs.length} IT jobs after filter`
        );

        if (itJobs.length === 0 && pageNum === 1) break;

        for (const job of itJobs) {
          if (!job) continue;
          allScraped.push({
            title: job.title,
            company: job.company,
            location: job.location,
            country: "Morocco",
            stack: extractStack(`${job.title} ${job.fullText}`),
            level: inferLevel(job.title),
            type: "Internship",
            description: `<p><strong>Stage IT :</strong> ${job.title} chez ${job.company}. ${job.location}. Retrouvez les détails sur Stagiaire.ma.</p>`,
            applyUrl: job.applyUrl,
            source: this.name,
            postedAt: this.parseDate(job.dateText),
          });
        }

        if (pageNum < this.MAX_PAGES) await randomDelay(1500, 3000);
      }

      logger.info({ source: this.name, total: allScraped.length }, "Stagiaire.ma fetch complete");
    } catch (err) {
      logger.warn({ source: this.name, err }, "Stagiaire.ma scraping failed — returning partial results");
    } finally {
      await browser?.close();
    }

    return allScraped;
  }

  private parseDate(raw: string): Date {
    const now = new Date();
    if (!raw) return now;
    const lower = raw.toLowerCase();
    if (lower.includes("aujourd") || lower.includes("today")) return now;
    if (lower.includes("hier") || lower.includes("yesterday")) {
      const d = new Date(now); d.setDate(d.getDate() - 1); return d;
    }
    const daysAgo = raw.match(/(\d+)\s*(jour|day)/i);
    if (daysAgo) { const d = new Date(now); d.setDate(d.getDate() - parseInt(daysAgo[1]!)); return d; }
    const ddmmyyyy = raw.match(/(\d{2})[/\-](\d{2})[/\-](\d{4})/);
    if (ddmmyyyy) return new Date(`${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`);
    return now;
  }
}
