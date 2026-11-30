import { index, primaryKey, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const urgencies = ["low", "normal", "high", "critical"] as const;

export const activity = sqliteTable(
  "activity",
  {
    id: integer().primaryKey(),
    project: text().notNull(),
    urgency: text({ enum: urgencies }).notNull().default("normal"),
    created_at: text().notNull(),
    text: text().notNull(),
  },
  (table) => [index("activity_project_id").on(table.project, table.id)],
);

export const wakes = sqliteTable(
  "wakes",
  {
    id: text().primaryKey(),
    dir: text().notNull(),
    at: integer().notNull(),
    deadline: integer().notNull(),
    note: text().notNull(),
    state: text().notNull(),
    detail: text(),
    reviewed: integer().default(0),
    rule: text(),
    attempts: integer().default(0),
    retry_at: integer().default(0),
  },
  (table) => [index("wake_state").on(table.state, table.at)],
);

export const rules = sqliteTable(
  "rules",
  {
    dir: text(),
    name: text(),
    spec: text().notNull(),
    due: integer().notNull(),
  },
  (table) => [primaryKey({ columns: [table.dir, table.name] })],
);

export const notificationOutbox = sqliteTable("deliveries", {
  id: text().primaryKey(),
  dir: text(),
  feedItemId: integer("feed_item_id").references(() => activity.id),
  recipient: text(),
  body: text(),
  state: text(),
  tries: integer().default(0),
  due: integer(),
  detail: text(),
});

export const subscriptions = sqliteTable(
  "subscriptions",
  {
    dir: text().notNull(),
    recipient: text().notNull(),
    minUrgency: text("min_urgency", { enum: [...urgencies, "off"] }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.dir, table.recipient] })],
);
