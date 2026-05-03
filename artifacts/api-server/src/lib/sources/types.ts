import type { InsertJob } from "@workspace/db";

/**
 * Interface that every job source must implement.
 * Each source is responsible for fetching, parsing, and normalizing
 * job listings from a specific platform into the unified InsertJob format.
 */
export interface JobSource {
  /** Human-readable identifier for logging and attribution */
  name: string;
  /**
   * Fetch all available jobs from this source.
   * Must never throw — return [] on any failure.
   * @returns Array of normalized InsertJob objects ready for DB insertion
   */
  fetch(): Promise<InsertJob[]>;
}

/**
 * Infers the experience level from a job title string.
 * Falls back to "Mid" when no clear signal is found.
 * @param title - The raw job title text
 */
export function inferLevel(title: string): string {
  const t = title.toLowerCase();
  if (t.includes("junior") || t.includes("jr") || t.includes("débutant") || t.includes("stage") || t.includes("intern")) return "Junior";
  if (t.includes("senior") || t.includes("sr") || t.includes("confirmé") || t.includes("expérimenté")) return "Senior";
  if (t.includes("lead") || t.includes("principal") || t.includes("staff") || t.includes("architect") || t.includes("directeur")) return "Lead";
  return "Mid";
}

/**
 * Infers the job type from a raw contract type string.
 * Maps French and English contract labels to our standard type enum.
 * @param raw - Raw contract type text from the source
 */
export function inferType(raw: string): string {
  const t = raw.toLowerCase();
  if (t.includes("freelance") || t.includes("indépendant") || t.includes("mission")) return "Freelance";
  if (t.includes("contract") || t.includes("contrat") || t.includes("cdd")) return "Contract";
  if (t.includes("stage") || t.includes("intern")) return "Junior";
  return "Full-time";
}

/**
 * Extracts recognizable technology tags from a text blob (title + description).
 * Returns up to 6 matched tech names.
 * @param text - Any text to scan for tech keywords
 */
export function extractStack(text: string): string[] {
  const KNOWN_STACKS = [
    "React", "Vue.js", "Angular", "Next.js", "Nuxt.js",
    "Node.js", "Express", "NestJS", "Django", "Flask", "FastAPI",
    "Laravel", "Symfony", "Spring Boot", "Ruby on Rails",
    "Python", "JavaScript", "TypeScript", "PHP", "Java", "Go", "Rust", "C#", "C++", "Kotlin", "Swift",
    "Flutter", "React Native",
    "PostgreSQL", "MySQL", "MongoDB", "Redis", "Elasticsearch",
    "Docker", "Kubernetes", "AWS", "Azure", "GCP", "Terraform",
    "GraphQL", "REST", "DevOps", "Linux", "Git",
  ];
  const lower = text.toLowerCase();
  return KNOWN_STACKS.filter((t) => lower.includes(t.toLowerCase())).slice(0, 6);
}

/** Delay helper for retry logic */
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Number of retries before giving up on a fetch */
export const MAX_RETRIES = 2;

/** Delay in ms between retries */
export const RETRY_DELAY_MS = 3000;
