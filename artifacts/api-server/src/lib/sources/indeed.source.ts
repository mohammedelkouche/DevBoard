import axios from "axios";
import * as cheerio from "cheerio";
import type { InsertJob } from "@workspace/db";
import { logger } from "../logger";
import type { JobSource } from "./types";
import { inferLevel, inferType, extractStack } from "./types";
import { isITJob } from "./it-filter.util";

/**
 * Indeed source — scrapes public RSS feeds (sorted by date, no auth required).
 *
 * RSS format per <item>:
 *   <title>Job Title - Company Name</title>
 *   <link>https://www.indeed.com/viewjob?jk=...</link>
 *   <pubDate>Mon, 09 Jun 2025 12:00:00 GMT</pubDate>
 *   <description>Short job snippet (may include location)</description>
 *
 * Feeds targeted:
 *   1. indeed.com  — software engineer / developer (worldwide, date-sorted)
 *   2. fr.indeed.com — développeur logiciel (France, date-sorted)
 *   3. ma.indeed.com — développeur informatique (Morocco, date-sorted)
 *
 * Jobs are filtered through isITJob before returning.
 */
export class IndeedSource implements JobSource {
  name = "indeed";

  private readonly FEEDS = [
    {
      url: "https://www.indeed.com/rss?q=software+engineer+developer&sort=date&limit=50",
      defaultCountry: "Remote",
    },
    {
      url: "https://fr.indeed.com/rss?q=d%C3%A9veloppeur+logiciel&sort=date&limit=50",
      defaultCountry: "France",
    },
    {
      url: "https://ma.indeed.com/rss?q=d%C3%A9veloppeur+informatique&sort=date&limit=50",
      defaultCountry: "Morocco",
    },
  ];

  private readonly http = axios.create({
    timeout: 15000,
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
      "Accept": "application/rss+xml, application/xml, text/xml, */*",
      "Accept-Encoding": "gzip, deflate, br",
    },
  });

  private inferCountry(text: string, defaultCountry: string): string {
    const t = text.toLowerCase();
    if (t.includes("maroc") || t.includes("morocco") || t.includes("casablanca") || t.includes("rabat")) return "Morocco";
    if (t.includes("france") || t.includes("paris") || t.includes("lyon") || t.includes("marseille")) return "France";
    if (t.includes("belgium") || t.includes("belgique") || t.includes("bruxelles")) return "Belgium";
    if (t.includes("canada") || t.includes("toronto") || t.includes("montreal")) return "Canada";
    if (t.includes("germany") || t.includes("allemagne") || t.includes("berlin")) return "Germany";
    if (t.includes("remote") || t.includes("télétravail") || t.includes("anywhere")) return "Remote";
    if (t.includes("usa") || t.includes("united states") || t.includes("new york") || t.includes("san francisco")) return "USA";
    return defaultCountry;
  }

  private parseFeed(xml: string, defaultCountry: string): InsertJob[] {
    const jobs: InsertJob[] = [];

    try {
      const $ = cheerio.load(xml, { xmlMode: true });

      $("item").each((_i, el) => {
        try {
          const $el = $(el);

          const rawTitle = $el.find("title").first().text().trim();
          // Indeed title format: "Job Title - Company Name"
          const dashIdx = rawTitle.lastIndexOf(" - ");
          const title = dashIdx > 0 ? rawTitle.slice(0, dashIdx).trim() : rawTitle;
          const company = dashIdx > 0 ? rawTitle.slice(dashIdx + 3).trim() : "Unknown";

          if (!title || title.length < 3) return;

          const link = $el.find("link").first().text().trim()
            || $el.find("guid").first().text().trim();
          const applyUrl = link || "https://www.indeed.com/jobs";

          const description = $el.find("description").first().text().trim().replace(/<[^>]+>/g, " ");

          const pubDateStr = $el.find("pubDate").first().text().trim();
          const postedAt = pubDateStr ? new Date(pubDateStr) : new Date();
          const postedAtSafe = isNaN(postedAt.getTime()) ? new Date() : postedAt;

          const location = $el.find("location").first().text().trim()
            || description.slice(0, 100);

          const country = this.inferCountry(`${location} ${description}`, defaultCountry);
          const stack = extractStack(`${title} ${description}`);
          const level = inferLevel(title);

          jobs.push({
            title,
            company,
            location: location || defaultCountry,
            country,
            stack,
            level,
            type: inferType(title + " " + description),
            description: description ? `<p>${description.slice(0, 500)}</p>` : `<p>${title} — ${company}</p>`,
            applyUrl: applyUrl.startsWith("http") ? applyUrl : `https://www.indeed.com${applyUrl}`,
            source: this.name,
            postedAt: postedAtSafe,
          });
        } catch (err) {
          logger.warn({ source: "indeed", err }, "Failed to parse Indeed RSS item");
        }
      });
    } catch (err) {
      logger.warn({ source: "indeed", err }, "Failed to load Indeed RSS XML");
    }

    return jobs;
  }

  async fetch(): Promise<InsertJob[]> {
    const allJobs: InsertJob[] = [];

    for (const feed of this.FEEDS) {
      try {
        const res = await this.http.get<string>(feed.url);

        if (res.status !== 200 || !res.data.includes("<rss") && !res.data.includes("<channel")) {
          logger.warn({ source: "indeed", feed: feed.url, status: res.status }, "Indeed RSS feed returned non-RSS response");
          continue;
        }

        const parsed = this.parseFeed(res.data, feed.defaultCountry);
        logger.info({ source: "indeed", feed: feed.url, count: parsed.length }, "Indeed RSS feed parsed");
        allJobs.push(...parsed);
      } catch (err) {
        logger.warn({ source: "indeed", feed: feed.url, err }, "Indeed RSS feed failed — skipping");
      }
    }

    // IT-filter and deduplicate by applyUrl
    const itFiltered = allJobs.filter((j) => isITJob(j.title, j.description ?? ""));
    const seen = new Set<string>();
    const deduped = itFiltered.filter((j) => {
      if (seen.has(j.applyUrl)) return false;
      seen.add(j.applyUrl);
      return true;
    });

    logger.info({ source: "indeed", total: allJobs.length, afterFilter: deduped.length }, "Indeed fetch complete");
    return deduped;
  }
}
