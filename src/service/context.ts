import { initTRPC } from "@trpc/server";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { existsSync, realpathSync } from "node:fs";
import { catalog } from "../projects.ts";
import type { createScheduler } from "../scheduling/scheduler.ts";

type Scheduler = ReturnType<typeof createScheduler>;
export type ServiceContext = {
  db: BunSQLiteDatabase;
  project: string;
  scheduler: Scheduler;
  apply: Scheduler["apply"];
  stop: () => void;
};

export const t = initTRPC.context<ServiceContext>().create();
export async function registeredProject(project: string) {
  const paths = await catalog();
  const dir = realpathSync(project);
  const entry = [...paths].find(([, path]) => existsSync(path) && realpathSync(path) === dir);
  if (!entry) throw new Error("Run this command in a registered project directory.");
  return { dir, paths, name: entry[0] };
}

export const projectProcedure = t.procedure.use(async ({ ctx, next }) => {
  return next({ ctx: await registeredProject(ctx.project) });
});
