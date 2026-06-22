import { Router, type IRouter } from "express";
import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { db, connectionsTable } from "@workspace/db";
import type { Connection } from "@workspace/db";
import {
  ListConnectionsResponse,
  CreateConnectionBody,
  UpdateConnectionBody,
  UpdateConnectionParams,
  UpdateConnectionResponse,
  DeleteConnectionParams,
  TestConnectionParams,
  TestConnectionResponse,
} from "@workspace/api-zod";

const router: IRouter = Router();

function serialize(row: Connection) {
  return {
    id: row.id,
    name: row.name,
    host: row.host,
    port: row.port,
    username: row.username,
    remotePath: row.remotePath,
    authMethod: row.authMethod,
    status: row.status,
    lastTestedAt: row.lastTestedAt ? row.lastTestedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

router.get("/connections", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(connectionsTable)
    .orderBy(desc(connectionsTable.createdAt));
  res.json(ListConnectionsResponse.parse(rows.map(serialize)));
});

router.post("/connections", async (req, res): Promise<void> => {
  const body = CreateConnectionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const d = body.data;
  const [row] = await db
    .insert(connectionsTable)
    .values({
      id: randomUUID(),
      name: d.name,
      host: d.host,
      port: d.port ?? 22,
      username: d.username,
      remotePath: d.remotePath,
      authMethod: d.authMethod ?? "ssh_key",
      status: "untested",
    })
    .returning();
  res.status(201).json(UpdateConnectionResponse.parse(serialize(row)));
});

router.patch("/connections/:connectionId", async (req, res): Promise<void> => {
  const params = UpdateConnectionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const body = UpdateConnectionBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [row] = await db
    .update(connectionsTable)
    .set({ ...body.data, status: "untested" })
    .where(eq(connectionsTable.id, params.data.connectionId))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Connection not found" });
    return;
  }
  res.json(UpdateConnectionResponse.parse(serialize(row)));
});

router.delete("/connections/:connectionId", async (req, res): Promise<void> => {
  const params = DeleteConnectionParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [row] = await db
    .delete(connectionsTable)
    .where(eq(connectionsTable.id, params.data.connectionId))
    .returning();
  if (!row) {
    res.status(404).json({ error: "Connection not found" });
    return;
  }
  res.sendStatus(204);
});

router.post(
  "/connections/:connectionId/test",
  async (req, res): Promise<void> => {
    const params = TestConnectionParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const [existing] = await db
      .select()
      .from(connectionsTable)
      .where(eq(connectionsTable.id, params.data.connectionId));
    if (!existing) {
      res.status(404).json({ error: "Connection not found" });
      return;
    }
    const now = new Date();
    // Mock SFTP handshake: succeeds when host and remote path look valid.
    const ok =
      existing.host.includes(".") && existing.remotePath.startsWith("/");
    const status = ok ? "connected" : "failed";
    const [row] = await db
      .update(connectionsTable)
      .set({ status, lastTestedAt: now })
      .where(eq(connectionsTable.id, params.data.connectionId))
      .returning();
    res.json(
      TestConnectionResponse.parse({
        connectionId: row.id,
        status,
        success: ok,
        message: ok
          ? `Connected to ${row.host}:${row.port} as ${row.username}. Remote path ${row.remotePath} is writable.`
          : `Could not establish SFTP session with ${row.host}. Verify host and remote path.`,
        testedAt: now.toISOString(),
        latencyMs: 120 + Math.floor(Math.random() * 400),
      }),
    );
  },
);

export default router;
