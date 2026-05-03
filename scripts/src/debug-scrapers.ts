import puppeteer from "puppeteer";
import { writeFileSync } from "fs";

const CHROMIUM = "/nix/store/qa9cnw4v5xkxyip6mb9kxqfq1z4x2dx1-chromium-138.0.7204.100/bin/chromium";

const LAUNCH_ARGS = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-gpu",
];

async function debugSite(name: string, url: string, screenshotPath: string) {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: CHROMIUM,
    args: LAUNCH_ARGS,
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    );
    await page.setExtraHTTPHeaders({ "Accept-Language": "fr-MA,fr;q=0.9" });
    await page.setViewport({ width: 1280, height: 800 });

    console.log(`\n[${name}] Navigating to ${url}...`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 });
    await new Promise((r) => setTimeout(r, 3000)); // wait for JS rendering

    await page.screenshot({ path: screenshotPath, fullPage: false });
    console.log(`[${name}] Screenshot saved: ${screenshotPath}`);

    const html = await page.content();
    writeFileSync(`/tmp/debug-${name}.html`, html);
    console.log(`[${name}] HTML saved: /tmp/debug-${name}.html (${html.length} chars)`);

    // Print title
    const title = html.match(/<title[^>]*>([^<]+)<\/title>/)?.[1] ?? "(no title)";
    console.log(`[${name}] Page title: ${title}`);

    // Show all unique class names found in main content areas
    const allClasses = [...new Set((html.match(/class="([^"]+)"/g) ?? [])
      .map((c) => c.replace(/class="|"/g, "").split(/\s+/))
      .flat()
      .filter((c) => c.length > 2 && c.length < 40)
    )].slice(0, 60);
    console.log(`[${name}] Sample classes:\n  ${allClasses.join("\n  ")}`);

    // Try to find job-like structures
    const jobHints = html.match(/<(h[1-4]|a)[^>]*class="[^"]*(?:job|offre|poste|title|emploi|mission)[^"]*"[^>]*>([^<]{3,80})</gi) ?? [];
    console.log(`[${name}] Job-like elements found: ${jobHints.length}`);
    jobHints.slice(0, 10).forEach((h) => console.log(`  ${h}`));

  } catch (err) {
    console.error(`[${name}] Error:`, (err as Error).message);
  } finally {
    await browser.close();
  }
}

// Run both in parallel
await Promise.all([
  debugSite("rekrute", "https://www.rekrute.com/offres.html?s=3&p=1&o=1", "/tmp/debug-rekrute.png"),
  debugSite("emploima", "https://www.emploi.ma/recherche-jobs-maroc/informatique-r16.html", "/tmp/debug-emploima.png"),
  debugSite("freelancema", "https://www.freelance.ma/projets/cat/developpement-web", "/tmp/debug-freelancema.png"),
]);
