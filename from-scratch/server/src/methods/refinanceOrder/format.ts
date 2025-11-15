import { z } from "zod";

// Define the complete output schema
// Each key must match at least one prompt key.
export const refinanceOrderReportFormatKey = "refinanceOrderReport";
export const refinanceOrderReportSchema = z.object({
  meta: z.object({
    title: z.string(),
    location: z.string(),
  }),
  names: z.object({
    order: z.string(),
    report: z.string(),
    deed: z.string(),
    analysis: z.object({
      result: z.string(),
      reason: z.string(),
    }),
  }),
  addresses: z.object({
    order: z.string(),
    report: z.string(),
    deed: z.string(),
    analysis: z.object({
      result: z.string(),
      reason: z.string(),
    }),
  }),
  counties: z.object({
    order: z.string(),
    report: z.string(),
    deed: z.string(),
    analysis: z.object({
      result: z.string(),
      reason: z.string(),
    }),
  }),
  legal_description: z.object({
    report: z.string(),
    deed: z.string(),
    analysis: z.object({
      result: z.string(),
      reason: z.string(),
    }),
  }),
  current_deed: z.object({
    deed_history: z.object({
      recipient: z.string(),
      grantor: z.string(),
      date: z.string(),
      book_page: z.string(),
    }),
    deed: z.object({
      recipient: z.string(),
      grantor: z.string(),
      date: z.string(),
      book_page: z.string(),
    }),
    analysis: z.object({
      result: z.string(),
      reason: z.string(),
    }),
  }),
  judgements: z.object({
    analysis: z.object({
      result: z.string(),
      reason: z.string(),
    }),
  }),
});

