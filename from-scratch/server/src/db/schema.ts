import {
  pgTable,
  serial,
  varchar,
  integer,
  timestamp,
  text,
  pgEnum,
  boolean,
} from "drizzle-orm/pg-core";
import { formatKeys } from "../methods/formats";

export const artifacts = pgTable("artifacts", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  orderId: integer()
    .references(() => orders.id),
  examinationId: integer()
    .references(() => examinations.id)
    .notNull(),
  formatKey: varchar({ enum: [formatKeys[0], ...formatKeys.slice(1)], length: 255 }).notNull(),
  path: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});

// Orders
export const orders = pgTable("orders", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: varchar({ length: 255 }).notNull(),
  description: varchar({ length: 255 }).notNull(),
  location: varchar({ length: 127 }).notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});

export const examinationStatus = pgEnum("examination_status", [
  "created",
  "queued",
  "processing",
  "completed",
  "error",
]);

// Examinations
// Note: withTimezone means that the timestamp will be stored in UTC
export const examinations = pgTable("examinations", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  orderId: integer()
    .references(() => orders.id)
    .notNull(),
  // Method list can vary per tenant so we don't want to expose an enum here
  // even a varchar typecheck-only enum
  method: varchar({ length: 255 }).notNull(),
  status: examinationStatus("status").default("created").notNull(),
  statusMessage: text(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// Uploaded documents
export const storageType = pgEnum("storage_type", ["local", "s3"]);

export const documents = pgTable("documents", {
  id: serial("id").primaryKey(),
  orderId: integer()
    .references(() => orders.id)
    .notNull(),
  filename: varchar({ length: 255 }).notNull(),
  mimetype: varchar({ length: 127 }),
  size: integer(), // in bytes
  uploadedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  storagePath: varchar({ length: 2048 }).notNull(),
  storageType: storageType("storage_type").default("local").notNull(),
});

// Enums
export const interactionStatus = pgEnum("interaction_status", [
  "pending",
  "working",
  "success",
  "error",
]);

export const interactionModel = pgEnum("interaction_model", [
  "gemini-v2.0-flash",
  "chatgpt-v4.5",
]);

// AI interaction sessions (e.g. a single chat session with Gemini)
export const interactionSessions = pgTable("interaction_sessions", {
  id: serial("id").primaryKey(),
  examinationId: integer("examination_id")
    .references(() => examinations.id)
    .notNull(),
  model: interactionModel("model").default("chatgpt-v4.5").notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
});

export const interactions = pgTable("interactions", {
  id: serial("id").primaryKey(),
  interactionSessionId: integer("interaction_session_id")
    .references(() => interactionSessions.id)
    .notNull(),
  input: text("input").notNull(),
  output: text("output"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  stoppedAt: timestamp("stopped_at", { withTimezone: true }),
  status: interactionStatus("status").default("pending"),
});

export const users = pgTable("users", {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  email: varchar({ length: 255 }).notNull().unique(),
  passwordHash: text().notNull(),
  createdAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  lastLogin: timestamp({ withTimezone: true }),
  isActive: boolean().default(true).notNull(),
  isAdmin: boolean().default(false).notNull(),
  name: varchar({ length: 255 }),
});
