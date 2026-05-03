import puppeteer, { type Browser, type Page } from "puppeteer";
import { execSync } from "child_process";

/**
 * Resolves the path to the system Chromium binary.
 * In the Replit NixOS environment, Puppeteer's bundled Chromium fails because
 * it cannot find shared libraries (libglib-2.0.so.0 etc.) which are not in
 * standard Linux paths on NixOS. The Nix-installed `chromium` package is
 * properly linked against NixOS libraries and works correctly.
 *
 * Falls back to `which chromium` if the hard-coded path is unavailable.
 */
function resolveChromiumPath(): string | undefined {
  // Hard-coded path from the Nix store — update if Chromium is upgraded
  const knownPath =
    "/nix/store/qa9cnw4v5xkxyip6mb9kxqfq1z4x2dx1-chromium-138.0.7204.100/bin/chromium";
  try {
    const { accessSync } = require("fs") as typeof import("fs");
    accessSync(knownPath);
    return knownPath;
  } catch {
    // Fall back to PATH lookup
    try {
      const found = execSync("which chromium 2>/dev/null", { encoding: "utf8" }).trim();
      return found || undefined;
    } catch {
      return undefined; // Use Puppeteer's bundled Chromium as last resort
    }
  }
}

/**
 * Shared Puppeteer browser utility.
 * Launches a fresh headless Chromium instance per scraping session.
 * Each source should open its own browser and close it in a finally block.
 *
 * Uses the NixOS system Chromium binary (properly linked against Nix libraries)
 * instead of Puppeteer's bundled Chromium (which fails in Replit/NixOS).
 *
 * Required flags for container/Replit environments:
 *   --no-sandbox            : bypass sandboxing (no root privileges in containers)
 *   --disable-setuid-sandbox: complementary sandbox disable
 *   --disable-dev-shm-usage : use /tmp instead of /dev/shm (avoids OOM in Docker)
 *   --disable-gpu           : no GPU in headless server environments
 */
export async function getPage(): Promise<{ page: Page; browser: Browser }> {
  const executablePath = resolveChromiumPath();
  const browser = await puppeteer.launch({
    headless: true,
    executablePath, // Use system Chromium; falls back to bundled if undefined
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-background-networking",
      "--disable-sync",
      "--no-first-run",
      "--no-default-browser-check",
    ],
  });

  const page = await browser.newPage();

  // Mimic a real Windows Chrome browser to avoid bot detection
  await page.setUserAgent(
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
  );

  // French-Moroccan locale headers — reduces suspicion on .ma sites
  await page.setExtraHTTPHeaders({
    "Accept-Language": "fr-MA,fr;q=0.9,ar;q=0.8,en;q=0.7",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Cache-Control": "no-cache",
  });

  // Standard desktop viewport
  await page.setViewport({ width: 1280, height: 800 });

  // Abort image/font/media requests — faster page loads and less bandwidth
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const type = req.resourceType();
    if (["image", "stylesheet", "font", "media"].includes(type)) {
      req.abort();
    } else {
      req.continue();
    }
  });

  return { page, browser };
}

/**
 * Waits a random duration between min and max milliseconds.
 * Prevents scraping cadence from being detected by rate limiters.
 * @param min - Minimum wait in ms (default 1500)
 * @param max - Maximum wait in ms (default 3500)
 */
export function randomDelay(min = 1500, max = 3500): Promise<void> {
  return new Promise((r) => setTimeout(r, Math.random() * (max - min) + min));
}
