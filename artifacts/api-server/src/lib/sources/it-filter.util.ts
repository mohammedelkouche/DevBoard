/**
 * Shared IT job keyword filter used by ALL Moroccan scrapers.
 * Any job whose title + description does not match at least one
 * keyword is dropped before being saved to the database.
 */
export const IT_KEYWORDS: string[] = [
  // Languages & Frameworks
  "javascript", "typescript", "python", "java", "php", "kotlin", "swift",
  "c++", "c#", ".net", "ruby", "golang", "go ", "rust", "scala",
  "react", "vue", "angular", "node", "laravel", "symfony", "django",
  "spring", "flutter", "express", "nextjs", "next.js", "nestjs",

  // Roles (English)
  "developer", "engineer", "software", "programmer",
  "frontend", "front-end", "backend", "back-end",
  "full stack", "full-stack", "mobile", "android", "ios",
  "devops", "sre", "architect",

  // Roles (French)
  "développeur", "developpeur", "ingénieur", "ingenieur",
  "programmeur", "architecte", "informatique",

  // Domains
  "web", "cloud", "embedded", "blockchain",
  "cybersecurity", "cybersécurité", "cyber",
  "machine learning", "deep learning", "artificial intelligence",
  "data science", "data engineer", "big data",

  // Tools & Infra
  "aws", "azure", "gcp", "docker", "kubernetes", "linux",
  "sql", "nosql", "mongodb", "postgresql", "redis",
  "spark", "hadoop", "tensorflow", "pytorch",
  "git", "ci/cd", "mlops",

  // UI/UX (only strict tech design)
  "ux/ui", "ui/ux",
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