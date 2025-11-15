import { relations } from "drizzle-orm";
import { artifacts, documents, examinations, orders } from "./schema";

export const orderRelations = relations(orders, ({ many }) => ({
  examinations: many(examinations),
  documents: many(documents),
}));

export const documentRelations = relations(documents, ({ one }) => ({
  order: one(orders, {
    fields: [documents.orderId],
    references: [orders.id],
  }),
}));

export const examinationRelations = relations(examinations, ({ one, many }) => ({
  order: one(orders, {
    fields: [examinations.orderId],
    references: [orders.id],
  }),
  artifacts: many(artifacts),
}));

export const artifactRelations = relations(artifacts, ({ one }) => ({
  examination: one(examinations, {
    fields: [artifacts.examinationId],
    references: [examinations.id],
  }),
}));

