import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { openDatabase } from "../db/open.ts";
import { Brief } from "../index.ts";
import { importLegacyChannels } from "./channels.ts";
import { receiveReply } from "./threads.ts";
import { adapters, deliver } from "./notifications.ts";
import { router } from "./router.ts";
import { legacyRequest } from "./legacy.ts";
import { openActivationQueue } from "../scheduling/activation-queue.ts";
import {
  closeSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  realpathSync,
  unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { catalog, home } from "../projects.ts";
import { tryLock } from "../launch.ts";
import { createScheduler } from "../scheduling/scheduler.ts";
import { duration, projectSettings, type Schedule } from "../scheduling/schedule.ts";
import { daemonSocketDir } from "./socket.ts";

const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Start a detached daemon and wait for its PID to appear in the socket status response. */
export async function detach() {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const fd = openSync(join(home, "serve.log"), "a", 0o600);
  const child = Bun.spawn([process.execPath, join(import.meta.dir, "..", "brief.ts"), "serve"], {
    detached: true,
    stdio: ["ignore", fd, fd],
  });
  closeSync(fd);
  child.unref();

  const daemon = new Brief().rpc.daemon;
  for (let i = 0; i < 100; i++) {
    const status = await daemon.status.query().catch(() => null);
    if (status?.pid === child.pid) return status;
    if (child.exitCode !== null || status) break;
    await Bun.sleep(50);
  }
  throw new Error(`Daemon did not start. See ${join(home, "serve.log")}.`);
}

export async function serve() {
  const envFile = join(home, ".env");
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const shutdownTimeout = duration(process.env.BRIEF_SHUTDOWN_TIMEOUT ?? "30s");
  if (shutdownTimeout < 1 || shutdownTimeout > 2 ** 31 - 1)
    throw new Error("BRIEF_SHUTDOWN_TIMEOUT must be between 1ms and 2147483647ms.");
  const lock = tryLock("daemon");
  if (lock === null) throw new Error("A Brief daemon already holds the service lock.");

  const socketDir = daemonSocketDir(home);
  const socket = join(socketDir, "daemon.sock");
  mkdirSync(socketDir, { recursive: true, mode: 0o700 });
  const socketStat = lstatSync(socketDir);
  if (!socketStat.isDirectory() || socketStat.uid !== process.getuid!() || socketStat.mode & 0o077)
    throw new Error("Brief socket directory must be private and owned by the current user.");
  if (existsSync(socket)) unlinkSync(socket);

  const orm = openDatabase(join(home, "scheduler.sqlite"));
  importLegacyChannels(orm);
  const db = orm.$client;
  const scheduler = createScheduler(db);
  db.run("UPDATE deliveries SET state='uncertain' WHERE state='sending'");

  const known = new Set<string>();

  function apply(dir: string, specs: Schedule[]) {
    const result = scheduler.apply(dir, specs);
    known.add(dir);
    return result;
  }

  /** Load schedules for newly registered projects and cancel pending work for removed projects. */
  async function discover() {
    const registered = new Set<string>();
    for (const path of (await catalog()).values()) {
      try {
        const dir = realpathSync(path);
        registered.add(dir);
        if (!known.has(dir)) apply(dir, projectSettings(dir).schedule);
      } catch (e) {
        console.error(path, errorText(e));
      }
    }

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

  // A failed catalog scan leaves the last applied schedules available for dispatch.
  const refreshCatalog = () => discover().catch((error) => console.error(errorText(error)));
  await refreshCatalog();
  const activations = openActivationQueue(join(home, "queue.sqlite"), scheduler);

  let stopping = false;
  const polling = new AbortController();
  const connections = adapters();
  const receivers = [...connections].map(async ([name, adapter]) => {
    while (!stopping && adapter.poll) {
      try {
        await adapter.poll(
          (message) => receiveReply(orm, message),
          AbortSignal.any([polling.signal, AbortSignal.timeout(15000)]),
        );
      } catch {
        if (!stopping) {
          console.error(
            `Could not receive updates from ${name}. Check the connection configuration.`,
          );
          await Bun.sleep(1000);
        }
      }
    }
  });

  function stop(signal?: NodeJS.Signals) {
    if (stopping) return;
    stopping = true;
    polling.abort();
    // Either signal now uses its default action, even if the CLI started the drain.
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    activations.worker.pause();
    const hint = process.stderr.isTTY
      ? `Press Ctrl-C${signal === "SIGINT" ? " again" : ""} to exit immediately.`
      : "Send SIGTERM to exit immediately.";
    console.error("Draining active work. " + hint);
    setTimeout(() => {
      console.error("Brief shutdown timed out.");
      process.exit(1);
    }, shutdownTimeout);
  }

  function context(project: string) {
    return {
      db: orm,
      project,
      scheduler,
      apply,
      stop,
    };
  }

  const server = Bun.serve({
    unix: socket,
    async fetch(req) {
      try {
        if (req.method !== "POST" || req.headers.has("origin"))
          return new Response(null, { status: 403 });
        if (new URL(req.url).pathname.startsWith("/trpc/")) {
          return fetchRequestHandler({
            endpoint: "/trpc",
            req,
            router,
            allowMethodOverride: true,
            createContext: () =>
              context(decodeURIComponent(req.headers.get("x-brief-project") ?? "")),
          });
        }
        if (new URL(req.url).pathname === "/request")
          return Response.json(await legacyRequest(req, context));
        return new Response(null, { status: 404 });
      } catch (e) {
        return Response.json({ error: errorText(e) }, { status: 400 });
      }
    },
  });

  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  console.log(`Brief listening on ${socket}`);

  // Refresh the catalog periodically and send one alert at a time.
  let discovery = Date.now();
  let delivery: Promise<void> | undefined;
  while (!stopping) {
    try {
      if (Date.now() - discovery > 30000) {
        await refreshCatalog();
        discovery = Date.now();
      }

      await activations.dispatch();
      if (!delivery)
        delivery = deliver(db, connections)
          .catch(console.error)
          .finally(() => {
            delivery = undefined;
          });
    } catch (e) {
      console.error(errorText(e));
    }
    await Bun.sleep(250);
  }

  // Active harnesses can still call project tools while the worker drains.
  await activations.close();
  await server.stop();
  await Promise.all([delivery, ...receivers]);
  db.close();
  closeSync(lock);
  process.exit(0);
}
