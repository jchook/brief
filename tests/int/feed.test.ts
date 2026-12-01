import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { expect, test, spyOn } from "bun:test";
import { importLegacyChannels } from "../../src/service/channels.ts";
import { openDatabase } from "../../src/db/open.ts";
import { publishFeedItem } from "../../src/service/feed.ts";
import { deliver } from "../../src/service/notifications.ts";

test("feed posts and alerts are saved together, and each alert retries independently", async () => {
  const db = openDatabase(":memory:");
  const sqlite = db.$client;
  const dir = mkdtempSync(join(tmpdir(), "brief-feed-"));
  writeFileSync(join(dir, "brief.toml"), "[feed]\nchattiness = 1");
  const token = process.env.BRIEF_TELEGRAM_TOKEN;
  process.env.BRIEF_TELEGRAM_TOKEN = "fixture";
  sqlite.run(
    "INSERT INTO channels(name,sink,address,min_urgency) VALUES('first','telegram','first','high'),('second','telegram','second','high')",
  );
  const send = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: { message_id: 12 } }))
    .mockResolvedValueOnce(Response.json({ ok: true, result: { message_id: 13 } }));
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
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("named channels filter independently and private Telegram threads return to their post", async () => {
  const { pollReplies } = await import("../../src/service/telegram.ts");
  const db = openDatabase(":memory:");
  const sqlite = db.$client;
  const dir = mkdtempSync(join(tmpdir(), "brief-channels-"));
  const token = process.env.BRIEF_TELEGRAM_TOKEN;
  process.env.BRIEF_TELEGRAM_TOKEN = "42:test";
  sqlite.run(
    "INSERT INTO channels(name,sink,address,min_urgency) VALUES('phone','telegram','123','high'),('archive','webhook','https://archive.example/log','normal')",
  );
  writeFileSync(join(dir, "brief.toml"), "[feed]\nchattiness=5");
  const sent: unknown[] = [];
  const updates = [
    [123, 20, 10],
    [123, 21, 20],
    [456, 22, 10],
    [123, 23, 99],
  ].map(([chat, id, parent]) => ({
    update_id: id,
    message: {
      message_id: id,
      from: { is_bot: false, id: chat },
      chat: { id: chat, type: "private" },
      reply_to_message: { message_id: parent },
      text: "Sunday works better",
    },
  }));
  const simulate = async (url: RequestInfo | URL, init?: RequestInit) => {
    if (String(url).endsWith("/getUpdates")) return Response.json({ ok: true, result: updates });
    sent.push(JSON.parse(String(init?.body)));
    return Response.json({ ok: true, result: { message_id: 10 } });
  };
  const send = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(simulate, { preconnect: fetch.preconnect }),
  );
  try {
    const ctx = { db, dir, name: "trainer" };
    publishFeedItem(ctx, { text: "Routine" });
    const post = publishFeedItem(ctx, { text: "Run Saturday?", urgency: "high" });
    for (let i = 0; i < 3; i++) await deliver(sqlite);
    expect(sent).toHaveLength(3);
    expect(sent).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ project: "trainer", urgency: "normal", text: "Routine" }),
        { chat_id: "123", text: "Run Saturday?" },
        expect.objectContaining({ feed_item_id: post.id, urgency: "high" }),
      ]),
    );
    const { receiveReply, appendReply } = await import("../../src/service/threads.ts");
    const poll = () =>
      pollReplies(
        (message) => receiveReply(db, message),
        "42:test",
        undefined,
        new AbortController().signal,
      );
    expect(await poll()).toBe(24);
    await poll();
    expect(
      sqlite.query("SELECT remote_id AS message,feed_item_id FROM feed_replies ORDER BY id").all(),
    ).toEqual([
      { message: "20", feed_item_id: post.id },
      { message: "21", feed_item_id: post.id },
    ]);
    const answer = appendReply(db, post.id, "Sunday it is", "trainer")!;
    for (let i = 0; i < 4; i++) await deliver(sqlite);
    expect(sent.slice(3)).toHaveLength(4);
    expect(sent.slice(3)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ feed_item_id: post.id, source: "telegram", author: "phone" }),
        expect.objectContaining({ feed_item_id: post.id, source: "telegram", author: "phone" }),
        { chat_id: "123", text: "Sunday it is", reply_parameters: { message_id: 10 } },
        expect.objectContaining({
          reply_id: answer.id,
          feed_item_id: post.id,
          author: "trainer",
          source: "project",
        }),
      ]),
    );
  } finally {
    send.mockRestore();
    if (token === undefined) delete process.env.BRIEF_TELEGRAM_TOKEN;
    else process.env.BRIEF_TELEGRAM_TOKEN = token;
    sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the one-time import keeps destinations and reply mappings without enabling feed-wide delivery", () => {
  const db = openDatabase(":memory:");
  const sqlite = db.$client;
  const old = process.env.BRIEF_CHANNELS;
  const owners = process.env.BRIEF_TELEGRAM_OWNERS;
  delete process.env.BRIEF_TELEGRAM_OWNERS;
  const phone = (address: string) => ({ name: "phone", sink: "telegram", address });
  process.env.BRIEF_CHANNELS = JSON.stringify({
    "/a": [phone("1")],
    "/b": [phone("2")],
    "/c": [phone("2")],
  });
  try {
    sqlite.run("INSERT INTO legacy_channel_preferences VALUES('/b','phone','critical')");
    sqlite.run(
      "INSERT INTO deliveries(id,dir,recipient,sink,address,state) VALUES('previous','/b','phone','telegram','2','sent')",
    );
    importLegacyChannels(db);
    expect(sqlite.query("SELECT name,min_urgency FROM channels ORDER BY name").values()).toEqual([
      ["phone", null],
      ["phone-2", null],
    ]);
    expect(sqlite.query("SELECT recipient,address FROM deliveries").values()).toEqual([
      ["phone-2", "2"],
    ]);
    sqlite.run("DELETE FROM channels WHERE name='phone'");
    importLegacyChannels(db);
    expect(sqlite.query("SELECT count(*) FROM channels").values()).toEqual([[1]]);
  } finally {
    if (old === undefined) delete process.env.BRIEF_CHANNELS;
    else process.env.BRIEF_CHANNELS = old;
    if (owners !== undefined) process.env.BRIEF_TELEGRAM_OWNERS = owners;
    sqlite.close();
  }
});
