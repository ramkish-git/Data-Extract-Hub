import { Router, type IRouter } from "express";
import { randomUUID } from "node:crypto";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db, extractsTable, extractRunsTable } from "@workspace/db";
import {
  ListExtractsResponse,
  ListExtractsQueryParams,
  CreateExtractBody,
  GetExtractResponse,
  GetExtractParams,
  UpdateExtractBody,
  UpdateExtractParams,
  DeleteExtractParams,
  PreviewExtractParams,
  PreviewExtractResponse,
  RunExtractParams,
  ListRunsParams,
  ListRunsResponse,
  SetScheduleBody,
  SetScheduleParams,
  SetScheduleResponse,
} from "@workspace/api-zod";
import type { Extract } from "@workspace/db";
import { buildSql, buildPreviewRows } from "../lib/extractSql";

const router: IRouter = Router();

function serialize(row: Extract) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    status: row.status,
    domains: row.domains ?? [],
    tables: row.tables ?? [],
    columns: row.columns ?? [],
    joins: row.joins ?? [],
    ruleGroups: row.ruleGroups ?? [],
    schedule: row.schedule ?? null,
    delivery: row.delivery ?? null,
    owner: row.owner,
    lastRunStatus: row.lastRunStatus,
    lastRunAt: row.lastRunAt ? row.lastRunAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get("/extracts", async (req, res): Promise<void> => {
  const q = ListExtractsQueryParams.safeParse(req.query);
  if (!q.success) {
    res.status(400).json({ error: q.error.message });
    return;
  }
  const filters = [];
  if (q.data.status) filters.push(eq(extractsTable.status, q.data.status));
  if (q.data.search) {
    filters.push(
      or(
        ilike(extractsTable.name, `%${q.data.search}%`),
        ilike(extractsTable.description, `%${q.data.search}%`),
      ),
    );
  }
  const rows = await db
    .select()
    .from(extractsTable)
    .where(filters.length ? and(...filters) : undefined)
    .orderBy(desc(extractsTable.updatedAt));
  res.json(ListExtractsResponse.parse(rows.map(serialize)));
});

router.post("/extracts", async (req, res): Promise<void> => {
  const body = CreateExtractBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const d = body.data;
  const [row] = await db
    .insert(extractsTable)
    .values({
      id: randomUUID(),
      name: d.name,
      description: d.description ?? "",
      status: "draft",
      domains: d.domains ?? [],
      tables: d.tables ?? [],
      columns: d.columns ?? [],
      joins: d.joins ?? [],
      ruleGroups: d.ruleGroups ?? [],
      delivery: d.delivery ?? null,
    })
    .returning();
  res.status(201).json(GetExtractResponse.parse(serialize(row)));
});

router.get("/extracts/:extractId", async (req, res): Promise<void> => {
  const params = GetExtractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(extractsTable)
    .where(eq(extractsTable.id, params.data.extractId));
  if (!row) {
    res.status(404).json({ error: "Extract not found" });
    return;
  }
  res.json(GetExtractResponse.parse(serialize(row)));
});

router.patch("/extracts/:extractId", async (req, res): Promise<void> => {
  const params = UpdateExtractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateExtractBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [row] = await db
    .update(extractsTable)
    .set(body.data)
    .where(eq(extractsTable.id, params.data.extractId))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Extract not found" });
    return;
  }
  res.json(GetExtractResponse.parse(serialize(row)));
});

router.delete("/extracts/:extractId", async (req, res): Promise<void> => {
  const params = DeleteExtractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db
    .delete(extractRunsTable)
    .where(eq(extractRunsTable.extractId, params.data.extractId));
  const [row] = await db
    .delete(extractsTable)
    .where(eq(extractsTable.id, params.data.extractId))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Extract not found" });
    return;
  }
  res.sendStatus(204);
});

router.get("/extracts/:extractId/preview", async (req, res): Promise<void> => {
  const params = PreviewExtractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .select()
    .from(extractsTable)
    .where(eq(extractsTable.id, params.data.extractId));
  if (!row) {
    res.status(404).json({ error: "Extract not found" });
    return;
  }
  const sql = buildSql(row);
  const { columns, rows } = buildPreviewRows(row);
  res.json(
    PreviewExtractResponse.parse({
      sql,
      columns,
      rows,
      rowCount: rows.length,
    }),
  );
});

