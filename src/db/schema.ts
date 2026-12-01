import {
  uniqueIndex,
  index,
  primaryKey,
  integer,
  sqliteTable,
  text,
} from "drizzle-orm/sqlite-core";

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
  sink: text().notNull().default("telegram"),
  address: text(),
  account: text(),
  remoteId: text("remote_id"),
  replyId: integer("reply_id").references(() => feedReplies.id),
  rootDelivery: text("root_delivery"),
  body: text(),
  state: text(),
  tries: integer().default(0),
  due: integer(),
  detail: text(),
});

export const channels = sqliteTable("channels", {
  name: text().primaryKey(),
  sink: text({ enum: ["telegram", "webhook"] }).notNull(),
  address: text().notNull(),
  minUrgency: text("min_urgency", { enum: urgencies }),
});

export const feedReplies = sqliteTable(
  "feed_replies",
  {
    id: integer().primaryKey(),
    feedItemId: integer("feed_item_id")
      .notNull()
      .references(() => activity.id),
    text: text().notNull(),
    created_at: text(),
    author: text().notNull(),
    source: text().notNull(),
    account: text(),
    address: text(),
    remoteId: text("remote_id"),
  },
  (table) => [
    index("feed_replies_thread").on(table.feedItemId, table.id),
    uniqueIndex("feed_replies_receipt").on(
      table.source,
      table.account,
      table.address,
      table.remoteId,
    ),
  ],
);
