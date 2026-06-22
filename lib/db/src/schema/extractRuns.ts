import { pgTable, text, integer, boolean, timestamp } from "drizzle-orm/pg-core";

export const extractRunsTable = pgTable("extract_runs", {
  id: text("id").primaryKey(),
  extractId: text("extract_id").notNull(),
  status: text("status").notNull().default("running"),
  startedAt: timestamp("started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  rowCount: integer("row_count").notNull().default(0),
  fileSizeBytes: integer("file_size_bytes"),
  adlsPath: text("adls_path"),
  sftpDelivered: boolean("sftp_delivered").notNull().default(false),
  triggeredBy: text("triggered_by").notNull().default("manual"),
  durationMs: integer("duration_ms"),
  message: text("message"),
});

export type ExtractRun = typeof extractRunsTable.$inferSelect;
export type InsertExtractRun = typeof extractRunsTable.$inferInsert;
