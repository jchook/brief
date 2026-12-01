import type { Database } from "bun:sqlite";

import { telegramAdapter } from "./telegram.ts";
import type { Incoming } from "./threads.ts";

type Delivery = {
  id: string;
  sink: string;
  address: string;
  body: string;
  tries: number;
  reply_id: number | null;
  author: string | null;
  source: string | null;
  parent: string | null;
  parent_account: string | null;
  feed_item_id: number;
  project: string;
  urgency: string;
};

export type ChannelAdapter = {
  send(item: Delivery): Promise<Response | { account: string; messageId: string }>;
  poll?(receive: (message: Incoming) => void, signal: AbortSignal): Promise<void>;
};

export function adapters() {
  const available = new Map<string, ChannelAdapter>();
  available.set("webhook", {
    send: (item) =>
      fetch(item.address, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delivery_id: item.id,
          feed_item_id: item.feed_item_id,
          project: item.project,
          urgency: item.urgency,
          ...(item.reply_id && {
            reply_id: item.reply_id,
            author: item.author,
            source: item.source,
          }),
          text: item.body,
        }),
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      }),
  });
  const token = process.env.BRIEF_TELEGRAM_TOKEN;
  if (token) available.set("telegram", telegramAdapter(token));
  return available;
}

/** Send one due alert. An unconfirmed delivery stays uncertain to avoid sending it twice. */
export async function deliver(db: Database, available = adapters()) {
  db.run(
    "UPDATE deliveries SET state='failed',detail='Root delivery unavailable' WHERE state='queued' AND root_delivery IN (SELECT id FROM deliveries WHERE state IN ('failed','uncertain'))",
  );
  const item = db
    .query<Delivery, [number, string]>(`
    SELECT d.id,d.sink,coalesce(d.address,d.recipient) AS address,d.body,d.tries,d.feed_item_id,a.project,a.urgency,d.reply_id,r.author,r.source,root.remote_id AS parent,root.account AS parent_account
    FROM deliveries d LEFT JOIN activity a ON a.id=d.feed_item_id
    LEFT JOIN deliveries root ON root.id=d.root_delivery LEFT JOIN feed_replies r ON r.id=d.reply_id
    WHERE (d.root_delivery IS NULL OR root.state='sent') AND d.state='queued' AND d.due<=? AND d.sink IN (SELECT value FROM json_each(?))
    ORDER BY d.due,d.rowid LIMIT 1`)
    .get(Date.now(), JSON.stringify([...available.keys()]));
  if (!item) return;

  db.run("UPDATE deliveries SET state='sending',tries=tries+1 WHERE id=?", [item.id]);
  try {
    const result = await available.get(item.sink)!.send(item);
    if (result instanceof Response && !result.ok) {
      const retry = result.status === 429 || result.status >= 500;
      db.run("UPDATE deliveries SET state=?,due=?,detail=? WHERE id=?", [
        retry && item.tries < 4 ? "queued" : "failed",
        Date.now() + 60000 * (item.tries + 1),
        `${item.sink} HTTP ${result.status}`,
        item.id,
      ]);
    } else {
      const receipt = result instanceof Response ? undefined : result;
      db.run("UPDATE deliveries SET state='sent',detail=NULL,account=?,remote_id=? WHERE id=?", [
        receipt?.account ?? null,
        receipt?.messageId ?? null,
        item.id,
      ]);
    }
  } catch {
    db.run(
      "UPDATE deliveries SET state='uncertain',detail='Delivery could not be confirmed' WHERE id=?",
      [item.id],
    );
  }
}
