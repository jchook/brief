import { Database } from "bun:sqlite";
import { closeSync } from "node:fs";
import { wakeInput } from "../service/protocol.ts";
import { activation, launch, projectLock } from "../launch.ts";
import { duration, next, type Schedule } from "./schedule.ts";

type Wake = { id: string; dir: string; at: number; deadline: number; note: string; state: string };
type Rule = { dir: string; name: string; spec: string; due: number };
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

type SchedulerOptions = {
  clock?: () => number;
  startHarness?: (dir: string, prompt: string, fd: number) => { exited: Promise<number> };
  lockHome?: string;
};

export function createScheduler(
  db: Database,
  { clock = Date.now, startHarness = launch, lockHome }: SchedulerOptions = {},
) {
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
    CREATE TABLE IF NOT EXISTS wakes(id TEXT PRIMARY KEY, dir TEXT NOT NULL, at INTEGER NOT NULL,
      deadline INTEGER NOT NULL, note TEXT NOT NULL, state TEXT NOT NULL, detail TEXT, reviewed INTEGER DEFAULT 0,
      rule TEXT, attempts INTEGER DEFAULT 0, retry_at INTEGER DEFAULT 0);
    CREATE INDEX IF NOT EXISTS wake_state ON wakes(state,at);
    CREATE TABLE IF NOT EXISTS rules(dir TEXT,name TEXT,spec TEXT NOT NULL,due INTEGER NOT NULL,PRIMARY KEY(dir,name));
    UPDATE wakes SET state='uncertain',detail='Daemon stopped during invocation' WHERE state='running';`);

  const addWake = db.query(
    "INSERT OR IGNORE INTO wakes(id,dir,at,deadline,note,rule,state) VALUES(?,?,?,?,?,?,'pending')",
  );
  const change = db.query("UPDATE wakes SET state=?,detail=? WHERE id=?");
  const rules = db.query<Rule, [string]>("SELECT * FROM rules WHERE dir=? ORDER BY name");
  const wake = db.query<Wake, [string]>("SELECT * FROM wakes WHERE id=?");

  function apply(dir: string, specs: Schedule[]) {
    db.transaction(() => {
      // Cancel pending wake-ups when their rule changes or disappears.
      for (const old of rules.all(dir)) {
        const replacement = specs.find((s) => s.name === old.name);
        if (replacement && JSON.stringify(replacement) === old.spec) continue;
        db.run(
          "UPDATE wakes SET state='cancelled',detail='Schedule changed' WHERE dir=? AND rule=? AND state='pending'",
          [dir, old.name],
        );
        if (!replacement) db.run("DELETE FROM rules WHERE dir=? AND name=?", [dir, old.name]);
      }

      for (const s of specs)
        db.run(
          `INSERT INTO rules VALUES(?,?,?,?)
        ON CONFLICT(dir,name) DO UPDATE SET spec=excluded.spec,due=excluded.due WHERE spec<>excluded.spec`,
          [dir, s.name, JSON.stringify(s), next(s, clock())],
        );
    })();

    return rules
      .all(dir)
      .map((r) => ({ ...JSON.parse(r.spec), next: new Date(r.due).toISOString() }));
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
            r.name,
          );
          due = next(s, due);
        }
        db.run("UPDATE rules SET due=? WHERE dir=? AND name=?", [due, r.dir, r.name]);
      }
    })();
  }

  function due() {
    const now = clock();
    advanceRules(now);
    db.run(
      "UPDATE wakes SET state='missed',detail='Start window expired' WHERE state='pending' AND deadline<?",
      [now],
    );

    // Only the oldest pending wake-up in each idle project can start.
    return db
      .query<Wake, [number, number]>(
        `SELECT * FROM wakes w WHERE state='pending' AND at<=? AND retry_at<=?
      AND NOT EXISTS (SELECT 1 FROM wakes p WHERE p.dir=w.dir AND
        (p.state='running' OR (p.state='pending' AND (p.at,p.rowid)<(w.at,w.rowid))))
      ORDER BY at`,
      )
      .all(now, now);
  }

  function scheduleWake(dir: string, args: unknown) {
    const a = wakeInput.parse(args);
    if (!!a.at === !!a.after) throw new Error("Supply one of at or after.");
    const at = a.at ? Date.parse(a.at) : clock() + duration(a.after!);
    const deadline = at + duration(a.tolerance);
    const id = crypto.randomUUID();
    addWake.run(id, dir, at, deadline, a.note, null);
    return { id, at: new Date(at).toISOString(), latestStart: new Date(deadline).toISOString() };
  }

  async function execute(id: string) {
    let fd: number | null = null;
    let spawned = false;
    try {
      const row = wake.get(id);
      if (!row || row.state !== "pending") return;
      if (clock() > row.deadline) {
        change.run("missed", "Start window expired", id);
        return;
      }

      fd = projectLock(row.dir, lockHome);
      if (fd === null) return; // Another launcher holds the lock. Reconsider next tick.

      const missed = db
        .query<{ n: number }, [string]>(
          "SELECT count(*) AS n FROM wakes WHERE dir=? AND state='missed' AND reviewed=0",
        )
        .get(row.dir);
      const prompt = activation(row.dir, row.note, Number(missed!.n));
      if (clock() > row.deadline) {
        change.run("missed", "Start window expired", id);
        return;
      }

      change.run("running", null, id);
      const child = startHarness(row.dir, prompt, fd);
      spawned = true;
      const code = await child.exited;
      change.run(code === 0 ? "done" : "failed", `Harness exit ${code}`, id);
    } catch (e) {
      // Retry launch failures. Once the harness starts, its outcome may be unknown.
      if (spawned) change.run("uncertain", errorText(e), id);
      else
        db.run(
          `UPDATE wakes SET attempts=attempts+1, state=CASE WHEN attempts>=2 THEN 'failed' ELSE 'pending' END,
      detail=?,retry_at=?+1000*(attempts+1) WHERE id=?`,
          [errorText(e), clock(), id],
        );
    } finally {
      if (fd !== null) closeSync(fd);
    }
  }

  return { apply, scheduleWake, due, execute };
}
