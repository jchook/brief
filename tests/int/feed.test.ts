import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { expect, test, spyOn } from "bun:test";
import { openDatabase } from "../../src/db/open.ts";
import { publishFeedItem } from "../../src/service/feed.ts";
import { deliver } from "../../src/service/notifications.ts";

test("feed posts and alerts are saved together, and each alert retries independently", async () => {
  const db = openDatabase(":memory:");
  const sqlite = db.$client;
  const dir = mkdtempSync(join(tmpdir(), "brief-feed-"));
  writeFileSync(join(dir, "brief.toml"), "[feed]\nchattiness = 1");
  const token = process.env.BRIEF_TELEGRAM_TOKEN;
  const owners = process.env.BRIEF_TELEGRAM_OWNERS;
  process.env.BRIEF_TELEGRAM_TOKEN = "fixture";
  process.env.BRIEF_TELEGRAM_OWNERS = JSON.stringify({ [dir]: ["first", "second"] });
  const send = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValue(new Response());
  try {
    const publish = () =>
      publishFeedItem({ db, dir, name: "fixture" }, { text: "Confirm today", urgency: "critical" });
    sqlite.run(
      "CREATE TRIGGER fail_second BEFORE INSERT ON deliveries WHEN NEW.recipient='second' BEGIN SELECT RAISE(ABORT,'fixture'); END",
    );
    expect(publish).toThrow("fixture");
    expect(sqlite.query("SELECT id FROM activity").all()).toEqual([]);
    expect(sqlite.query("SELECT id FROM deliveries").all()).toEqual([]);
    sqlite.run("DROP TRIGGER fail_second");
    const item = publish();
    await deliver(sqlite);
    await deliver(sqlite);
    sqlite.run("UPDATE deliveries SET due=0 WHERE state='queued'");
    await deliver(sqlite);
    expect(send).toHaveBeenCalledTimes(3);
    expect(sqlite.query("SELECT id FROM activity").all()).toEqual([{ id: item.id }]);
    expect(
      sqlite.query("SELECT feed_item_id, state, tries FROM deliveries ORDER BY tries").all(),
    ).toEqual([
      { feed_item_id: item.id, state: "sent", tries: 1 },
      { feed_item_id: item.id, state: "sent", tries: 2 },
    ]);
  } finally {
    send.mockRestore();
    if (token === undefined) delete process.env.BRIEF_TELEGRAM_TOKEN;
    else process.env.BRIEF_TELEGRAM_TOKEN = token;
    if (owners === undefined) delete process.env.BRIEF_TELEGRAM_OWNERS;
    else process.env.BRIEF_TELEGRAM_OWNERS = owners;
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
