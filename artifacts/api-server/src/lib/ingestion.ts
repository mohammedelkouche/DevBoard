import { db, jobsTable } from "@workspace/db";
import { and, eq } from "drizzle-orm";
import { logger } from "./logger";
import type { InsertJob } from "@workspace/db";

// ─── Mock data source ────────────────────────────────────────────────────────

/**
 * Returns 20 realistic mock software engineering job listings.
 * Used as a fallback when live API sources are unavailable.
 * Covers a variety of countries, stacks, levels, and job types.
 */
function getMockJobs(): InsertJob[] {
  const now = new Date();
  const daysAgo = (d: number) => new Date(now.getTime() - d * 86400000);

  return [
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
      description: "<p>Doctolib is looking for a backend engineer to help scale our healthcare platform. You'll work on APIs serving millions of patients and healthcare professionals.</p><p>Strong Python skills and experience with high-traffic systems required.</p>",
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
      title: "Junior Frontend Engineer",
      company: "IntelliSoft",
      location: "Casablanca, Morocco",
      country: "Morocco",
      stack: ["Vue.js", "JavaScript", "Sass", "REST"],
      level: "Junior",
      type: "Full-time",
      description: "<p>Great opportunity for a junior developer to join a growing tech company in Casablanca. You'll build client-facing web apps and learn best practices from an experienced team.</p>",
      applyUrl: "https://intellisoft.io/careers",
      source: "mock",
      postedAt: daysAgo(6),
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
      title: "Junior Backend Developer",
      company: "CBI Morocco",
      location: "Rabat, Morocco",
      country: "Morocco",
      stack: ["Node.js", "Express", "MongoDB", "Docker"],
      level: "Junior",
      type: "Full-time",
      description: "<p>CBI Morocco is looking for a motivated junior backend developer to join our fintech team. You'll build RESTful APIs, work with MongoDB, and learn production-grade Node.js development.</p>",
      applyUrl: "https://cbi.ma/careers",
      source: "mock",
      postedAt: daysAgo(3),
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
 * @param job - Raw job object from Remotive API
 * @returns Normalized InsertJob ready for DB insertion
 */
function normalizeRemotiveJob(job: RemotiveJob): InsertJob {
  // Infer country from location field
  const locationLower = job.candidate_required_location.toLowerCase();
  let country = "Remote";
  if (locationLower.includes("usa") || locationLower.includes("united states")) country = "USA";
  else if (locationLower.includes("canada")) country = "Canada";
  else if (locationLower.includes("france")) country = "France";
  else if (locationLower.includes("belgium")) country = "Belgium";
  else if (locationLower.includes("morocco")) country = "Morocco";
  else if (locationLower.includes("europe")) country = "Europe";

  // Infer level from title
  const titleLower = job.title.toLowerCase();
  let level = "Mid";
  if (titleLower.includes("junior") || titleLower.includes("jr")) level = "Junior";
  else if (titleLower.includes("senior") || titleLower.includes("sr")) level = "Senior";
  else if (titleLower.includes("lead") || titleLower.includes("principal") || titleLower.includes("staff")) level = "Lead";

  // Map Remotive job type
  let type = "Remote";
  if (job.job_type === "full_time") type = "Full-time";
  else if (job.job_type === "contract") type = "Contract";
  else if (job.job_type === "freelance") type = "Freelance";

  // Use tags as stack, limit to 6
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
 * Returns empty array on failure so mock data fallback is used.
 * @returns Array of normalized InsertJob objects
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
    logger.warn({ err }, "Failed to fetch from Remotive API, using mock data");
    return [];
  }
}

// ─── Deduplication ───────────────────────────────────────────────────────────

/**
 * Deduplicates a list of jobs against existing DB records.
 * Uses (title + company) as the unique key to identify duplicates.
 * @param jobs - Incoming jobs to check
 * @returns Jobs that are not already in the database
 */
async function deduplicateJobs(jobs: InsertJob[]): Promise<InsertJob[]> {
  const uniqueJobs: InsertJob[] = [];
  for (const job of jobs) {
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

// ─── Main ingestion function ──────────────────────────────────────────────────

/**
 * Runs the full job ingestion pipeline:
 * 1. Fetches jobs from Remotive API
 * 2. Falls back to mock data if Remotive is unavailable
 * 3. Deduplicates against existing DB records
 * 4. Inserts new jobs into the database
 *
 * @returns Summary with counts of new and total fetched jobs
 */
export async function runIngestion(): Promise<{
  newJobs: number;
  totalFetched: number;
  sources: string[];
}> {
  logger.info("Ingestion started");

  const sources: string[] = [];
  let allJobs: InsertJob[] = [];

  // Try Remotive first
  const remotiveJobs = await fetchRemotiveJobs();
  if (remotiveJobs.length > 0) {
    allJobs.push(...remotiveJobs);
    sources.push("remotive");
    logger.info({ count: remotiveJobs.length }, "Fetched jobs from Remotive");
  } else {
    // Fall back to mock data
    const mockJobs = getMockJobs();
    allJobs.push(...mockJobs);
    sources.push("mock");
    logger.info({ count: mockJobs.length }, "Using mock data as fallback");
  }

  const totalFetched = allJobs.length;

  // Deduplicate before inserting
  const newJobs = await deduplicateJobs(allJobs);

  if (newJobs.length > 0) {
    await db.insert(jobsTable).values(newJobs);
    logger.info({ newJobs: newJobs.length, timestamp: new Date().toISOString() }, "Ingestion complete");
  } else {
    logger.info("Ingestion complete — no new jobs found");
  }

  return { newJobs: newJobs.length, totalFetched, sources };
}
