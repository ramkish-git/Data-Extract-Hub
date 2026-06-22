import { pgTable, text, integer, timestamp } from "drizzle-orm/pg-core";

export const connectionsTable = pgTable("connections", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  host: text("host").notNull(),
  port: integer("port").notNull().default(22),
  username: text("username").notNull(),
  remotePath: text("remote_path").notNull(),
  authMethod: text("auth_method").notNull().default("ssh_key"),
  status: text("status").notNull().default("untested"),
  lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Connection = typeof connectionsTable.$inferSelect;
export type InsertConnection = typeof connectionsTable.$inferInsert;
