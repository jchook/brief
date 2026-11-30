import type { Database } from "bun:sqlite";
/** Send one due alert. An unconfirmed delivery stays uncertain to avoid sending it twice. */
export async function deliver(db: Database) {
  if (!process.env.BRIEF_TELEGRAM_TOKEN) return;
  const item = db
    .query<{ id: string; recipient: string; body: string; tries: number }, [number]>(
      "SELECT id,recipient,body,tries FROM deliveries WHERE state='queued' AND due<=? ORDER BY due LIMIT 1",
    )
    .get(Date.now());
  if (!item) return;

  db.run("UPDATE deliveries SET state='sending',tries=tries+1 WHERE id=?", [item.id]);
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${process.env.BRIEF_TELEGRAM_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: item.recipient, text: item.body }),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!res.ok) {
      const retry = res.status === 429 || res.status >= 500;
      db.run("UPDATE deliveries SET state=?,due=?,detail=? WHERE id=?", [
        retry && item.tries < 4 ? "queued" : "failed",
        Date.now() + 60000 * (item.tries + 1),
        `Telegram HTTP ${res.status}`,
        item.id,
      ]);
    } else db.run("UPDATE deliveries SET state='sent',detail=NULL WHERE id=?", [item.id]);
  } catch {
    db.run(
      "UPDATE deliveries SET state='uncertain',detail='Delivery could not be confirmed' WHERE id=?",
      [item.id],
    );
  }
}
