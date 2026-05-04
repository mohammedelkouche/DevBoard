import { db, jobsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { logger } from "./logger";
import type { InsertJob } from "@workspace/db";
import type { JobSource } from "./sources/types";
import { RekruteSource } from "./sources/rekrute.source";
import { EmploiMaSource } from "./sources/emploima.source";
import { AnapecSource } from "./sources/anapec.source";
import { LinkedInSource } from "./sources/linkedin.source";
import { FreelanceMaSource } from "./sources/freelancema.source";
import { StagiaireSource } from "./sources/stagiairema.source";
import { TanmiaSource } from "./sources/tanmia.source";
import { OptionCarriereSource } from "./sources/optioncarriere.source";
import { KhdmaSource } from "./sources/khdma.source";
import { DreamJobSource } from "./sources/dreamjob.source";
import { MenaraEmploiSource } from "./sources/menaraemploi.source";

// ─── Mock data source ────────────────────────────────────────────────────────

/**
 * Returns 35 realistic mock software engineering job listings.
 * 20 international + 15 Moroccan jobs covering all cities, stacks, and levels.
 * Used as a fallback when live API sources are unavailable or all blocked.
 */
function getMockJobs(): InsertJob[] {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

  return [
    // ── International jobs ──────────────────────────────────────────────────
    {
      title: "Senior Full-Stack Engineer",
      company: "Algolia",
      location: "Paris, France",
      country: "France",
      stack: ["TypeScript", "React", "Node.js", "Elasticsearch"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Join Algolia's engineering team to build next-generation search experiences. You will work on core product features used by thousands of developers worldwide.</p><ul><li>Design and implement scalable backend services in Node.js</li><li>Build performant React frontends with TypeScript</li><li>Collaborate with product and design teams</li></ul>",
      applyUrl: "https://algolia.com/careers",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Backend Engineer – Python/Django",
      company: "Doctolib",
      location: "Paris, France",
      country: "France",
      stack: ["Python", "Django", "PostgreSQL", "Redis"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Doctolib is looking for a backend engineer to help scale our healthcare platform. You'll work on APIs serving millions of patients and healthcare professionals.</p>",
      applyUrl: "https://doctolib.fr/careers",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "AI/ML Engineer",
      company: "Hugging Face",
      location: "Remote",
      country: "Remote",
      stack: ["Python", "PyTorch", "Transformers", "CUDA"],
      level: "Senior",
      type: "Remote",
      description: "<p>Work at the frontier of open-source AI at Hugging Face. You'll train and fine-tune large language models, optimize inference pipelines, and contribute to the Transformers library.</p>",
      applyUrl: "https://huggingface.co/jobs",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Frontend Developer – React",
      company: "Shopify",
      location: "Ottawa, Canada",
      country: "Canada",
      stack: ["React", "TypeScript", "GraphQL", "Polaris"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Build merchant-facing tools that power millions of businesses worldwide. You'll work on Shopify's admin UI using React and our Polaris design system.</p>",
      applyUrl: "https://shopify.com/careers",
      source: "mock",
      postedAt: daysAgo(3),
    },
    {
      title: "DevOps Engineer",
      company: "OVHcloud",
      location: "Roubaix, France",
      country: "France",
      stack: ["Kubernetes", "Terraform", "Go", "Prometheus"],
      level: "Senior",
      type: "Full-time",
      description: "<p>OVHcloud is hiring a DevOps engineer to help manage our infrastructure at scale. You'll design CI/CD pipelines, optimize Kubernetes clusters, and improve observability across our cloud platform.</p>",
      applyUrl: "https://ovhcloud.com/careers",
      source: "mock",
      postedAt: daysAgo(4),
    },
    {
      title: "Data Engineer",
      company: "Wealthsimple",
      location: "Toronto, Canada",
      country: "Canada",
      stack: ["Python", "dbt", "Snowflake", "Airflow"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Join Wealthsimple's data team to build reliable data pipelines that power financial insights for millions of Canadians. Experience with dbt and modern data stacks required.</p>",
      applyUrl: "https://wealthsimple.com/careers",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "Cybersecurity Engineer",
      company: "NATO CCDCOE",
      location: "Tallinn, Estonia",
      country: "Europe",
      stack: ["Python", "SIEM", "Splunk", "Network Security"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Help defend critical infrastructure at NATO's cyber defence centre. You'll analyze threats, design detection rules, and respond to incidents across allied nations' networks.</p>",
      applyUrl: "https://ccdcoe.org/careers",
      source: "mock",
      postedAt: daysAgo(5),
    },
    {
      title: "Freelance React Developer",
      company: "Toptal",
      location: "Remote",
      country: "Remote",
      stack: ["React", "Next.js", "TypeScript", "Tailwind CSS"],
      level: "Senior",
      type: "Freelance",
      description: "<p>Join Toptal's elite network of freelance React developers. Work with Fortune 500 clients on cutting-edge web applications. Flexible hours, competitive rates, remote-first.</p>",
      applyUrl: "https://toptal.com/freelance",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Backend Engineer – Rust",
      company: "Discord",
      location: "San Francisco, USA",
      country: "USA",
      stack: ["Rust", "Tokio", "PostgreSQL", "Redis"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Discord's infrastructure team is hiring a Rust engineer to work on low-latency messaging systems handling billions of events per day. Deep systems programming experience required.</p>",
      applyUrl: "https://discord.com/jobs",
      source: "mock",
      postedAt: daysAgo(3),
    },
    {
      title: "Machine Learning Engineer",
      company: "Element AI",
      location: "Montreal, Canada",
      country: "Canada",
      stack: ["Python", "TensorFlow", "Kubernetes", "MLflow"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Work on applied ML systems that ship to enterprise clients. You'll develop model training pipelines, optimize inference, and deploy models in production using Kubernetes and MLflow.</p>",
      applyUrl: "https://elementai.com/careers",
      source: "mock",
      postedAt: daysAgo(4),
    },
    {
      title: "Full-Stack Developer (Contract)",
      company: "Eurostar",
      location: "Brussels, Belgium",
      country: "Belgium",
      stack: ["React", "Java", "Spring Boot", "PostgreSQL"],
      level: "Mid",
      type: "Contract",
      description: "<p>6-month contract to help modernize Eurostar's booking platform. You'll build new frontend features with React and integrate with Java/Spring Boot microservices.</p>",
      applyUrl: "https://eurostar.com/careers",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "Cloud Architect",
      company: "Capgemini",
      location: "Paris, France",
      country: "France",
      stack: ["AWS", "Azure", "Terraform", "Docker"],
      level: "Lead",
      type: "Full-time",
      description: "<p>Lead cloud transformation initiatives for major enterprise clients. You'll design multi-cloud architectures, define infrastructure standards, and mentor teams of 5-10 engineers.</p>",
      applyUrl: "https://capgemini.com/careers",
      source: "mock",
      postedAt: daysAgo(7),
    },
    {
      title: "Data Scientist – NLP",
      company: "Narrativa",
      location: "Madrid, Spain",
      country: "Europe",
      stack: ["Python", "spaCy", "Transformers", "SQL"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Work on cutting-edge natural language generation systems at Narrativa. You'll train and fine-tune NLP models for automated content creation in media and e-commerce sectors.</p>",
      applyUrl: "https://narrativa.com/careers",
      source: "mock",
      postedAt: daysAgo(8),
    },
    {
      title: "Lead Software Engineer – Fintech",
      company: "Wise",
      location: "London, UK",
      country: "Europe",
      stack: ["Java", "Kotlin", "Kafka", "PostgreSQL"],
      level: "Lead",
      type: "Full-time",
      description: "<p>Lead a squad at Wise building global money transfer infrastructure. You'll set technical direction, mentor engineers, and ensure systems handle billions in daily transaction volume.</p>",
      applyUrl: "https://wise.com/careers",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Site Reliability Engineer",
      company: "Stripe",
      location: "Seattle, USA",
      country: "USA",
      stack: ["Go", "Kubernetes", "Prometheus", "Terraform"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Stripe SRE team ensures our financial infrastructure is reliable, scalable, and secure. You'll own on-call rotations, drive postmortems, and build automation that eliminates toil.</p>",
      applyUrl: "https://stripe.com/jobs",
      source: "mock",
      postedAt: daysAgo(4),
    },
    {
      title: "Software Engineer – Backend (Go)",
      company: "Zalando",
      location: "Berlin, Germany",
      country: "Germany",
      stack: ["Go", "Kafka", "PostgreSQL", "Docker"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Join Zalando's engineering team in Berlin to build high-throughput backend services in Go. You'll work on order management systems processing millions of transactions daily.</p>",
      applyUrl: "https://jobs.zalando.com",
      source: "mock",
      postedAt: daysAgo(3),
    },
    {
      title: "Frontend Engineer – Vue.js",
      company: "SAP",
      location: "Walldorf, Germany",
      country: "Germany",
      stack: ["Vue.js", "TypeScript", "GraphQL", "SAPUI5"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Build enterprise web applications for SAP's cloud portfolio using Vue.js and TypeScript. Experience with design systems and accessibility standards required.</p>",
      applyUrl: "https://jobs.sap.com",
      source: "mock",
      postedAt: daysAgo(5),
    },
    {
      title: "iOS Developer",
      company: "Alan",
      location: "Paris, France",
      country: "France",
      stack: ["Swift", "SwiftUI", "Combine", "GraphQL"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Alan is reinventing health insurance. Build beautiful iOS experiences using SwiftUI that help our members navigate their health. Strong Swift and modern Apple framework knowledge required.</p>",
      applyUrl: "https://alan.com/careers",
      source: "mock",
      postedAt: daysAgo(5),
    },
    {
      title: "Freelance Python Developer",
      company: "Malt",
      location: "Remote",
      country: "Remote",
      stack: ["Python", "FastAPI", "PostgreSQL", "Docker"],
      level: "Mid",
      type: "Freelance",
      description: "<p>Multiple freelance missions available via Malt for experienced Python/FastAPI developers. Short and long-term projects with European startups and scale-ups. Fully remote.</p>",
      applyUrl: "https://malt.fr",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "Android Developer",
      company: "OCP Group",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Kotlin", "Jetpack Compose", "Retrofit", "Room"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Join OCP's digital transformation team to build enterprise Android apps for internal operations. You'll use modern Jetpack libraries and contribute to a greenfield mobile project.</p>",
      applyUrl: "https://ocpgroup.ma/careers",
      source: "mock",
      postedAt: daysAgo(6),
    },

    // ── Moroccan jobs (15 new) ─────────────────────────────────────────────
    {
      title: "Développeur React.js – E-commerce",
      company: "Jumia Maroc",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["React", "TypeScript", "Node.js", "MongoDB"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Jumia Maroc recrute un développeur React.js pour rejoindre son équipe produit. Vous travaillerez sur la plateforme e-commerce leader en Afrique du Nord et développerez des fonctionnalités impactant des millions d'utilisateurs.</p><ul><li>Développement d'interfaces React performantes</li><li>Intégration avec les APIs backend</li><li>Optimisation des performances</li></ul>",
      applyUrl: "https://group.jumia.com/jobs",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Ingénieur DevOps – CI/CD",
      company: "Maroc Telecom",
      location: "Rabat, Morocco",
      country: "Morocco",
      stack: ["Docker", "Kubernetes", "Jenkins", "AWS", "Linux"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Maroc Telecom recherche un ingénieur DevOps pour moderniser ses pipelines de déploiement. Vous gérerez l'infrastructure cloud et accompagnerez les équipes de développement dans l'adoption des bonnes pratiques DevOps.</p>",
      applyUrl: "https://www.iam.ma/carrieres",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "Développeur Laravel – Fintech",
      company: "CIH Bank",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Laravel", "PHP", "Vue.js", "MySQL", "Redis"],
      level: "Mid",
      type: "Full-time",
      description: "<p>CIH Bank recrute un développeur Laravel pour rejoindre son département digital. Vous développerez des applications bancaires sécurisées et travaillerez sur des projets de transformation digitale.</p>",
      applyUrl: "https://cihbank.ma/carrieres",
      source: "mock",
      postedAt: daysAgo(3),
    },
    {
      title: "Data Scientist – Intelligence Artificielle",
      company: "HPS (Hightech Payment Systems)",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Python", "Scikit-learn", "TensorFlow", "SQL", "Tableau"],
      level: "Senior",
      type: "Full-time",
      description: "<p>HPS recherche un Data Scientist pour développer des modèles de détection de fraude pour ses solutions de paiement. Vous travaillerez sur des données transactionnelles à grande échelle.</p>",
      applyUrl: "https://hps-worldwide.com/careers",
      source: "mock",
      postedAt: daysAgo(4),
    },
    {
      title: "Développeur Flutter – Application Mobile",
      company: "M2T (Maroc Traitement des Transactions)",
      location: "Rabat, Morocco",
      country: "Morocco",
      stack: ["Flutter", "Dart", "Firebase", "REST"],
      level: "Junior",
      type: "Full-time",
      description: "<p>M2T recrute un développeur Flutter junior pour créer des applications mobiles de paiement pour le marché marocain. Bonne maîtrise de Dart et expérience avec Firebase requises.</p>",
      applyUrl: "https://m2t.ma/carrieres",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "Full Stack Developer – Node.js / React",
      company: "Intelcia",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Node.js", "React", "PostgreSQL", "Docker", "TypeScript"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Intelcia Technology Solutions recrute un développeur Full Stack pour ses projets internationaux. Vous travaillerez sur des applications SaaS et participerez à toutes les phases du cycle de développement.</p>",
      applyUrl: "https://intelcia.com/carrieres",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Ingénieur Cybersécurité",
      company: "Attijariwafa Bank",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Python", "SIEM", "Splunk", "Network Security", "Linux"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Attijariwafa Bank recherche un ingénieur cybersécurité pour renforcer son SOC (Security Operations Center). Vous superviserez la détection des menaces et répondrez aux incidents de sécurité dans un environnement bancaire critique.</p>",
      applyUrl: "https://attijariwafa.com/carrieres",
      source: "mock",
      postedAt: daysAgo(5),
    },
    {
      title: "Mission Freelance – Développement API REST",
      company: "Startup Agadir",
      location: "Agadir, Morocco",
      country: "Morocco",
      stack: ["Node.js", "Express", "MongoDB", "REST"],
      level: "Mid",
      type: "Freelance",
      description: "<p>Startup en croissance basée à Agadir recherche un développeur freelance pour la création d'une API REST pour une plateforme de réservation touristique. Mission de 3 mois, télétravail possible.</p>",
      applyUrl: "https://rekrute.com",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Développeur Python – Automatisation",
      company: "Leoni Maroc",
      location: "Tangier, Morocco",
      country: "Morocco",
      stack: ["Python", "Django", "PostgreSQL", "Linux"],
      level: "Junior",
      type: "Full-time",
      description: "<p>Leoni recrute un développeur Python pour automatiser ses processus industriels dans son usine de Tanger. Vous développerez des outils de monitoring et d'analyse de données de production.</p>",
      applyUrl: "https://leoni.com/ma/careers",
      source: "mock",
      postedAt: daysAgo(6),
    },
    {
      title: "Lead Développeur – Architecture Microservices",
      company: "CGI Maroc",
      location: "Rabat, Morocco",
      country: "Morocco",
      stack: ["Java", "Spring Boot", "Kubernetes", "Kafka", "Docker"],
      level: "Lead",
      type: "Full-time",
      description: "<p>CGI Maroc recherche un lead développeur pour piloter la migration d'une architecture monolithique vers des microservices. Vous encadrerez une équipe de 6 développeurs et définirez les standards techniques.</p>",
      applyUrl: "https://cgi.com/fr-ma/carrieres",
      source: "mock",
      postedAt: daysAgo(3),
    },
    {
      title: "Développeur Vue.js – Plateforme RH",
      company: "CNSS (Caisse Nationale de Sécurité Sociale)",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Vue.js", "JavaScript", "Laravel", "MySQL"],
      level: "Mid",
      type: "Contract",
      description: "<p>La CNSS lance un CDD de 12 mois pour le développement de sa nouvelle plateforme de gestion des ressources humaines. Maîtrise de Vue.js et Laravel exigée. Expérience dans le secteur public appréciée.</p>",
      applyUrl: "https://cnss.ma/recrutement",
      source: "mock",
      postedAt: daysAgo(4),
    },
    {
      title: "Stage – Développement Web (React)",
      company: "Webhelp Morocco",
      location: "Marrakech, Morocco",
      country: "Morocco",
      stack: ["React", "JavaScript", "HTML", "CSS", "Git"],
      level: "Junior",
      type: "Junior",
      description: "<p>Webhelp Maroc propose un stage de fin d'études de 6 mois à Marrakech pour un développeur web React. Bonne occasion pour apprendre les bonnes pratiques en environnement professionnel et découvrir une ESN internationale.</p>",
      applyUrl: "https://webhelp.com/ma/careers",
      source: "mock",
      postedAt: daysAgo(2),
    },
    {
      title: "Mission Freelance – App Mobile Flutter",
      company: "AgriTech Maroc",
      location: "Rabat, Morocco",
      country: "Morocco",
      stack: ["Flutter", "Dart", "Firebase", "Google Maps"],
      level: "Mid",
      type: "Freelance",
      description: "<p>Startup AgriTech cherche un développeur Flutter freelance pour créer une application mobile de géolocalisation et suivi de parcelles agricoles. Mission de 2 mois, 100% télétravail. Budget compétitif.</p>",
      applyUrl: "https://freelance.ma",
      source: "mock",
      postedAt: daysAgo(1),
    },
    {
      title: "Administrateur Systèmes Linux / Cloud",
      company: "Tanger Med",
      location: "Tangier, Morocco",
      country: "Morocco",
      stack: ["Linux", "AWS", "Docker", "Ansible", "Terraform"],
      level: "Senior",
      type: "Full-time",
      description: "<p>Tanger Med Group recrute un administrateur systèmes expérimenté pour gérer l'infrastructure cloud du port de Tanger Med. Vous assurerez la haute disponibilité des systèmes critiques et piloterez la migration cloud.</p>",
      applyUrl: "https://tangermed.ma/carrieres",
      source: "mock",
      postedAt: daysAgo(7),
    },
    {
      title: "Développeur Backend Node.js – Startup HealthTech",
      company: "Dawini",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Node.js", "TypeScript", "PostgreSQL", "Redis", "Docker"],
      level: "Mid",
      type: "Full-time",
      description: "<p>Dawini, la startup santé marocaine, recrute un développeur backend Node.js pour construire les APIs de sa plateforme de prise de rendez-vous médicaux. Vous travaillerez dans une équipe agile de 8 personnes avec un fort focus sur la qualité du code.</p>",
      applyUrl: "https://dawini.ma/careers",
      source: "mock",
      postedAt: daysAgo(2),
    },
  ];
}

// ─── Remotive API source ──────────────────────────────────────────────────────

interface RemotiveJob {
  id: number;
  title: string;
  company_name: string;
  candidate_required_location: string;
  tags: string[];
  job_type: string;
  description: string;
  url: string;
  publication_date: string;
}

interface RemotiveResponse {
  jobs: RemotiveJob[];
}

/**
 * Normalizes a raw Remotive API job into the InsertJob format.
 * Maps Remotive-specific fields to our unified Job model.
 */
function normalizeRemotiveJob(job: RemotiveJob): InsertJob {
  const locationLower = job.candidate_required_location.toLowerCase();
  let country = "Remote";
  if (locationLower.includes("usa") || locationLower.includes("united states")) country = "USA";
  else if (locationLower.includes("canada")) country = "Canada";
  else if (locationLower.includes("france")) country = "France";
  else if (locationLower.includes("belgium") || locationLower.includes("belgique")) country = "Belgium";
  else if (locationLower.includes("morocco") || locationLower.includes("maroc")) country = "Morocco";
  else if (locationLower.includes("germany") || locationLower.includes("allemagne")) country = "Germany";
  else if (locationLower.includes("europe")) country = "Europe";

  const titleLower = job.title.toLowerCase();
  let level = "Mid";
  if (titleLower.includes("junior") || titleLower.includes("jr")) level = "Junior";
  else if (titleLower.includes("senior") || titleLower.includes("sr")) level = "Senior";
  else if (titleLower.includes("lead") || titleLower.includes("principal") || titleLower.includes("staff")) level = "Lead";

  let type = "Remote";
  if (job.job_type === "full_time") type = "Full-time";
  else if (job.job_type === "contract") type = "Contract";
  else if (job.job_type === "freelance") type = "Freelance";

  const stack = (job.tags ?? []).slice(0, 6);

  return {
    title: job.title,
    company: job.company_name,
    location: job.candidate_required_location || "Remote",
    country,
    stack,
    level,
    type,
    description: job.description || "",
    applyUrl: job.url,
    source: "remotive",
    postedAt: new Date(job.publication_date),
  };
}

/**
 * Fetches software engineering jobs from the Remotive public API.
 * Returns empty array on failure — never throws.
 */
async function fetchRemotiveJobs(): Promise<InsertJob[]> {
  try {
    const response = await fetch(
      "https://remotive.com/api/remote-jobs?category=software-dev&limit=50",
      { signal: AbortSignal.timeout(10000) }
    );
    if (!response.ok) {
      logger.warn({ status: response.status }, "Remotive API returned non-200");
      return [];
    }
    const data = (await response.json()) as RemotiveResponse;
    return (data.jobs ?? []).map(normalizeRemotiveJob);
  } catch (err) {
    logger.warn({ err }, "Failed to fetch from Remotive API");
    return [];
  }
}

// ─── Deduplication ───────────────────────────────────────────────────────────

/**
 * Normalizes a string for deduplication comparison.
 * Lowercases, trims, collapses whitespace, and strips French diacritics
 * so "Développeur React" and "developpeur react" are treated as the same job.
 */
function normalizeStr(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[éèê]/g, "e")
    .replace(/[àâ]/g, "a")
    .replace(/[ùû]/g, "u")
    .replace(/[îï]/g, "i")
    .replace(/[ôö]/g, "o")
    .replace(/[ç]/g, "c");
}

/**
 * Deduplicates a list of jobs against existing DB records.
 * Uses normalizeStr(title) + '|' + normalizeStr(company) as the unique key
 * so accented variants ("Développeur" vs "Developpeur") are treated as the same job.
 * Also deduplicates within the incoming batch itself before hitting the DB.
 * @param jobs - Incoming jobs from all sources
 * @returns Jobs not already in the database
 */
async function deduplicateJobs(jobs: InsertJob[]): Promise<InsertJob[]> {
  // First deduplicate within the batch using normalized keys
  const seen = new Set<string>();
  const batchDeduped = jobs.filter((job) => {
    const key = `${normalizeStr(job.title)}|${normalizeStr(job.company)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  // Then check against existing DB records
  const uniqueJobs: InsertJob[] = [];
  for (const job of batchDeduped) {
    const existing = await db
      .select({ id: jobsTable.id })
      .from(jobsTable)
      .where(and(eq(jobsTable.title, job.title), eq(jobsTable.company, job.company)))
      .limit(1);
    if (existing.length === 0) {
      uniqueJobs.push(job);
    }
  }
  return uniqueJobs;
}

// ─── Main ingestion orchestrator ──────────────────────────────────────────────

/**
 * Runs the full job ingestion pipeline across all registered sources.
 *
 * Sources run in parallel via Promise.allSettled so one blocked/failing
 * source never stops the others. Results are deduplicated and inserted.
 *
 * Source registry:
 *   1. Remotive API       — remote software dev jobs worldwide
 *   2. Rekrute.com        — Morocco #1 job board (IT category)
 *   3. Emploi.ma          — Morocco #2 job board (informatique category)
 *   4. Anapec.org         — Morocco official government job board
 *   5. LinkedIn Public    — public Moroccan developer search (may be blocked)
 *   6. Freelance.ma       — Moroccan freelance project marketplace
 *   7. Mock data          — static fallback when all live sources return nothing
 *
 * @returns Summary of new jobs added, total fetched, and active sources
 */
export async function runIngestion(): Promise<{
  newJobs: number;
  totalFetched: number;
  sources: string[];
}> {
  logger.info("Ingestion started — running all sources in parallel");

  // Build the live source registry
  const liveSources: JobSource[] = [
    new RekruteSource(),
    new EmploiMaSource(),
    new StagiaireSource(),
    new TanmiaSource(),
    new OptionCarriereSource(),
    new KhdmaSource(),
    new DreamJobSource(),
    new MenaraEmploiSource(),
    new AnapecSource(),
    new LinkedInSource(),
    new FreelanceMaSource(),
  ];

  // Run Remotive and all scrapers in parallel — failures are isolated
  const [remotiveResult, ...scraperResults] = await Promise.allSettled([
    fetchRemotiveJobs(),
    ...liveSources.map((src) => src.fetch()),
  ]);

  const allJobs: InsertJob[] = [];
  const activeSources: string[] = [];

  // Collect Remotive results
  if (remotiveResult.status === "fulfilled" && remotiveResult.value.length > 0) {
    allJobs.push(...remotiveResult.value);
    activeSources.push("remotive");
    logger.info({ count: remotiveResult.value.length }, "Remotive fetch succeeded");
  } else if (remotiveResult.status === "rejected") {
    logger.warn({ reason: remotiveResult.reason }, "Remotive fetch rejected");
  }

  // Collect scraper results — log per-source stats
  scraperResults.forEach((result, i) => {
    const sourceName = liveSources[i]!.name;
    if (result.status === "fulfilled" && result.value.length > 0) {
      allJobs.push(...result.value);
      activeSources.push(sourceName);
      logger.info({ source: sourceName, count: result.value.length }, "Scraper fetch succeeded");
    } else if (result.status === "rejected") {
      logger.warn({ source: sourceName, reason: result.reason }, "Scraper fetch rejected");
    } else if (result.status === "fulfilled" && result.value.length === 0) {
      logger.info({ source: sourceName }, "Scraper returned 0 jobs (blocked or no results)");
    }
  });

  // Fall back to mock data if all live sources returned nothing
  if (allJobs.length === 0) {
    const mockJobs = getMockJobs();
    allJobs.push(...mockJobs);
    activeSources.push("mock");
    logger.info({ count: mockJobs.length }, "All live sources empty — using mock data fallback");
  }

  const totalFetched = allJobs.length;

  // Deduplicate then insert
  const newJobs = await deduplicateJobs(allJobs);

  if (newJobs.length > 0) {
    await db.insert(jobsTable).values(newJobs);
    logger.info({ newJobs: newJobs.length, totalFetched, timestamp: new Date().toISOString() }, "Ingestion complete");
  } else {
    logger.info({ totalFetched }, "Ingestion complete — no new jobs");
  }

  return { newJobs: newJobs.length, totalFetched, sources: activeSources };
}
