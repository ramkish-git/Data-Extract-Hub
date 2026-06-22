import { Router, type IRouter } from "express";
import { desc, eq, gte } from "drizzle-orm";
import { db, extractsTable, extractRunsTable, connectionsTable } from "@workspace/db";
import {
  GetDashboardSummaryResponse,
  GetRecentActivityResponse,
} from "@workspace/api-zod";
import { DOMAINS } from "../lib/catalog";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const extracts = await db.select().from(extractsTable);
  const connections = await db.select().from(connectionsTable);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const runsToday = await db
    .select()
    .from(extractRunsTable)
    .where(gte(extractRunsTable.startedAt, startOfToday));
  const allRuns = await db.select().from(extractRunsTable);

  const activeSchedules = extracts.filter(
    (e) => e.schedule && e.schedule.enabled,
  ).length;
  const totalRowsDelivered = allRuns.reduce(
    (sum, r) => sum + (r.rowCount ?? 0),
    0,
  );
  const succeeded = allRuns.filter((r) => r.status === "succeeded").length;
  const successRate =
    allRuns.length > 0 ? Math.round((succeeded / allRuns.length) * 100) : 100;

  const domainBreakdown = DOMAINS.map((d) => ({
    domain: d.name,
    label: d.label,
    count: extracts.filter((e) => (e.domains ?? []).includes(d.name)).length,
    color: d.color,
  }));

  const statuses = ["draft", "active", "paused"];
  const statusBreakdown = statuses.map((s) => ({
    status: s,
    count: extracts.filter((e) => e.status === s).length,
  }));

  res.json(
    GetDashboardSummaryResponse.parse({
      totalExtracts: extracts.length,
      activeSchedules,
      runsToday: runsToday.length,
      totalRowsDelivered,
      connectionCount: connections.length,
      successRate,
      domainBreakdown,
      statusBreakdown,
    }),
  );
});

router.get("/dashboard/activity", async (_req, res): Promise<void> => {
  const runs = await db
    .select()
    .from(extractRunsTable)
    .orderBy(desc(extractRunsTable.startedAt))
    .limit(15);

  const extracts = await db.select().from(extractsTable);
  const nameById = new Map(extracts.map((e) => [e.id, e.name]));

  res.json(
    GetRecentActivityResponse.parse(
      runs.map((r) => ({
        id: r.id,
        extractId: r.extractId,
        extractName: nameById.get(r.extractId) ?? "Unknown extract",
        status: r.status,
        timestamp: r.startedAt.toISOString(),
        rowCount: r.rowCount ?? 0,
        triggeredBy: r.triggeredBy,
      })),
    ),
  );
});

export default router;