router.post("/extracts/:extractId/run", async (req, res): Promise<void> => {
  const params = RunExtractParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [extract] = await db
    .select()
    .from(extractsTable)
    .where(eq(extractsTable.id, params.data.extractId));
  if (!extract) {
    res.status(404).json({ error: "Extract not found" });
    return;
  }

  const now = new Date();
  const rowCount = 5000 + Math.floor(Math.random() * 2000000);
  const fileSizeBytes = rowCount * (80 + Math.floor(Math.random() * 200));
  const durationMs = 4000 + Math.floor(Math.random() * 40000);
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "/");
  const adlsPath =
    extract.delivery?.adlsPath ??
    `abfss://extracts@amerihealthadls.dfs.core.windows.net/${datePart}/${extract.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")}.parquet`;
  const sftpDelivered = Boolean(extract.delivery?.connectionId);

  const [run] = await db
    .insert(extractRunsTable)
    .values({
      id: randomUUID(),
      extractId: extract.id,
      status: "succeeded",
      startedAt: now,
      finishedAt: new Date(now.getTime() + durationMs),
      rowCount,
      fileSizeBytes,
      adlsPath,
      sftpDelivered,
      triggeredBy: "manual",
      durationMs,
      message: sftpDelivered
        ? "Extract generated and delivered to ADLS and SFTP target."
        : "Extract generated and saved to ADLS.",
    })
    .returning();

  await db
    .update(extractsTable)
    .set({ lastRunStatus: "succeeded", lastRunAt: now, status: "active" })
    .where(eq(extractsTable.id, extract.id));

  res.status(201).json({
    id: run.id,
    extractId: run.extractId,
    status: run.status,
    startedAt: run.startedAt.toISOString(),
    finishedAt: run.finishedAt ? run.finishedAt.toISOString() : null,
    rowCount: run.rowCount,
    fileSizeBytes: run.fileSizeBytes,
    adlsPath: run.adlsPath,
    sftpDelivered: run.sftpDelivered,
    triggeredBy: run.triggeredBy,
    durationMs: run.durationMs,
    message: run.message,
  });
});

router.get("/extracts/:extractId/runs", async (req, res): Promise<void> => {
  const params = ListRunsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const rows = await db
    .select()
    .from(extractRunsTable)
    .where(eq(extractRunsTable.extractId, params.data.extractId))
    .orderBy(desc(extractRunsTable.startedAt));
  res.json(
    ListRunsResponse.parse(
      rows.map((r) => ({
        id: r.id,
        extractId: r.extractId,
        status: r.status,
        startedAt: r.startedAt.toISOString(),
        finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
        rowCount: r.rowCount,
        fileSizeBytes: r.fileSizeBytes,
        adlsPath: r.adlsPath,
        sftpDelivered: r.sftpDelivered,
        triggeredBy: r.triggeredBy,
        durationMs: r.durationMs,
        message: r.message,
      })),
    ),
  );
});

router.put("/extracts/:extractId/schedule", async (req, res): Promise<void> => {
  const params = SetScheduleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = SetScheduleBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [existing] = await db
    .select()
    .from(extractsTable)
    .where(eq(extractsTable.id, params.data.extractId));
  if (!existing) {
    res.status(404).json({ error: "Extract not found" });
    return;
  }
  // Pushing to Tidal (mock): allocate a stable Tidal job id.
  const tidalJobId =
    existing.schedule?.tidalJobId ??
    `TIDAL-JOB-${Math.floor(100000 + Math.random() * 899999)}`;
  const schedule = {
    frequency: body.data.frequency,
    time: body.data.time ?? null,
    dayOfWeek: body.data.dayOfWeek ?? null,
    cron: body.data.cron ?? null,
    enabled: body.data.enabled,
    tidalJobId,
  };
  const [row] = await db
    .update(extractsTable)
    .set({ schedule })
    .where(eq(extractsTable.id, params.data.extractId))
    .returning();
  res.json(SetScheduleResponse.parse(serialize(row)));
});

export default router;
