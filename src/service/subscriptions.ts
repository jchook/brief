import { eq } from "drizzle-orm";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { createInsertSchema } from "drizzle-zod";
import { realpathSync } from "node:fs";
import { z } from "zod";
import { subscriptions } from "../db/schema.ts";
import { catalog } from "../projects.ts";
import { registeredProject, t } from "./context.ts";

export function projectSubscriptions(db: BunSQLiteDatabase, dir: string) {
  const owners = z
    .array(z.string().min(1))
    .parse(JSON.parse(process.env.BRIEF_TELEGRAM_OWNERS || "{}")[dir] ?? []);
  const preferences = new Map(
    db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.dir, dir))
      .all()
      .map((row) => [row.recipient, row.minUrgency]),
  );
  return [...new Set(owners)].map((recipient) => ({
    recipient,
    minUrgency: preferences.get(recipient) ?? ("high" as const),
  }));
}

const scope = z.object({ project: z.string().min(1).optional() });
const scoped = t.procedure.input(scope.default({})).use(async ({ ctx, input, next }) => {
  if (input.project === undefined) return next({ ctx: await registeredProject(ctx.project) });
  const path = (await catalog()).get(input.project);
  if (!path) throw new Error("Unknown project.");
  const dir = realpathSync(path);
  return next({ ctx: { dir } });
});

export const subscriptionRouter = t.router({
  list: scoped.query(({ ctx }) => projectSubscriptions(ctx.db, ctx.dir)),
  set: scoped
    .input(
      createInsertSchema(subscriptions)
        .pick({ recipient: true, minUrgency: true })
        .partial({ recipient: true }),
    )
    .mutation(({ ctx, input }) => {
      const owners = projectSubscriptions(ctx.db, ctx.dir);
      const recipient = input.recipient ?? (owners.length === 1 ? owners[0].recipient : undefined);
      if (!recipient || !owners.some((owner) => owner.recipient === recipient))
        throw new Error("Choose a recipient configured in BRIEF_TELEGRAM_OWNERS for this project.");
      const { minUrgency } = input;
      ctx.db
        .insert(subscriptions)
        .values({ dir: ctx.dir, recipient, minUrgency })
        .onConflictDoUpdate({
          target: [subscriptions.dir, subscriptions.recipient],
          set: { minUrgency },
        })
        .run();
      return { recipient, minUrgency };
    }),
});
