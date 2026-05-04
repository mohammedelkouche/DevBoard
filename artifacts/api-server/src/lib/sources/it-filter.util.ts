/**
 * Shared IT job keyword filter used by ALL Moroccan scrapers.
 * Any job whose title + description does not match at least one
 * keyword is dropped before being saved to the database.
 */
export const IT_KEYWORDS: string[] = [
  // English
  "developer", "engineer", "software", "web", "frontend", "front-end",
  "backend", "back-end", "full stack", "full-stack", "mobile", "android",
  "ios", "flutter", "react", "vue", "angular", "node", "php", "laravel",
  "symfony", "java", "python", "django", "spring", "devops", "cloud",
  "aws", "azure", "gcp", "data", "machine learning", "deep learning",
  "ml", "ai", "artificial intelligence", "cyber", "security", "sre",
  "qa", "quality assurance", "testing", "tech", "network", "database",
  "sql", "nosql", "scrum", "agile", "product owner", "product manager",
  "ux", "ui", "designer", "architect", "infra", "infrastructure",
  "embedded", "c++", "c#", ".net", "kotlin", "swift", "typescript",
  "blockchain", "erp", "sap", "odoo", "salesforce", "power bi", "tableau",
  "analyst", "business intelligence", "bi", "big data", "spark", "hadoop",
  // French
  "développeur", "developpeur", "ingénieur", "ingenieur", "informatique",
  "logiciel", "système", "systeme", "réseau", "reseau", "sécurité",
  "securite", "données", "donnees", "analyste", "concepteur", "intégrateur",
  "integrateur", "technicien", "administrateur", "it ", "it/", "digital",
  "numérique", "numerique", "programmeur", "architecte",
  // Arabic transliterated
  "mouhandis", "mouhendis", "moutadarib",
];

/**
 * Returns true if the job title or description contains
 * at least one IT keyword (case-insensitive).
 *
 * @param title - job title string
 * @param description - job description string (optional)
 */
export function isITJob(title = "", description = ""): boolean {
  const haystack = `${title} ${description}`.toLowerCase();
  return IT_KEYWORDS.some((kw) => haystack.includes(kw.toLowerCase()));
}

/**
 * Checks whether a page title string indicates the scraper was blocked.
 * Returns true if the page shows a bot-check, CAPTCHA, or access-denied screen.
 *
 * @param pageTitle - The page title returned by page.title()
 */
export function isBlocked(pageTitle: string): boolean {
  const BLOCKED_SIGNALS = ["captcha", "robot", "blocked", "access denied", "403", "429", "forbidden"];
  const lower = pageTitle.toLowerCase();
  return BLOCKED_SIGNALS.some((sig) => lower.includes(sig));
}
