import { and, eq, inArray, sql } from "drizzle-orm";
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { z } from "zod";
import { channels, notificationOutbox, urgencies } from "../db/schema.ts";
import { t } from "./context.ts";

const channel = z.strictObject({
  name: z.string().trim().min(1),
  sink: z.enum(channels.sink.enumValues),
  address: z.string().trim().min(1),
});
const validAddress = (c: z.infer<typeof channel>) =>
  c.sink !== "webhook" || z.url({ protocol: /^https$/ }).safeParse(c.address).success;
const channelName = channel.pick({ name: true });

export function publishingChannels(
  db: BunSQLiteDatabase,
  urgency: (typeof urgencies)[number] = "critical",
) {
  const thresholds = urgencies.slice(0, urgencies.indexOf(urgency) + 1);
  return db.select().from(channels).where(inArray(channels.minUrgency, thresholds)).all();
}

function setPublishing(
  db: BunSQLiteDatabase,
  name: string,
  minUrgency: (typeof urgencies)[number] | null,
) {
  const updated = db
    .update(channels)
    .set({ minUrgency })
    .where(eq(channels.name, name))
    .returning()
    .get();
  if (!updated) throw new Error("Unknown channel. List destinations with brief channels.");
  return updated;
}

export const channelRouter = t.router({
  list: t.procedure.query(({ ctx }) => ctx.db.select().from(channels).orderBy(channels.name).all()),
  set: t.procedure
    .input(channel.refine(validAddress, "Webhook channels require an HTTPS URL."))
    .mutation(({ ctx, input }) =>
      ctx.db
        .insert(channels)
        .values(input)
        .onConflictDoUpdate({
          target: channels.name,
          set: { sink: input.sink, address: input.address },
        })
        .returning()
        .get(),
    ),
  publish: t.procedure
    .input(channelName.extend({ minUrgency: z.enum(urgencies).default("low") }))
    .mutation(({ ctx, input }) => setPublishing(ctx.db, input.name, input.minUrgency)),
  unpublish: t.procedure
    .input(channelName)
    .mutation(({ ctx, input }) => setPublishing(ctx.db, input.name, null)),
  remove: t.procedure.input(channelName).mutation(({ ctx, input }) => ({
    changed: ctx.db
      .delete(channels)
      .where(eq(channels.name, input.name))
      .returning({ name: channels.name })
      .all().length,
  })),
});

const legacyChannel = channel
  .extend({ minUrgency: z.enum([...urgencies, "off"]).default("high") })
  .refine(validAddress, "Webhook channels require an HTTPS URL.");

/** The schema migration leaves the old preferences until the daemon can read its environment. */
export function importLegacyChannels(db: BunSQLiteDatabase) {
  if (
    !db.get(
      sql`SELECT 1 FROM sqlite_master WHERE type='table' AND name='legacy_channel_preferences'`,
    )
  )
    return;
  const configured = z
    .record(z.string(), legacyChannel.array())
    .parse(JSON.parse(process.env.BRIEF_CHANNELS || "{}"));
  const owners = z
    .record(z.string(), z.array(z.string().min(1)))
    .parse(JSON.parse(process.env.BRIEF_TELEGRAM_OWNERS || "{}"));
  const reserved = new Set([
    ...Object.values(configured)
      .flat()
      .map((c) => c.name),
    ...Object.values(owners).flat(),
  ]);
  db.transaction((tx) => {
    for (const dir of new Set([...Object.keys(configured), ...Object.keys(owners)])) {
      const entries = [...(configured[dir] ?? [])];
      for (const address of new Set(owners[dir] ?? []))
        entries.push({ name: address, sink: "telegram", address, minUrgency: "high" });
      if (new Set(entries.map((c) => c.name)).size !== entries.length)
        throw new Error("Duplicate legacy channel name in " + dir);
      for (const entry of entries) {
        // Old channel names were local to a project. Keep each distinct destination.
        let name: string;
        for (let suffix = 1; ; suffix++) {
          name = suffix === 1 ? entry.name : entry.name + "-" + suffix;
          if (suffix > 1 && reserved.has(name)) continue;
          const existing = tx.select().from(channels).where(eq(channels.name, name)).get();
          if (!existing || (existing.sink === entry.sink && existing.address === entry.address))
            break;
        }
        tx.insert(channels)
          .values({ name, sink: entry.sink, address: entry.address })
          .onConflictDoNothing()
          .run();
        if (name !== entry.name)
          tx.update(notificationOutbox)
            .set({ recipient: name, address: entry.address })
            .where(
              and(
                eq(notificationOutbox.dir, dir),
                eq(notificationOutbox.recipient, entry.name),
                eq(notificationOutbox.sink, entry.sink),
                sql`coalesce(${notificationOutbox.address},${notificationOutbox.recipient})=${entry.address}`,
              ),
            )
            .run();
      }
    }
    tx.run(sql`DROP TABLE legacy_channel_preferences`);
  });
}
