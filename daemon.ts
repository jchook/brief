import { Database } from "bun:sqlite";
import { Queue, Worker } from "bunqueue/client";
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
import { catalog, home } from "./projects.ts";
import { activation, launch, projectLock, tryLock } from "./launch.ts";
import { duration, next, parseConfig, schedule, serialize, type Schedule } from "./schedule.ts";
import { request, socket, socketDir } from "./service-client.ts";

type Wake = { id: string; dir: string; at: number; deadline: number; note: string; state: string };
type Rule = { dir: string; name: string; spec: string; due: number };
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const sleep = (ms: number) => Bun.sleep(ms);

export async function detach() {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const fd = openSync(join(home, "serve.log"), "a", 0o600);
  const child = Bun.spawn([process.execPath, join(import.meta.dir, "brief.ts"), "serve"], {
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
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS wakes(id TEXT PRIMARY KEY, dir TEXT NOT NULL, at INTEGER NOT NULL,
      deadline INTEGER NOT NULL, note TEXT NOT NULL, state TEXT NOT NULL, detail TEXT, reviewed INTEGER DEFAULT 0,
      rule TEXT, attempts INTEGER DEFAULT 0, retry_at INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS wake_state ON wakes(state,at);
    CREATE TABLE IF NOT EXISTS rules(dir TEXT,name TEXT,spec TEXT NOT NULL,due INTEGER NOT NULL,PRIMARY KEY(dir,name));
    CREATE TABLE IF NOT EXISTS deliveries(id TEXT PRIMARY KEY,dir TEXT,recipient TEXT,body TEXT,state TEXT,
      tries INTEGER DEFAULT 0,due INTEGER,detail TEXT);
    UPDATE wakes SET state='uncertain',detail='Daemon stopped during invocation' WHERE state='running';
    UPDATE deliveries SET state='uncertain' WHERE state='sending';`);
  const addWake = db.query(
    "INSERT OR IGNORE INTO wakes(id,dir,at,deadline,note,rule,state) VALUES(?,?,?,?,?,?,'pending')"
  );
  const change = db.query("UPDATE wakes SET state=?,detail=? WHERE id=?");
  const rules = db.query<Rule, [string]>("SELECT * FROM rules WHERE dir=? ORDER BY name");
  const wake = db.query<Wake, [string]>("SELECT * FROM wakes WHERE id=?");
  const known = new Set<string>();
  function apply(dir: string, specs: Schedule[]) {
    db.transaction(() => {
      for (const old of rules.all(dir)) {
        const replacement = specs.find((s) => s.name === old.name);
        if (replacement && JSON.stringify(replacement) === old.spec) continue;
        db.run(
          "UPDATE wakes SET state='cancelled',detail='Schedule changed' WHERE dir=? AND rule=? AND state='pending'",
          [dir, old.name]
        );
        if (!replacement) db.run("DELETE FROM rules WHERE dir=? AND name=?", [dir, old.name]);
      }
      for (const s of specs)
        db.run(
          `INSERT INTO rules VALUES(?,?,?,?)
        ON CONFLICT(dir,name) DO UPDATE SET spec=excluded.spec,due=excluded.due WHERE spec<>excluded.spec`,
          [dir, s.name, JSON.stringify(s), next(s, Date.now())]
        );
    })();
    known.add(dir);
    return rules.all(dir).map((r) => ({ ...JSON.parse(r.spec), next: new Date(r.due).toISOString() }));
  }
  function reload(dir: string) {
    const file = join(dir, "brief.toml");
    return apply(dir, existsSync(file) ? parseConfig(readFileSync(file, "utf8")) : []);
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
    const saved = db
      .query<{ dir: string }, []>("SELECT dir FROM rules UNION SELECT dir FROM wakes WHERE state='pending'")
      .all();
    for (const { dir } of saved)
      if (!registered.has(dir)) {
        apply(dir, []);
        known.delete(dir);
        db.run(
          "UPDATE wakes SET state='cancelled',detail='Project unavailable' WHERE dir=? AND state='pending'",
          [dir]
        );
      }
  }
  function advanceRules(now: number) {
    db.transaction(() => {
      for (const r of db.query<Rule, [number]>("SELECT * FROM rules WHERE due<=?").all(now)) {
        const s: Schedule = JSON.parse(r.spec);
        let due = r.due;
        // Bound work per tick after a long outage.
        for (let i = 0; due <= now && i < 100; i++) {
          addWake.run(
            JSON.stringify([r.dir, r.name, due]),
            r.dir,
            due,
            due + duration(s.tolerance),
            s.note,
            r.name
          );
          due = next(s, due);
        }
        db.run("UPDATE rules SET due=? WHERE dir=? AND name=?", [due, r.dir, r.name]);
      }
    })();
  }

  const options = { embedded: true, dataPath: join(home, "queue.sqlite") };
  const queue = new Queue<{ id: string }>("activations", options);
  const submitted = new Set<string>();
  await discover();
  const worker = new Worker<{ id: string }>(
    "activations",
    async (job) => {
      const id = job.data.id;
      let fd: number | null = null;
      let spawned = false;
      try {
        const row = wake.get(id);
        if (!row || row.state !== "pending") return;
        if (Date.now() > row.deadline) {
          change.run("missed", "Start window expired", id);
          return;
        }
        fd = projectLock(row.dir);
        if (fd === null) return; // Another launcher holds the lock. Reconsider next tick.
        const missed = db
          .query<{ n: number }, [string]>(
            "SELECT count(*) AS n FROM wakes WHERE dir=? AND state='missed' AND reviewed=0"
          )
          .get(row.dir);
        const prompt = activation(row.dir, row.note, Number(missed!.n));
        if (Date.now() > row.deadline) {
          change.run("missed", "Start window expired", id);
          return;
        }
        change.run("running", null, id);
        const child = launch(row.dir, prompt, fd);
        spawned = true;
        const code = await child.exited;
        change.run(code === 0 ? "done" : "failed", `Harness exit ${code}`, id);
      } catch (e) {
        if (spawned) change.run("uncertain", errorText(e), id);
        else
          db.run(
            `UPDATE wakes SET attempts=attempts+1, state=CASE WHEN attempts>=2 THEN 'failed' ELSE 'pending' END,
        detail=?,retry_at=?+1000*(attempts+1) WHERE id=?`,
            [errorText(e), Date.now(), id]
          );
      } finally {
        if (fd !== null) closeSync(fd);
        submitted.delete(id);
      }
    },
    { ...options, concurrency: 8, group: { concurrency: 1 } }
  );
  worker.on("error", (e) => console.error("Queue worker:", e));
  async function dispatch() {
    const now = Date.now();
    advanceRules(now);
    db.run(
      "UPDATE wakes SET state='missed',detail='Start window expired' WHERE state='pending' AND deadline<?",
      [now]
    );
    const rows = db
      .query<Wake, [number, number]>(
        `SELECT * FROM wakes w WHERE state='pending' AND at<=? AND retry_at<=?
      AND NOT EXISTS (SELECT 1 FROM wakes p WHERE p.dir=w.dir AND
        (p.state='running' OR (p.state='pending' AND (p.at,p.rowid)<(w.at,w.rowid))))
      ORDER BY at`
      )
      .all(now, now);
    for (const row of rows) {
      if (submitted.has(row.id)) continue;
      submitted.add(row.id);
      try {
        await queue.add(
          "run",
          { id: row.id },
          { group: { id: row.dir }, durable: true, removeOnComplete: true }
        );
      } catch (e) {
        submitted.delete(row.id);
        throw e;
      }
    }
  }
  async function deliver() {
    const item = db
      .query<{ id: string; recipient: string; body: string; tries: number }, [number]>(
        "SELECT * FROM deliveries WHERE state='queued' AND due<=? ORDER BY due LIMIT 1"
      )
      .get(Date.now());
    if (!item) return;
    db.run("UPDATE deliveries SET state='sending',tries=tries+1 WHERE id=?", [item.id]);
    try {
      const res = await fetch(`https://api.telegram.org/bot${process.env.BRIEF_TELEGRAM_TOKEN}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: item.recipient, text: item.body }),
        signal: AbortSignal.timeout(15000),
      });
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
      db.run("UPDATE deliveries SET state='uncertain',detail='Delivery could not be confirmed' WHERE id=?", [
        item.id,
      ]);
    }
  }
  let stopping = false;
  async function handle(action: string, args: Record<string, unknown>, project: string) {
    if (action === "status")
      return {
        pid: process.pid,
        home,
        log: join(home, "serve.log"),
        running: db.query<{ n: number }, []>("SELECT count(*) AS n FROM wakes WHERE state='running'").get()!
          .n,
      };
    if (action === "stop") {
      stopping = true;
      return { stopping: true };
    }
    const dir = realpathSync(project);
    const paths = await catalog();
    if (![...paths.values()].some((p) => existsSync(p) && realpathSync(p) === dir))
      throw new Error("Run this command in a registered project directory.");
    switch (action) {
      case "reload":
        return reload(dir);
      case "set_schedule": {
        const s = schedule.parse(args);
        next(s, Date.now());
        const file = join(dir, "brief.toml");
        const specs = existsSync(file) ? parseConfig(readFileSync(file, "utf8")) : [];
        const updated = [...specs.filter((other) => other.name !== s.name), s];
        const tmp = file + "." + crypto.randomUUID();
        writeFileSync(tmp, serialize(updated), { flag: "wx" });
        renameSync(tmp, file);
        return apply(dir, updated);
      }
      case "wake": {
        const a = z
          .object({
            at: z.iso.datetime({ offset: true }).optional(),
            after: z.string().optional(),
            note: z.string().trim().min(1),
            tolerance: z.string().default("1m"),
          })
          .parse(args);
        if (!!a.at === !!a.after) throw new Error("Supply one of at or after.");
        const at = a.at ? Date.parse(a.at) : Date.now() + duration(a.after!);
        const deadline = at + duration(a.tolerance);
        const id = crypto.randomUUID();
        addWake.run(id, dir, at, deadline, a.note, null);
        return { id, at: new Date(at).toISOString(), latestStart: new Date(deadline).toISOString() };
      }
      case "list":
        return db.query("SELECT * FROM wakes WHERE dir=? ORDER BY at DESC").all(dir);
      case "missed":
        return db
          .query("SELECT * FROM wakes WHERE dir=? AND state='missed' AND reviewed=0 ORDER BY at")
          .all(dir);
      case "ack":
      case "cancel": {
        const ids = z.array(z.string()).nonempty().parse(args.ids);
        const stmt = db.query(
          action === "ack"
            ? "UPDATE wakes SET reviewed=1 WHERE dir=? AND id=? AND state='missed' AND reviewed=0"
            : "UPDATE wakes SET state='cancelled' WHERE dir=? AND id=? AND state='pending'"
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
        const { subject, body } = z
          .object({ subject: z.string().trim().min(1), body: z.string().trim().min(1) })
          .parse(args);
        const owners = JSON.parse(process.env.BRIEF_TELEGRAM_OWNERS || "{}")[dir];
        if (!owners?.length)
          throw new Error("Configure BRIEF_TELEGRAM_OWNERS for this project before sending an alert.");
        const recipients = z.array(z.string().min(1)).parse(owners);
        if (!process.env.BRIEF_TELEGRAM_TOKEN)
          throw new Error("Configure BRIEF_TELEGRAM_TOKEN before sending alerts.");
        const message = subject + "\n\n" + body;
        if (message.length > 4096) throw new Error("Telegram messages must fit in 4096 characters.");
        return db.transaction(() =>
          [...new Set(recipients)].map((recipient) => {
            const id = crypto.randomUUID();
            db.run("INSERT INTO deliveries(id,dir,recipient,body,state,due) VALUES(?,?,?,?,'queued',?)", [
              id,
              dir,
              recipient,
              message,
              Date.now(),
            ]);
            return { id, state: "queued" };
          })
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
        if (req.method !== "POST" || req.headers.has("origin")) return new Response(null, { status: 403 });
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
  let discovery = Date.now();
  let delivery: Promise<void> | undefined;
  while (!stopping) {
    try {
      if (Date.now() - discovery > 30000) {
        await discover();
        discovery = Date.now();
      }
      await dispatch();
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
  await server.stop();
  await worker.close();
  await queue.close();
  await delivery;
  db.close();
  closeSync(lock);
  process.exit(0);
}
