import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, inferType, extractStack, sleep } from "./types";
import { isITJob } from "./it-filter.util";

/**
 * Rekrute.com source — Morocco's #1 job board.
 * Strategy: Plain HTTP GET + Cheerio (no Puppeteer, no browser).
 *
 * Rekrute renders job listings server-side in the initial HTML response,
 * so axios + cheerio works fine from any IP including Replit's datacenter.
 *
 * Confirmed HTML structure (inspected via plain curl):
 *   Each card   : li.post-id
 *   Title link  : a.titreJob  — text "Job Title | City (Maroc)"
 *   Company     : img.photo[alt]
 *   Posted date : em.date span:first-child  — format DD/MM/YYYY
 *   Description : .info span (first one)
 *   Info text   : full card text for contract type and IT filter
 *
 * URL: https://www.rekrute.com/offres.html?s=3&p={page}&o=1&c=19
 *   s=3  → IT & Télécommunications sector
 *   c=19 → Informatique / Réseaux / Télécoms sub-category
 *
 * Applies isITJob() filter after scraping. Returns [] on any network error.
 */
export class RekruteSource implements JobSource {
  name = "rekrute";

  private readonly BASE_URL = "https://www.rekrute.com";
  private readonly MAX_PAGES = 3;

  private readonly http = axios.create({
    timeout: 15000,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept":
        "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
      "Accept-Language": "fr-MA,fr;q=0.9,ar;q=0.8,en;q=0.7",
      "Cache-Control": "no-cache",
    },
  });

  /**
   * Fetches up to MAX_PAGES of Rekrute IT job listings via plain HTTP.
   * Parses HTML with Cheerio using confirmed selectors.
   * Applies IT keyword filter before returning.
   */
  async fetch(): Promise<InsertJob[]> {
    const allScraped: InsertJob[] = [];

    for (let pageNum = 1; pageNum <= this.MAX_PAGES; pageNum++) {
      const url = `${this.BASE_URL}/offres.html?s=3&p=${pageNum}&o=1&c=19`;

      try {
        const res = await this.http.get<string>(url);

        if (res.status !== 200) {
          logger.warn({ source: this.name, pageNum, status: res.status }, "Rekrute: non-200 response");
          break;
        }

        const $ = cheerio.load(res.data);
        const pageJobs: InsertJob[] = [];

        $("li.post-id").each((_i, el) => {
          try {
            const $el = $(el);

            // Title + URL: a.titreJob text is "Job Title | City (Maroc)"
            const titleEl = $el.find("a.titreJob").first();
            const rawTitle = titleEl.text().trim();
            if (!rawTitle) return;

            const pipeIdx = rawTitle.lastIndexOf(" | ");
            const title = pipeIdx > 0 ? rawTitle.slice(0, pipeIdx).trim() : rawTitle;
            const locationRaw = pipeIdx > 0 ? rawTitle.slice(pipeIdx + 3).trim() : "Morocco";
            const location = locationRaw.replace(/\s*\((?:Maroc|Morocco)\)\s*$/i, "").trim() || "Morocco";

            const href = titleEl.attr("href") ?? "";
            const applyUrl = href.startsWith("http")
              ? href
              : href
              ? `${this.BASE_URL}${href}`
              : this.BASE_URL;

            // Company: img.photo[alt]
            const company = $el.find("img.photo").first().attr("alt")?.trim() || "Unknown Company";

            // Posted date: em.date span:first-child
            const postedText = $el.find("em.date span").first().text().trim();

            // Description snippet: first .info span
            const snippet = $el.find(".info span").first().text().trim();

            // Contract type: regex over full card text
            const fullText = $el.text();
            const contractMatch = fullText.match(
              /Type de contrat[^:]*:\s*(CDI|CDD|Freelance|Stage|Alternance|Intérim)/i
            );
            const contractType = contractMatch?.[1] ?? "";

            pageJobs.push({
              title,
              company,
              location,
              country: "Morocco",
              stack: extractStack(`${title} ${fullText}`),
              level: inferLevel(title),
              type: inferType(contractType),
              description: snippet
                ? `<p>${snippet}</p>`
                : `<p><strong>${title}</strong> — ${company}.</p>`,
              applyUrl,
              source: this.name,
              postedAt: this.parseDate(postedText),
            });
          } catch (err) {
            logger.warn({ source: this.name, err }, "Rekrute: failed to parse card");
          }
        });

        // Apply IT filter AFTER scraping, BEFORE accumulating — with log line
        const itJobs = pageJobs.filter((j) => isITJob(j.title, j.description ?? ""));
        logger.info(
          { source: this.name, pageNum },
          `[rekrute] ${pageJobs.length} total scraped → ${itJobs.length} IT jobs after filter`
        );

        allScraped.push(...itJobs);

        if (itJobs.length === 0 && pageNum === 1) break;
        if (pageNum < this.MAX_PAGES) await sleep(2000 + Math.random() * 1500);
      } catch (err) {
        logger.warn({ source: this.name, pageNum, err }, "Rekrute: HTTP request failed — returning partial results");
        break;
      }
    }

    logger.info({ source: this.name, total: allScraped.length }, "Rekrute fetch complete");
    return allScraped;
  }

  /** Parses DD/MM/YYYY or relative French date strings into a Date. */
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
      d.setDate(d.getDate() - parseInt(daysAgo[1]!));
      return d;
    }
    const ddmmyyyy = raw.match(/(\d{2})[/\-](\d{2})[/\-](\d{4})/);
    if (ddmmyyyy) return new Date(`${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`);
    return now;
  }
}
