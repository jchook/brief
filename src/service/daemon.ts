import { Database } from "bun:sqlite";
import { openActivationQueue } from "../scheduling/activation-queue.ts";
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { catalog, home } from "../projects.ts";
import { tryLock } from "../launch.ts";
import { createScheduler } from "../scheduling/scheduler.ts";
import { next, parseConfig, schedule, serialize, type Schedule } from "../scheduling/schedule.ts";
import { protocol } from "./protocol.ts";
import { request, socket, socketDir } from "./client.ts";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const sleep = (ms: number) => Bun.sleep(ms);

export async function detach() {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const fd = openSync(join(home, "serve.log"), "a", 0o600);
  const child = Bun.spawn([process.execPath, join(import.meta.dir, "..", "brief.ts"), "serve"], {
    detached: true,
    stdio: ["ignore", fd, fd],
  });
  closeSync(fd);
  child.unref();

  for (let i = 0; i < 100; i++) {
    const status = await request("status").catch(() => null);
    if (status?.pid === child.pid) return status;
    if (child.exitCode !== null || status) break;
    await sleep(50);
  }
  throw new Error(`Daemon did not start. See ${join(home, "serve.log")}.`);
}

export async function serve() {
  const lock = tryLock("daemon");
  if (lock === null) throw new Error("A Brief daemon already holds the service lock.");

  mkdirSync(socketDir, { recursive: true, mode: 0o700 });
  const socketStat = lstatSync(socketDir);
  if (!socketStat.isDirectory() || socketStat.uid !== process.getuid!() || socketStat.mode & 0o077)
    throw new Error("Brief socket directory must be private and owned by the current user.");
  if (existsSync(socket)) unlinkSync(socket);

  const db = new Database(join(home, "scheduler.sqlite"), { create: true, strict: true });
  const scheduler = createScheduler(db);
  db.exec(`CREATE TABLE IF NOT EXISTS deliveries(id TEXT PRIMARY KEY,dir TEXT,recipient TEXT,body TEXT,state TEXT,
      tries INTEGER DEFAULT 0,due INTEGER,detail TEXT);
    UPDATE deliveries SET state='uncertain' WHERE state='sending';`);

  db.exec(`CREATE TABLE IF NOT EXISTS activity(
    id INTEGER PRIMARY KEY, project TEXT NOT NULL, created_at TEXT NOT NULL, text TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS activity_project_id ON activity(project, id);`);

  const known = new Set<string>();

  function apply(dir: string, specs: Schedule[]) {
    const result = scheduler.apply(dir, specs);
    known.add(dir);
    return result;
  }

  function settings(dir: string) {
    const file = join(dir, "brief.toml");
    return parseConfig(existsSync(file) ? readFileSync(file, "utf8") : "");
  }

  function reload(dir: string) {
    return apply(dir, settings(dir).schedule);
  }

  async function discover() {
    const registered = new Set<string>();
    for (const path of (await catalog()).values()) {
      try {
        const dir = realpathSync(path);
        registered.add(dir);
        if (!known.has(dir)) reload(dir);
      } catch (e) {
        console.error(path, errorText(e));
      }
    }

    // Cancel pending work for projects that have left the catalog.
    const saved = db
      .query<{ dir: string }, []>(
        "SELECT dir FROM rules UNION SELECT dir FROM wakes WHERE state='pending'",
      )
      .all();
    for (const { dir } of saved)
      if (!registered.has(dir)) {
        apply(dir, []);
        known.delete(dir);
        db.run(
          "UPDATE wakes SET state='cancelled',detail='Project unavailable' WHERE dir=? AND state='pending'",
          [dir],
        );
      }
  }

  await discover();
  const activations = openActivationQueue(join(home, "queue.sqlite"), scheduler);

  async function deliver() {
    const item = db
      .query<{ id: string; recipient: string; body: string; tries: number }, [number]>(
        "SELECT * FROM deliveries WHERE state='queued' AND due<=? ORDER BY due LIMIT 1",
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
          retry && Number(item.tries) < 4 ? "queued" : "failed",
          Date.now() + 60000 * (Number(item.tries) + 1),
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

  let stopping = false;

  async function handle(action: string, args: unknown, project: string) {
    if (action === "status")
      return {
        pid: process.pid,
        home,
        log: join(home, "serve.log"),
        running: db
          .query<{ n: number }, []>("SELECT count(*) AS n FROM wakes WHERE state='running'")
          .get()!.n,
      };

    if (action === "stop") {
      stopping = true;
      return { stopping: true };
    }

    if (action === "project_feed_get") {
      const { projects, limit, after_id } = protocol.project_feed_get.input.parse(args);
      const filter = projects ? " AND project IN (SELECT value FROM json_each(?))" : "";
      const params = projects ? [JSON.stringify(projects)] : [];
      // With a cursor, take the earliest unread page so a busy feed cannot skip posts.
      const order = after_id === undefined ? "DESC" : "ASC";
      return db
        .query(`SELECT * FROM (
        SELECT * FROM activity WHERE id > ? ${filter} ORDER BY id ${order} LIMIT ?
      ) ORDER BY id DESC`)
        .all(after_id ?? 0, ...params, limit);
    }

    // The remaining requests need a registered project.
    const dir = realpathSync(project);
    const paths = await catalog();
    const entry = [...paths].find(([, p]) => existsSync(p) && realpathSync(p) === dir);
    if (!entry) throw new Error("Run this command in a registered project directory.");

    switch (action) {
      case "list_projects": {
        const records = [];
        for (const [name, path] of paths) {
          if (!existsSync(path)) continue;
          let description = "";
          try {
            description = settings(path).feed?.description ?? "";
          } catch (e) {
            console.error(path, errorText(e));
          }
          records.push({ name, description, path });
        }
        return records.sort((a, b) => a.name.localeCompare(b.name));
      }

      case "project_feed_post": {
        const { text } = protocol.project_feed_post.input.parse(args);
        if (!settings(dir).feed?.chattiness)
          throw new Error(
            "Posting is disabled. Set [feed] chattiness in brief.toml to 1–10 to share updates.",
          );
        return db
          .query("INSERT INTO activity(project,created_at,text) VALUES(?,?,?) RETURNING *")
          .get(entry[0], new Date().toISOString(), text);
      }

      case "reload":
        return reload(dir);

      case "set_schedule": {
        const s = schedule.parse(args);
        next(s, Date.now());
        const file = join(dir, "brief.toml");
        const { schedule: specs, feed } = settings(dir);
        const updated = [...specs.filter((other) => other.name !== s.name), s];

        const tmp = file + "." + crypto.randomUUID();
        writeFileSync(tmp, serialize(updated, feed), { flag: "wx" });
        renameSync(tmp, file);
        return apply(dir, updated);
      }

      case "wake":
        return scheduler.scheduleWake(dir, args);

      case "list":
        return db.query("SELECT * FROM wakes WHERE dir=? ORDER BY at DESC").all(dir);

      case "missed":
        return db
          .query("SELECT * FROM wakes WHERE dir=? AND state='missed' AND reviewed=0 ORDER BY at")
          .all(dir);

      case "ack":
      case "cancel": {
        const { ids } = protocol[action].input.parse(args);
        const stmt = db.query(
          action === "ack"
            ? "UPDATE wakes SET reviewed=1 WHERE dir=? AND id=? AND state='missed' AND reviewed=0"
            : "UPDATE wakes SET state='cancelled' WHERE dir=? AND id=? AND state='pending'",
        );

        return db.transaction(() => ({
          changed: ids.reduce((count, id) => count + stmt.run(dir, id).changes, 0),
        }))();
      }

      case "deliveries":
        return db
          .query("SELECT id,state,tries,detail FROM deliveries WHERE dir=? ORDER BY rowid DESC")
          .all(dir);

      case "alert": {
        const { subject, body } = protocol.alert.input.parse(args);
        const owners = JSON.parse(process.env.BRIEF_TELEGRAM_OWNERS || "{}")[dir];
        if (!owners?.length)
          throw new Error(
            "Configure BRIEF_TELEGRAM_OWNERS for this project before sending an alert.",
          );
        const recipients = z.array(z.string().min(1)).parse(owners);
        if (!process.env.BRIEF_TELEGRAM_TOKEN)
          throw new Error("Configure BRIEF_TELEGRAM_TOKEN before sending alerts.");

        const message = subject + "\n\n" + body;
        if (message.length > 4096)
          throw new Error("Telegram messages must fit in 4096 characters.");

        return db.transaction(() =>
          [...new Set(recipients)].map((recipient) => {
            const id = crypto.randomUUID();
            db.run(
              "INSERT INTO deliveries(id,dir,recipient,body,state,due) VALUES(?,?,?,?,'queued',?)",
              [id, dir, recipient, message, Date.now()],
            );
            return { id, state: "queued" };
          }),
        )();
      }

      default:
        throw new Error("Unknown daemon request.");
    }
  }

  const server = Bun.serve({
    unix: socket,
    async fetch(req) {
      try {
        if (req.method !== "POST" || req.headers.has("origin"))
          return new Response(null, { status: 403 });
        const { action, args, project } = await req.json();
        return Response.json(await handle(action, args, project));
      } catch (e) {
        return Response.json({ error: errorText(e) }, { status: 400 });
      }
    },
  });

  process.on("SIGTERM", () => {
    stopping = true;
  });
  process.on("SIGINT", () => {
    stopping = true;
  });

  console.log(`Brief listening on ${socket}`);

  // Refresh the catalog periodically and send one alert at a time.
  let discovery = Date.now();
  let delivery: Promise<void> | undefined;
  while (!stopping) {
    try {
      if (Date.now() - discovery > 30000) {
        await discover();
        discovery = Date.now();
      }

      await activations.dispatch();
      if (!delivery)
        delivery = deliver()
          .catch(console.error)
          .finally(() => {
            delivery = undefined;
          });
    } catch (e) {
      console.error(errorText(e));
    }
    await sleep(250);
  }

  // Wait for active work before closing the database.
  await server.stop();
  await activations.close();
  await delivery;
  db.close();
  closeSync(lock);
  process.exit(0);
}
