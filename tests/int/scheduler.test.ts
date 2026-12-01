import { once } from "node:events";
import { shutdownManager } from "bunqueue/client";
import { openActivationQueue } from "../../src/scheduling/activation-queue.ts";
import { openDatabase } from "../../src/db/open.ts";
import type { Database } from "bun:sqlite";
import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createScheduler } from "../../src/scheduling/scheduler.ts";

let project: string;
let db: Database;
let now: number;
let prompts: string[];
let scheduler: ReturnType<typeof createScheduler>;

function openScheduler() {
  db = openDatabase(join(project, "scheduler.sqlite")).$client;
  return createScheduler(db, {
    clock: () => now,
    lockHome: project,
    startHarness(_dir, prompt) {
      prompts.push(prompt);
      return { exited: Promise.resolve(0) };
    },
  });
}

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "brief-int-"));
  writeFileSync(join(project, "AGENTS.md"), "Review the test fixture.");
  now = Date.parse("2026-11-30T08:59:00Z");
  prompts = [];
  scheduler = openScheduler();
});

afterEach(() => {
  db.close();
  rmSync(project, { recursive: true, force: true });
});

test("wake-ups due at the same time run in request order", async () => {
  const first = scheduler.scheduleWake(project, {
    after: "1s",
    tolerance: "0s",
    note: "Inspect records",
  });
  const second = scheduler.scheduleWake(project, { after: "1s", note: "Write report" });
  expect(scheduler.due()).toEqual([]);
  await scheduler.execute(first.id);
  expect(prompts).toHaveLength(0);
  now += 1000;
  expect(scheduler.due().map((w) => w.id)).toEqual([first.id]);
  await scheduler.execute(first.id);
  expect(scheduler.due().map((w) => w.id)).toEqual([second.id]);
  await scheduler.execute(second.id);
  await scheduler.execute(first.id); // Duplicate queue delivery.
  expect(prompts.map((p) => p.split("Activation note: ").at(-1))).toEqual([
    "Inspect records",
    "Write report",
  ]);
  expect(db.query("SELECT state FROM wakes").all()).toEqual([{ state: "done" }, { state: "done" }]);
});

test("an earlier wake-up runs first even if the later one is already queued", async () => {
  scheduler.scheduleWake(project, { after: "0s", note: "Write report" });
  const [dispatched] = scheduler.due();
  const earlier = scheduler.scheduleWake(project, {
    at: new Date(now - 1000).toISOString(),
    note: "Collect records",
  });

  await scheduler.execute(dispatched.id);
  expect(prompts).toHaveLength(0);
  expect(scheduler.due().map((w) => w.id)).toEqual([earlier.id]);
  await scheduler.execute(earlier.id);
  expect(scheduler.due().map((w) => w.id)).toEqual([dispatched.id]);
  await scheduler.execute(dispatched.id);
  expect(prompts.map((p) => p.split("Activation note: ").at(-1))).toEqual([
    "Collect records",
    "Write report",
  ]);
});

test("duplicate delivery cannot retry a failed launch early", async () => {
  let launches = 0;
  scheduler = createScheduler(db, {
    clock: () => now,
    lockHome: project,
    startHarness() {
      if (++launches === 1) throw new Error("Harness unavailable");
      return { exited: Promise.resolve(0) };
    },
  });
  scheduler.scheduleWake(project, { after: "0s", note: "Review records" });
  const [job] = scheduler.due();
  await scheduler.execute(job.id);
  now += 999;
  expect(scheduler.due()).toEqual([]);
  await scheduler.execute(job.id);
  expect(launches).toBe(1);
  now += 1;
  expect(scheduler.due().map((w) => w.id)).toEqual([job.id]);
  await scheduler.execute(job.id);
  expect(launches).toBe(2);
  expect(db.query("SELECT state, attempts FROM wakes").get()).toEqual({
    state: "done",
    attempts: 1,
  });
});

test("the worker marks a queued wake-up as missed if its deadline has passed", async () => {
  scheduler.scheduleWake(project, { after: "0s", tolerance: "5ms", note: "Deadline" });
  const [job] = scheduler.due();
  now += 6;
  await scheduler.execute(job.id);
  expect(prompts).toHaveLength(0);
  expect(db.query("SELECT state, reviewed FROM wakes").get()).toEqual({
    state: "missed",
    reviewed: 0,
  });
});

test("the worker skips the launch if the deadline passes during preparation", async () => {
  scheduler = createScheduler(db, {
    // The candidate is due on the first clock read and late on the next.
    clock: () => now++,
    lockHome: project,
    startHarness(_dir, prompt) {
      prompts.push(prompt);
      return { exited: Promise.resolve(0) };
    },
  });
  const { id } = scheduler.scheduleWake(project, {
    at: new Date(now).toISOString(),
    tolerance: "0s",
    note: "Deadline during preparation",
  });
  await scheduler.execute(id);
  expect(prompts).toHaveLength(0);
  expect(db.query("SELECT state, attempts FROM wakes WHERE id=?").get(id)).toEqual({
    state: "missed",
    attempts: 0,
  });
});

test("after a restart, the scheduler reports missed reviews and runs the current one", async () => {
  const rule = {
    name: "review",
    note: "Weekly review",
    cron: "0 9 * * MON",
    timezone: "UTC",
    tolerance: "1h",
  };
  scheduler.apply(project, [rule]);
  db.close();
  now = Date.parse("2026-12-14T09:30:00Z");
  scheduler = openScheduler();
  scheduler.apply(project, [rule]); // Daemon discovery reloads unchanged rules at startup.
  const [review] = scheduler.due();
  expect(review.at).toBe(Date.parse("2026-12-14T09:00:00Z"));
  await scheduler.execute(review.id);
  expect(prompts).toHaveLength(1);
  expect(prompts[0]).toContain("2 missed wake-up(s)");
  expect(scheduler.due()).toEqual([]);
  expect(db.query("SELECT state FROM wakes ORDER BY at").all()).toEqual([
    { state: "missed" },
    { state: "missed" },
    { state: "done" },
  ]);
});

test("the queue worker runs the scheduled session", async () => {
  const activations = openActivationQueue(join(project, "queue.sqlite"), scheduler);
  try {
    const { id } = scheduler.scheduleWake(project, { after: "0s", note: "Check the queue" });
    const completed = once(activations.worker, "completed", { signal: AbortSignal.timeout(3000) });
    await Promise.all([completed, activations.dispatch()]);
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain("Activation note: Check the queue");
    expect(db.query("SELECT state FROM wakes WHERE id=?").get(id)).toEqual({ state: "done" });
  } finally {
    await activations.close();
    shutdownManager();
  }
});
