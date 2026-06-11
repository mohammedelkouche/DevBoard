import { Router, type IRouter } from "express";
import { db, jobsTable } from "@workspace/db";
import { ilike, and, sql, desc, eq, inArray, or, gte } from "drizzle-orm";
import {
  ListJobsQueryParams,
  GetJobParams,
  ListJobsResponse,
  GetJobResponse,
  GetJobStatsResponse,
  GetRecentJobsResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

/**
 * GET /jobs
 * Returns a paginated, filtered list of jobs.
 * Supports OR multi-select for level/type/country (comma-separated),
 * stack array overlap (&&), postedWithin date filter, and keyword search.
 */
router.get("/jobs", async (req, res): Promise<void> => {
  const parsed = ListJobsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { country, stack, level, type, search, postedWithin, page = 1, limit = 20 } = parsed.data;
  const offset = (page - 1) * limit;

  const conditions = [];

  // country: comma-separated → OR ilike (partial match per value)
  if (country) {
    const countryList = country.split(",").map((s) => s.trim()).filter(Boolean);
    if (countryList.length === 1) {
      conditions.push(ilike(jobsTable.country, `%${countryList[0]}%`));
    } else if (countryList.length > 1) {
      conditions.push(or(...countryList.map((c) => ilike(jobsTable.country, `%${c}%`)))!);
    }
  }

  // level: comma-separated → OR exact match via inArray
  if (level) {
    const levelList = level.split(",").map((s) => s.trim()).filter(Boolean);
    if (levelList.length > 0) {
      conditions.push(inArray(jobsTable.level, levelList));
    }
  }

  // type: comma-separated → OR exact match via inArray
  if (type) {
    const typeList = type.split(",").map((s) => s.trim()).filter(Boolean);
    if (typeList.length > 0) {
      conditions.push(inArray(jobsTable.type, typeList));
    }
  }

  // search: ILIKE across title, company, description
  if (search) {
    conditions.push(
      sql`(${jobsTable.title} ILIKE ${`%${search}%`} OR ${jobsTable.company} ILIKE ${`%${search}%`} OR ${jobsTable.description} ILIKE ${`%${search}%`})`
    );
  }

  // stack: comma-separated → PostgreSQL array overlap (&&) — OR across all selected techs
  if (stack) {
    const stackList = stack.split(",").map((s) => s.trim()).filter(Boolean);
    if (stackList.length > 0) {
      const stackArray = `{${stackList.map((s) => `"${s}"`).join(",")}}`;
      conditions.push(sql`${jobsTable.stack} && ${stackArray}::text[]`);
    }
  }

  // postedWithin: OR across both timestamps so the filter is inclusive:
  //   createdAt >= cutoff  → jobs WE ingested recently (even if originally posted weeks ago on the source)
  //   postedAt  >= cutoff  → jobs the SOURCE site posted recently (even if we ingested them a while ago)
  // Either being fresh is enough to show the job.
  if (postedWithin && postedWithin > 0) {
    const cutoff = new Date(Date.now() - postedWithin * 24 * 60 * 60 * 1000);
    conditions.push(or(gte(jobsTable.createdAt, cutoff), gte(jobsTable.postedAt, cutoff))!);
  }

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult, jobs] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(jobsTable).where(where),
    db
      .select()
      .from(jobsTable)
      .where(where)
      .orderBy(desc(jobsTable.postedAt))
      .limit(limit)
      .offset(offset),
  ]);

  const total = Number(countResult[0]?.count ?? 0);
  const totalPages = Math.ceil(total / limit);

  res.json(
    ListJobsResponse.parse({
      jobs,
      total,
      page,
      limit,
      totalPages,
    })
  );
});

/**
 * GET /jobs/stats
 * Returns aggregated job counts grouped by country, level, type, and top stacks.
 * Must be defined BEFORE /jobs/:id to avoid route shadowing.
 */
router.get("/jobs/stats", async (_req, res): Promise<void> => {
  const [byCountry, byLevel, byType, byStackRaw, totalResult] = await Promise.all([
    db
      .select({ label: jobsTable.country, count: sql<number>`count(*)` })
      .from(jobsTable)
      .groupBy(jobsTable.country)
      .orderBy(desc(sql`count(*)`)),
    db
      .select({ label: jobsTable.level, count: sql<number>`count(*)` })
      .from(jobsTable)
      .groupBy(jobsTable.level)
      .orderBy(desc(sql`count(*)`)),
    db
      .select({ label: jobsTable.type, count: sql<number>`count(*)` })
      .from(jobsTable)
      .groupBy(jobsTable.type)
      .orderBy(desc(sql`count(*)`)),
    db.execute(sql`
      SELECT unnested_stack AS label, COUNT(*) AS count
      FROM jobs, unnest(stack) AS unnested_stack
      GROUP BY unnested_stack
      ORDER BY count DESC
      LIMIT 15
    `),
    db.select({ count: sql<number>`count(*)` }).from(jobsTable),
  ]);

  const byStack = (byStackRaw.rows as { label: string; count: string }[]).map((r) => ({
    label: r.label,
    count: Number(r.count),
  }));

  res.json(
    GetJobStatsResponse.parse({
      byCountry: byCountry.map((r) => ({ label: r.label, count: Number(r.count) })),
      byLevel: byLevel.map((r) => ({ label: r.label, count: Number(r.count) })),
      byType: byType.map((r) => ({ label: r.label, count: Number(r.count) })),
      byStack,
      total: Number(totalResult[0]?.count ?? 0),
    })
  );
});

/**
 * GET /jobs/recent
 * Returns the 6 most recently posted jobs for homepage highlights.
 * Must be defined BEFORE /jobs/:id to avoid route shadowing.
 */
router.get("/jobs/recent", async (_req, res): Promise<void> => {
  const jobs = await db
    .select()
    .from(jobsTable)
    .orderBy(desc(jobsTable.postedAt))
    .limit(6);

  res.json(GetRecentJobsResponse.parse(jobs));
});

/**
 * GET /jobs/:id
 * Returns a single job by its numeric ID.
 */
router.get("/jobs/:id", async (req, res): Promise<void> => {
  const params = GetJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid job ID" });
    return;
  }

  const [job] = await db
    .select()
    .from(jobsTable)
    .where(eq(jobsTable.id, params.data.id))
    .limit(1);

  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(GetJobResponse.parse(job));
});

export default router;
