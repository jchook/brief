import { z } from "zod";
import { count, eq } from "drizzle-orm";
import { existsSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { wakes } from "../db/schema.ts";
import { home } from "../projects.ts";
import { next, projectSettings, schedule, serialize } from "../scheduling/schedule.ts";
import { wakeupRouter } from "./wakeups.ts";
import { projectProcedure, t } from "./context.ts";
import { channelRouter } from "./channels.ts";
import { replyRouter, threadRouter } from "./threads.ts";
import { feedRouter } from "./feed.ts";

const scheduleRows = schedule.extend({ next: z.string() }).array();

export const router = t.router({
  threads: threadRouter,
  replies: replyRouter,
  feedItems: feedRouter,
  channels: channelRouter,
  daemon: t.router({
    status: t.procedure.query(({ ctx }) => ({
      pid: process.pid,
      home,
      log: join(home, "serve.log"),
      running: ctx.db.select({ n: count() }).from(wakes).where(eq(wakes.state, "running")).get()!.n,
    })),
    stop: t.procedure.mutation(({ ctx }) => {
      ctx.stop();
      return { stopping: true as const };
    }),
  }),
  projects: t.router({
    list: projectProcedure.query(({ ctx }) => {
      const records = [];
      for (const [name, path] of ctx.paths) {
        if (!existsSync(path)) continue;
        let description = "";
        try {
          description = projectSettings(path).feed?.description ?? "";
        } catch (error) {
          console.error(path, error);
        }
        records.push({ name, description, path });
      }
      return records.sort((a, b) => a.name.localeCompare(b.name));
    }),
  }),
  schedules: t.router({
    reload: projectProcedure
      .output(scheduleRows)
      .mutation(({ ctx }) => ctx.apply(ctx.dir, projectSettings(ctx.dir).schedule)),
    set: projectProcedure
      .input(schedule)
      .output(scheduleRows)
      .mutation(({ ctx, input }) => {
        next(input, Date.now());
        const { schedule: specs, ...options } = projectSettings(ctx.dir);
        const updated = [...specs.filter((s) => s.name !== input.name), input];
        const file = join(ctx.dir, "brief.toml");
        const tmp = file + "." + crypto.randomUUID();
        writeFileSync(tmp, serialize(updated, options), { flag: "wx" });
        renameSync(tmp, file);
        return ctx.apply(ctx.dir, updated);
      }),
  }),
  wakeups: wakeupRouter,
});
