import { and, asc, eq, gt, isNull, or, sql } from "drizzle-orm";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { z } from "zod";
import { activity, feedReplies, notificationOutbox } from "../db/schema.ts";
import { projectProcedure, t } from "./context.ts";
import { checkPosting } from "./feed.ts";
import { publishingChannels } from "./channels.ts";

export const replyPage = z.object({ after_id: z.int().nonnegative().default(0) });
export const threadPage = replyPage.extend({ feedItemId: z.int().positive() });
export const threadReply = threadPage
  .pick({ feedItemId: true })
  .extend({ text: z.string().trim().min(1).max(4096) });

const fields = {
  id: feedReplies.id,
  feedItemId: feedReplies.feedItemId,
  text: feedReplies.text,
  author: feedReplies.author,
  source: feedReplies.source,
  created_at: feedReplies.created_at,
};

function rootPost(db: BunSQLiteDatabase, id: number) {
  const post = db.select().from(activity).where(eq(activity.id, id)).get();
  if (!post) throw new Error("Unknown feed thread.");
  return post;
}

type Origin = { sink: string; account: string; address: string; remoteId: string };

/** The post, participating projects and channel adapters all share one reply log. */
export function appendReply(
  db: BunSQLiteDatabase,
  feedItemId: number,
  text: string,
  author: string,
  origin?: Origin,
) {
  return db.transaction((tx) => {
    const post = rootPost(tx, feedItemId);
    const reply = tx
      .insert(feedReplies)
      .values({
        feedItemId,
        text,
        author,
        created_at: new Date().toISOString(),
        source: origin?.sink ?? "project",
        account: origin?.account,
        address: origin?.address,
        remoteId: origin?.remoteId,
      })
      .onConflictDoNothing()
      .returning(fields)
      .get();
    if (!reply) return;
    const roots = tx
      .select()
      .from(notificationOutbox)
      .where(and(eq(notificationOutbox.feedItemId, feedItemId), isNull(notificationOutbox.replyId)))
      .all();
    const destinations = publishingChannels(tx, post.urgency);
    for (const root of roots) {
      const address = root.address ?? root.recipient;
      const connected = destinations.some(
        (c) => c.name === root.recipient && c.sink === root.sink && c.address === address,
      );
      if (!connected) continue;
      if (origin?.sink === root.sink && origin.address === address) continue;
      if (root.state === "failed" || root.state === "uncertain") continue;
      tx.insert(notificationOutbox)
        .values({
          id: crypto.randomUUID(),
          dir: root.dir,
          feedItemId,
          replyId: reply.id,
          rootDelivery: root.id,
          recipient: root.recipient,
          address,
          sink: root.sink,
          body: text,
          state: "queued",
          due: Date.now(),
        })
        .run();
    }
    return reply;
  });
}

export type Incoming = Origin & { parent: string; text: string };

/** Resolve adapter-local message IDs before accepting a reply from a connected endpoint. */
export function receiveReply(db: BunSQLiteDatabase, incoming: Incoming) {
  const { sink, account, address, parent, remoteId } = incoming;
  const text = threadReply.shape.text.safeParse(incoming.text);
  if (!text.success) return;
  const out = notificationOutbox;
  const endpoint = and(
    eq(out.sink, sink),
    sql`coalesce(${out.address},${out.recipient}) = ${address}`,
    eq(out.account, account),
  );
  const previous = db
    .select({ id: feedReplies.feedItemId })
    .from(feedReplies)
    .where(
      and(
        eq(feedReplies.source, sink),
        eq(feedReplies.account, account),
        eq(feedReplies.address, address),
        eq(feedReplies.remoteId, parent),
      ),
    );
  const route = db
    .select()
    .from(out)
    .where(
      and(
        endpoint,
        or(
          eq(out.remoteId, parent),
          and(isNull(out.replyId), sql`${out.feedItemId} IN (${previous})`),
        ),
      ),
    )
    .get();
  if (!route?.dir || !route.feedItemId || !route.recipient) return;
  const connected = publishingChannels(db).some(
    (c) => c.name === route.recipient && c.sink === sink && c.address === address,
  );
  if (connected)
    appendReply(db, route.feedItemId, text.data, route.recipient, {
      sink,
      account,
      address,
      remoteId,
    });
}

export const replyRouter = t.router({
  list: projectProcedure.input(replyPage.prefault({})).query(({ ctx, input }) =>
    ctx.db
      .select({ ...fields, post: activity.text })
      .from(feedReplies)
      .innerJoin(activity, eq(activity.id, feedReplies.feedItemId))
      .where(
        and(
          gt(feedReplies.id, input.after_id),
          or(
            eq(activity.project, ctx.name),
            sql`EXISTS (SELECT 1 FROM feed_replies p WHERE p.feed_item_id=${activity.id} AND p.source='project' AND p.author=${ctx.name})`,
          ),
        ),
      )
      .orderBy(asc(feedReplies.id))
      .limit(100)
      .all(),
  ),
});

export const threadRouter = t.router({
  read: t.procedure.input(threadPage).query(({ ctx, input }) => ({
    post: rootPost(ctx.db, input.feedItemId),
    replies: ctx.db
      .select(fields)
      .from(feedReplies)
      .where(and(eq(feedReplies.feedItemId, input.feedItemId), gt(feedReplies.id, input.after_id)))
      .orderBy(asc(feedReplies.id))
      .limit(100)
      .all(),
  })),
  reply: projectProcedure.input(threadReply).mutation(({ ctx, input }) => {
    checkPosting(ctx.dir, rootPost(ctx.db, input.feedItemId).urgency);
    return appendReply(ctx.db, input.feedItemId, input.text, ctx.name)!;
  }),
});
