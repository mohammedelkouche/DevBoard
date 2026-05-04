import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, inferType, extractStack } from "./types";
import { getPage, randomDelay } from "./browser.util";
import type { Browser } from "puppeteer";

/**
 * Rekrute.com source — Morocco's #1 job board for IT/tech roles.
 * Strategy: Puppeteer (headless Chromium).
 *
 * Confirmed live HTML structure (inspected 2026-05-03):
 *   List container : ul#post-data  (also has class "job-list job-list2")
 *   Each card      : li.post-id
 *   Title link     : a.titreJob  — text is "Job Title | City (Country)"
 *   Company        : img.photo[alt]  inside .col-sm-2
 *   Posted date    : em.date span:first-child  — format DD/MM/YYYY
 *   Detail list    : second .info div > ul > li  (sector, function, contract…)
 *
 * URL pattern: https://www.rekrute.com/offres.html?s=3&p={page}&o=1
 *   s=3 → IT & Télécommunications (50 results/page)
 */
export class RekruteSource implements JobSource {
  name = "rekrute";

  private readonly BASE_URL = "https://www.rekrute.com";
  private readonly MAX_PAGES = 3;
  private readonly IT_KEYWORDS = [
    "developer",
    "développeur",
    "developpeur",
    "engineer",
    "ingénieur",
    "ingenieur",
    "software",
    "web",
    "frontend",
    "front-end",
    "backend",
    "back-end",
    "full stack",
    "full-stack",
    "mobile",
    "android",
    "ios",
    "flutter",
    "react",
    "vue",
    "angular",
    "node",
    "php",
    "laravel",
    "symfony",
    "java",
    "python",
    "django",
    "spring",
    "devops",
    "cloud",
    "aws",
    "azure",
    "gcp",
    "data",
    "data scientist",
    "data engineer",
    "machine learning",
    "ml",
    "ai",
    "cyber",
    "cybersécurité",
    "cybersecurite",
    "security",
    "sécurité",
    "sre",
    "qa",
    "quality assurance",
    "test",
    "testing",
    "tech",
    "informatique",
    "it ",
    "it/",
    "système",
    "systeme",
    "network",
    "réseau",
    "reseau",
    "database",
    "base de données",
    "sql",
    "nosql",
    "scrum",
    "agile",
    "product owner",
    "product manager",
    "ux",
    "ui",
    "designer",
  ];

  /**
   * Returns true if the job title or description contains at least one IT-related keyword.
   *
   * @param title - The job title to check
   * @param description - The job description (optional fallback)
   */
  private isITJob(title: string, description: string = ""): boolean {
    const text = `${title} ${description}`.toLowerCase();
    return this.IT_KEYWORDS.some((keyword) => text.includes(keyword.toLowerCase()));
  }

  async fetch(): Promise<InsertJob[]> {
    let browser: Browser | undefined;
    const results: InsertJob[] = [];

    try {
      const { page, browser: b } = await getPage();
      browser = b;

      for (let pageNum = 1; pageNum <= this.MAX_PAGES; pageNum++) {
        const url = `${this.BASE_URL}/offres.html?s=3&p=${pageNum}&o=1`;

        try {
          await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
        } catch {
          logger.warn({ source: this.name, pageNum }, "Rekrute: navigation timeout");
          break;
        }

        // Wait for the confirmed server-rendered job list element
        try {
          await page.waitForSelector("li.post-id", { timeout: 12000 });
        } catch {
          logger.info({ source: this.name, pageNum }, "Rekrute: no li.post-id found — end of results");
          break;
        }

        const baseUrl = this.BASE_URL;
        const pageJobs = await page.evaluate((base: string) => {
          return Array.from(document.querySelectorAll("li.post-id"))
            .map((card) => {
              // Title & URL — a.titreJob is the confirmed selector
              const titleEl = card.querySelector("a.titreJob") as HTMLAnchorElement | null;
              const rawTitle = titleEl?.textContent?.trim() ?? "";
              if (!rawTitle) return null;

              // Title format: "Job Title | City (Country)"
              const pipeIdx = rawTitle.lastIndexOf(" | ");
              const title = pipeIdx > 0 ? rawTitle.slice(0, pipeIdx).trim() : rawTitle;
              const locationRaw = pipeIdx > 0 ? rawTitle.slice(pipeIdx + 3).trim() : "Morocco";
              // Strip trailing "(Maroc)" or "(Morocco)" from location
              const location = locationRaw.replace(/\s*\((?:Maroc|Morocco)\)\s*$/i, "").trim() || "Morocco";

              const href = titleEl?.getAttribute("href") ?? "";
              const applyUrl = href.startsWith("http") ? href : href ? `${base}${href}` : base;

              // Company name — img.photo alt attribute in the left col
              const company =
                (card.querySelector("img.photo") as HTMLImageElement | null)?.alt?.trim() ||
                "Unknown Company";

              // Posted date — em.date span:first-child
              const dateSpan = card.querySelector("em.date span") as HTMLElement | null;
              const postedText = dateSpan?.textContent?.trim() ?? "";

              // Description — first .info div's span text
              const descSpan = card.querySelector(".info span") as HTMLElement | null;
              const snippet = descSpan?.textContent?.trim() ?? "";

              // Contract type — look for CDI/CDD/Freelance/Stage in the info ul
              const infoText = card.textContent ?? "";
              const contractMatch = infoText.match(/Type de contrat[^:]*:\s*(CDI|CDD|Freelance|Stage|Alternance|Intérim)/i);
              const contractType = contractMatch?.[1] ?? "";

              return { title, company, location, applyUrl, postedText, snippet, contractType, fullText: infoText };
            })
            .filter(Boolean);
        }, baseUrl);

        const itJobs = pageJobs.filter((job) => this.isITJob(job.title, job.fullText));
        logger.info(
          { source: this.name, total: pageJobs.length, kept: itJobs.length },
          `[rekrute] ${pageJobs.length} total scraped → ${itJobs.length} IT jobs after filter`
        );

        if (itJobs.length === 0) break;

        for (const job of itJobs) {
          if (!job) continue;
          results.push({
            title: job.title,
            company: job.company,
            location: job.location,
            country: "Morocco",
            stack: extractStack(`${job.title} ${job.fullText}`),
            level: inferLevel(job.title),
            type: inferType(job.contractType),
            description: job.snippet
              ? `<p>${job.snippet}</p>`
              : `<p><strong>${job.title}</strong> — ${job.company}.</p>`,
            applyUrl: job.applyUrl,
            source: this.name,
            postedAt: this.parseDate(job.postedText),
          });
        }

        logger.info({ source: this.name, pageNum, count: itJobs.length }, "Rekrute page scraped");

        if (pageNum < this.MAX_PAGES) await randomDelay(2000, 3500);
      }

      logger.info({ source: this.name, total: results.length }, "Rekrute fetch complete");
    } catch (err) {
      logger.warn({ source: this.name, err }, "Rekrute scraping failed — returning partial results");
    } finally {
      await browser?.close();
    }

    return results;
  }

  /** Parses DD/MM/YYYY or relative French strings into Date. */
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
