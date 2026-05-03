import { pgTable, text, integer, timestamp, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * Jobs table — stores aggregated software engineering job listings.
 * Each row represents a unique job from a specific source.
 * Deduplication is done at ingestion time by (title + company).
 */
export const jobsTable = pgTable("jobs", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  company: text("company").notNull(),
  location: text("location").notNull(),
  country: text("country").notNull(),
  /** Stored as JSON-encoded string array, e.g. '["React","Node.js"]' */
  stack: text("stack").array().notNull().default([]),
  level: text("level").notNull(),
  type: text("type").notNull(),
  description: text("description").notNull(),
  applyUrl: text("apply_url").notNull(),
  source: text("source").notNull(),
  postedAt: timestamp("posted_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertJobSchema = createInsertSchema(jobsTable).omit({
  id: true,
  createdAt: true,
});

export type InsertJob = z.infer<typeof insertJobSchema>;
export type Job = typeof jobsTable.$inferSelect;
