import { z } from "zod";
import { createInsertSchema } from "drizzle-zod";
import { wakes } from "../db/schema.ts";

export const wakeInput = createInsertSchema(wakes, { note: (field) => field.trim().min(1) })
  .pick({ note: true })
  .extend({
    at: z.iso.datetime({ offset: true }).optional(),
    after: z.string().optional(),
    tolerance: z.string().default("1m"),
  });
