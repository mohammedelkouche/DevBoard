/**
 * Shared IT job keyword filter used by ALL sources.
 *
 * Logic:
 *   1. If the job TITLE contains any BLOCKLIST term → reject immediately.
 *   2. If the job TITLE contains at least one IT_KEYWORD → accept.
 *   3. Otherwise, require the DESCRIPTION to contain 2+ IT_KEYWORDS → accept.
 *   4. Anything else → reject.
 *
 * This prevents non-IT jobs from slipping through on description noise alone
 * (e.g. "Ingénieur Commercial" whose description mentions "informatique" once).
 */

// ─── Hard blocklist ───────────────────────────────────────────────────────────
// If the JOB TITLE contains any of these terms the job is rejected regardless
// of what its description says.
export const IT_TITLE_BLOCKLIST: string[] = [
  // Sales & commercial
  "commercial", "vente", "vendeur", "vendeuse", "sales", "account manager",
  "chargé de clientèle", "charge de clientele", "chargée de clientèle",
  "business developer", "business development",  // ambiguous but usually sales
  "chef des ventes", "directeur commercial", "responsable commercial",
  "technico-commercial", "technico commercial",

  // Marketing (non-tech)
  "marketing", "seo", "sea", "community manager", "social media",
  "brand manager", "responsable marketing", "chef de produit",
  "traffic manager", "content manager", "copywriter",

  // Finance & accounting
  "comptable", "comptabilité", "comptabilite", "financier", "financière",
  "contrôleur de gestion", "controleur de gestion", "trésorier", "tresorier",
  "auditeur", "audit financier", "expert-comptable",

  // Journalism & writing
  "journaliste", "journalist", "rédacteur", "redacteur", "rédactrice",
  "writer", "reporter", "éditeur", "editeur",

  // HR & recruitment (non-tech)
  "ressources humaines", "rh ", " rh", "recrutement", "talent acquisition",
  "chargé rh", "responsable rh", "drh",

  // Legal
  "juriste", "juridique", "avocat", "notaire", "droit",

  // Logistics & supply chain
  "logistique", "logistic", "supply chain", "transport", "chauffeur",
  "livreur", "magasinier",

  // Engineering (non-software)
  "génie civil", "genie civil", "topographe", "géomètre", "geometre",
  "matériaux", "materiaux", "procédé", "procede", "métallurgie",
  "mécanique", "mecanique", "électromécanique", "electromecanique",
  "hydraulique", "thermique", "génie industriel", "genie industriel",
  "génie mécanique", "genie mecanique", "génie électrique",

  // Medical & pharma
  "médical", "medical", "pharmacie", "infirmier", "infirmière",
  "médecin", "medecin", "chirurgien", "kinésithérapeute",

  // Administrative
  "secrétaire", "secretaire", "assistante", "assistant de direction",
  "réceptionniste", "receptionniste", "hôtesse", "hotesse",

  // Education (non-tech)
  "professeur", "enseignant", "formateur",   // keep "formateur" only if no IT match
  "instituteur", "directeur pédagogique",

  // Miscellaneous non-IT
  "cuisinier", "chef cuisinier", "pâtissier", "serveur", "barman",
  "agent de sécurité", "vigile", "gardien",
  "architecte" ,  // architecture (buildings) — not software architect
];

