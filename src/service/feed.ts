import { projectProcedure, t } from "./context.ts";
import { projectSettings } from "../scheduling/schedule.ts";
import { and, asc, desc, gt, sql } from "drizzle-orm";
import { createInsertSchema, createSelectSchema } from "drizzle-zod";
import { z } from "zod";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { publishingChannels } from "./channels.ts";
import { activity, notificationOutbox, urgencies } from "../db/schema.ts";

const feedItem = createSelectSchema(activity, {
  id: z.int().positive(),
  created_at: z.iso.datetime(),
});
export const createFeedItem = createInsertSchema(activity, {
  text: (field) => field.trim().min(1).max(4096),
})
  .pick({ text: true, urgency: true })
  .strict();
export const latestFeedItems = z.strictObject({
  projects: z.array(z.string().min(1)).optional(),
  limit: z.int().min(1).max(100).default(25),
  after_id: z.int().nonnegative().optional(),
});

export function checkPosting(dir: string, urgency: (typeof urgencies)[number]) {
  const chattiness = projectSettings(dir).feed?.chattiness ?? 0;
  if (chattiness === 0)
    throw new Error(
      "Posting is disabled. Set [feed] chattiness in brief.toml to 1–10 to share updates.",
    );
  if (chattiness === 1 && urgency !== "critical")
    throw new Error("Chattiness 1 allows only feed items with critical urgency.");
}

/** Record a post and its pending notifications together so retries only touch delivery records. */
export function publishFeedItem(
  ctx: { db: BunSQLiteDatabase; dir: string; name: string },
  input: z.input<typeof createFeedItem>,
) {
  const urgency = input.urgency ?? "normal";
  checkPosting(ctx.dir, urgency);
  return ctx.db.transaction((tx) => {
    const item = tx
      .insert(activity)
      .values({
        project: ctx.name,
        created_at: new Date().toISOString(),
        text: input.text,
        urgency,
      })
      .returning()
      .get();
    for (const { name, address, sink } of publishingChannels(tx, urgency)) {
      tx.insert(notificationOutbox)
        .values({
          id: crypto.randomUUID(),
          dir: ctx.dir,
          feedItemId: item.id,
          recipient: name,
          address,
          sink,
          body: item.text,
          state: "queued",
          due: Date.now(),
        })
        .run();
    }
    return item;
  });
}

export const feedRouter = t.router({
  latest: t.procedure
    .input(latestFeedItems.prefault({}))
    .output(feedItem.array())
    .query(({ ctx, input }) => {
      const { after_id, limit, projects } = input;
      // A cursor starts at the earliest unread page. Each page is displayed newest first.
      const rows = ctx.db
        .select()
        .from(activity)
        .where(
          and(
            gt(activity.id, after_id ?? 0),
            projects &&
              sql`${activity.project} IN (SELECT value FROM json_each(${JSON.stringify(projects)}))`,
          ),
        )
        .orderBy(after_id === undefined ? desc(activity.id) : asc(activity.id))
        .limit(limit)
        .all();
      return after_id === undefined ? rows : rows.reverse();
    }),
  create: projectProcedure
    .input(createFeedItem)
    .output(feedItem)
    .mutation(({ ctx, input }) => publishFeedItem(ctx, input)),
});
