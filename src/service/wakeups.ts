import { and, asc, desc, eq, sql } from "drizzle-orm";
import { createSelectSchema } from "drizzle-zod";
import { z } from "zod";
import { wakes } from "../db/schema.ts";
import { wakeInput } from "../scheduling/wake.ts";
import { projectProcedure, t } from "./context.ts";
import { wakeIds } from "./inputs.ts";

// Older SQLite tables permit NULL here. The public protocol requires numeric counters.
const counter = z.unknown().pipe(z.number());
const wakeRows = createSelectSchema(wakes, {
  reviewed: counter,
  attempts: counter,
  retry_at: counter,
}).array();

export const wakeupRouter = t.router({
  schedule: projectProcedure
    .input(wakeInput)
    .mutation(({ ctx, input }) => ctx.scheduler.scheduleWake(ctx.dir, input)),
  list: projectProcedure
    .output(wakeRows)
    .query(({ ctx }) =>
      ctx.db.select().from(wakes).where(eq(wakes.dir, ctx.dir)).orderBy(desc(wakes.at)).all(),
    ),
  missed: projectProcedure.output(wakeRows).query(({ ctx }) =>
    ctx.db
      .select()
      .from(wakes)
      .where(and(eq(wakes.dir, ctx.dir), eq(wakes.state, "missed"), eq(wakes.reviewed, 0)))
      .orderBy(asc(wakes.at))
      .all(),
  ),
  acknowledge: projectProcedure.input(wakeIds).mutation(({ ctx, input }) => ({
    changed: ctx.db
      .update(wakes)
      .set({ reviewed: 1 })
      .where(
        and(
          eq(wakes.dir, ctx.dir),
          eq(wakes.state, "missed"),
          eq(wakes.reviewed, 0),
          sql`${wakes.id} IN (SELECT value FROM json_each(${JSON.stringify(input.ids)}))`,
        ),
      )
      .returning({ id: wakes.id })
      .all().length,
  })),
  cancel: projectProcedure.input(wakeIds).mutation(({ ctx, input }) => ({
    changed: ctx.db
      .update(wakes)
      .set({ state: "cancelled" })
      .where(
        and(
          eq(wakes.dir, ctx.dir),
          eq(wakes.state, "pending"),
          sql`${wakes.id} IN (SELECT value FROM json_each(${JSON.stringify(input.ids)}))`,
        ),
      )
      .returning({ id: wakes.id })
      .all().length,
  })),
});