// ─── IT keyword list ──────────────────────────────────────────────────────────
// At least ONE of these must appear in the title (strong accept),
// or TWO OR MORE in the description (weak accept when title is unclear).
export const IT_KEYWORDS: string[] = [
  // ── Programming languages ──
  "javascript", "typescript", "python", "java", "php", "kotlin", "swift",
  "c++", "c#", ".net", "ruby", "golang", "rust", "scala", "perl",
  "r language", "matlab", "bash", "shell", "powershell",

  // ── Frameworks & libraries ──
  "react", "vue", "angular", "node.js", "nodejs", "laravel", "symfony",
  "django", "flask", "spring", "flutter", "express.js", "expressjs",
  "next.js", "nextjs", "nuxt", "nestjs", "fastapi", "rails",

  // ── Software roles (English) ──
  "software developer", "software engineer", "software architect",
  "developer", "programmer", "front-end developer", "backend developer",
  "frontend developer", "full-stack developer", "fullstack developer",
  "mobile developer", "android developer", "ios developer",
  "devops engineer", "sre", "site reliability", "cloud engineer",
  "data engineer", "data scientist", "ml engineer", "ai engineer",
  "embedded software", "firmware engineer", "systems programmer",
  "qa engineer", "test engineer", "automation engineer",

  // ── Software roles (French) ──
  "développeur", "developpeur", "développeuse", "programmeuse", "programmeur",
  "ingénieur logiciel", "ingenieur logiciel",
  "ingénieur développement", "ingenieur developpement",
  "ingénieur devops", "ingenieur devops",
  "ingénieur data", "ingenieur data",
  "ingénieur cloud", "ingenieur cloud",
  "ingénieur systèmes", "ingenieur systemes",
  "ingénieur réseaux", "ingenieur reseaux",
  "ingénieur sécurité", "ingenieur securite",
  "ingénieur informatique", "ingenieur informatique",
  "chef de projet informatique", "responsable informatique",
  "administrateur système", "administrateur systeme",
  "administrateur réseau", "administrateur reseau",
  "analyste développeur", "analyste developpeur",
  "technicien informatique", "technicien réseau", "technicien systèmes",
  "architecte logiciel", "architecte solutions", "architecte technique",
  "architecte cloud", "architecte systèmes", "architecte données",

  // ── Domains ──
  "web development", "web developer", "développement web",
  "cloud computing", "embedded systems", "systèmes embarqués",
  "cybersecurity", "cybersécurité", "sécurité informatique",
  "machine learning", "deep learning", "artificial intelligence",
  "intelligence artificielle",
  "data science", "big data", "business intelligence",
  "blockchain", "smart contract",
  "ui/ux", "ux/ui", "ux design", "ui design",  // only strict tech design roles
  "erp", "crm development", "sap", "oracle",

  // ── Infrastructure & tools ──
  "aws", "azure", "gcp", "google cloud", "cloud",
  "docker", "kubernetes", "linux", "unix",
  "sql", "nosql", "mongodb", "postgresql", "mysql", "redis", "elasticsearch",
  "spark", "hadoop", "kafka", "airflow",
  "tensorflow", "pytorch", "scikit-learn",
  "git", "ci/cd", "jenkins", "gitlab", "github",
  "terraform", "ansible", "mlops",

  // ── General IT (title context needed) ──
  "it support", "support informatique", "helpdesk",
  "network administrator", "system administrator",
  "information technology", "informatique",   // kept but gated behind title priority
];

// ─── Public filter function ───────────────────────────────────────────────────

/**
 * Returns true if this looks like a genuine IT / software-development job.
 *
 * @param title       - job title string
 * @param description - job description string (optional, improves accuracy)
 */
export function isITJob(title = "", description = ""): boolean {
  const titleLower = title.toLowerCase();
  const descLower  = (description ?? "").toLowerCase();

  // Step 1 — hard reject if the title itself betrays a non-IT role
  if (IT_TITLE_BLOCKLIST.some((term) => titleLower.includes(term.toLowerCase()))) {
    return false;
  }

  // Step 2 — title match is strong evidence; accept immediately
  if (IT_KEYWORDS.some((kw) => titleLower.includes(kw.toLowerCase()))) {
    return true;
  }

  // Step 3 — title is neutral (e.g. "Stage PFE", "Consultant") —
  // accept only if description is unambiguously IT (≥2 keyword hits)
  const descMatches = IT_KEYWORDS.filter((kw) =>
    descLower.includes(kw.toLowerCase())
  ).length;

  return descMatches >= 2;
}

/**
 * Checks whether a page title string indicates the scraper was blocked.
 */
export function isBlocked(pageTitle: string): boolean {
  const BLOCKED_SIGNALS = ["captcha", "robot", "blocked", "access denied", "403", "429", "forbidden"];
  const lower = pageTitle.toLowerCase();
  return BLOCKED_SIGNALS.some((sig) => lower.includes(sig));
}
