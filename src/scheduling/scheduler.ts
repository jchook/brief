import { Database } from "bun:sqlite";
import { closeSync } from "node:fs";
import { wakeInput } from "./wake.ts";
import type { wakes, rules as ruleTable } from "../db/schema.ts";
import { activation, launch, projectLock } from "../launch.ts";
import { duration, next, type Schedule } from "./schedule.ts";

type Wake = typeof wakes.$inferSelect;
type Rule = typeof ruleTable.$inferSelect;
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

type SchedulerOptions = {
  clock?: () => number;
  startHarness?: (dir: string, prompt: string, fd: number) => { exited: Promise<number> };
  lockHome?: string;
};

/** Mark runs interrupted by a daemon restart as uncertain. */
export function createScheduler(
  db: Database,
  { clock = Date.now, startHarness = launch, lockHome }: SchedulerOptions = {},
) {
  db.run(
    "UPDATE wakes SET state='uncertain',detail='Daemon stopped during invocation' WHERE state='running'",
  );

  const addWake = db.query(
    "INSERT OR IGNORE INTO wakes(id,dir,at,deadline,note,rule,state) VALUES(?,?,?,?,?,?,'pending')",
  );
  const change = db.query("UPDATE wakes SET state=?,detail=? WHERE id=?");
  const rules = db.query<Rule, [string]>("SELECT * FROM rules WHERE dir=? ORDER BY name");
  const eligible = `w.state='pending' AND w.at<=?1 AND w.retry_at<=?1 AND w.deadline>=?1
    AND NOT EXISTS (SELECT 1 FROM wakes p WHERE p.dir=w.dir AND
      (p.state='running' OR (p.state='pending' AND (p.at,p.rowid)<(w.at,w.rowid))))`;
  const dueWakes = db.query<Wake, [number]>(`SELECT * FROM wakes w WHERE ${eligible} ORDER BY at`);
  const candidate = db.query<Wake, [number, string]>(
    `SELECT * FROM wakes w WHERE w.id=?2 AND ${eligible}`,
  );
  const claim = db.query(
    `UPDATE wakes AS w SET state='running',detail=NULL WHERE w.id=?2 AND ${eligible}`,
  );
  const expire =
    "UPDATE wakes SET state='missed',detail='Start window expired' WHERE state='pending' AND deadline<?";
  const expireWake = db.query(expire + " AND id=?");

  /** Replace a project's recurring rules and preserve the next run of each unchanged rule. */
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
      .map((r) => ({ ...(JSON.parse(r.spec) as Schedule), next: new Date(r.due).toISOString() }));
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

  /** Advance recurring rules, expire overdue wake-ups, and return the oldest eligible wake-up per idle project. */
  function due() {
    const now = clock();
    advanceRules(now);
    db.run(expire, [now]);
    return dueWakes.all(now);
  }

  function scheduleWake(dir: string, args: unknown) {
    const { at: timestamp, after, tolerance, note } = wakeInput.parse(args);
    if (Boolean(timestamp) === Boolean(after)) throw new Error("Supply one of at or after.");
    const at = timestamp ? Date.parse(timestamp) : clock() + duration(after!);
    const deadline = at + duration(tolerance);
    const id = crypto.randomUUID();
    addWake.run(id, dir, at, deadline, note, null);
    return { id, at: new Date(at).toISOString(), latestStart: new Date(deadline).toISOString() };
  }

  /** Run a pending wake-up under the project lock. Lock contention leaves it pending for the next tick. */
  async function execute(id: string) {
    const now = clock();
    const row = candidate.get(now, id);
    if (!row) {
      expireWake.run(now, id);
      return;
    }
    let fd: number | null = null;
    let spawned = false;
    try {
      fd = projectLock(row.dir, lockHome);
      if (fd === null) return;

      const missed = db
        .query<{ n: number }, [string]>(
          "SELECT count(*) AS n FROM wakes WHERE dir=? AND state='missed' AND reviewed=0",
        )
        .get(row.dir);
      const prompt = activation(row.dir, row.note, Number(missed!.n));
      const start = clock();
      if (!claim.run(start, id).changes) {
        expireWake.run(start, id);
        return;
      }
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
