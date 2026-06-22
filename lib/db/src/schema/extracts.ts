import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";

export type ExtractColumn = {
  tableId: string;
  table: string;
  column: string;
  dataType: string;
  alias?: string | null;
};

export type Join = {
  leftTable: string;
  leftColumn: string;
  rightTable: string;
  rightColumn: string;
  joinType: string;
};

export type RuleCondition = {
  id: string;
  field: string;
  operator: string;
  value: string;
  dataType?: string | null;
};

export type RuleGroup = {
  id: string;
  logic: string;
  conditions: RuleCondition[];
  explanation?: string | null;
};

export type Schedule = {
  frequency: string;
  time?: string | null;
  dayOfWeek?: string | null;
  cron?: string | null;
  enabled: boolean;
  tidalJobId?: string | null;
};

export type Delivery = {
  format: string;
  adlsPath: string;
  connectionId?: string | null;
  sftpPath?: string | null;
};

export const extractsTable = pgTable("extracts", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("draft"),
  domains: jsonb("domains").$type<string[]>().notNull().default([]),
  tables: jsonb("tables").$type<string[]>().notNull().default([]),
  columns: jsonb("columns").$type<ExtractColumn[]>().notNull().default([]),
  joins: jsonb("joins").$type<Join[]>().notNull().default([]),
  ruleGroups: jsonb("rule_groups").$type<RuleGroup[]>().notNull().default([]),
  schedule: jsonb("schedule").$type<Schedule | null>(),
  delivery: jsonb("delivery").$type<Delivery | null>(),
  owner: text("owner").notNull().default("AmeriHealth Data Team"),
  lastRunStatus: text("last_run_status"),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export type Extract = typeof extractsTable.$inferSelect;
export type InsertExtract = typeof extractsTable.$inferInsert;
