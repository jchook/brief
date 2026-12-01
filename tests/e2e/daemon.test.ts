import { Database } from "bun:sqlite";
import { Brief } from "brief";
import { daemonSocketDir } from "../../src/service/socket.ts";
import { expect, test } from "bun:test";
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import pkg from "../../package.json";

test("the daemon resumes pending wake-ups after a restart", async () => {
  const checkout = join(import.meta.dir, "../..");
  const root = realpathSync(mkdtempSync(join(tmpdir(), "brief-test-")));
  // Copy the package so checkout-local projects cannot participate in discovery.
  for (const file of [...pkg.files, "package.json"])
    cpSync(join(checkout, file), join(root, file), { recursive: true });
  symlinkSync(join(checkout, "node_modules"), join(root, "node_modules"));
  const home = join(root, "data"),
    cli = join(root, pkg.bin.brief),
    stub = join(root, "harness");
  const a = join(home, "projects", "alpha"),
    b = join(home, "projects", "beta");
  writeFileSync(
    stub,
    '#!/bin/sh\nif [ "$1" = "--model" ]; then echo "$2" > selected-model; shift 2; fi\nif [ "$1" = "--thinking" ]; then echo "$2" > selected-level; shift 2; fi\nif [ "$1" = "--config" ]; then cp "$2" overlay; shift 2; fi\nprintf "%s\\n" "$2" >> log\ncase "$2" in *"Activation note: hold") touch entered; while [ ! -e release ]; do sleep .1; done;; esac\n',
  );
  chmodSync(stub, 0o700);
  const env = {
    ...process.env,
    BRIEF_HOME: home,
    BRIEF_HARNESS: stub,
    BRIEF_PROJECT_DIR: a,
    BRIEF_TEST_BUN: process.execPath,
    BRIEF_TEST_CLI: cli,
    BRIEF_TELEGRAM_TOKEN: "test-only",
    BRIEF_TELEGRAM_OWNERS: JSON.stringify({ [a]: ["test-owner", "second"], [b]: ["test-owner"] }),
  };
  const preload = join(root, "preload.ts");
  writeFileSync(
    preload,
    `import {appendFileSync, writeFileSync} from "node:fs";
    import {Worker} from "bunqueue/client";
    const now = Date.now;
    let offset = 0;
    Date.now = () => now() + offset;
    process.on("SIGUSR2", () => { offset += 31000; });
    // Release the fixture harness exactly when the daemon begins draining its worker.
    const close = Worker.prototype.close;
    Worker.prototype.close = function (...args) {
      writeFileSync(${JSON.stringify(join(a, "draining"))}, "");
      return close.apply(this, args);
    };
    const original=globalThis.fetch;
    globalThis.fetch=(url,options)=>{
      if (!String(url).startsWith("https://api.telegram.org/")) return original(url,options);
      appendFileSync(${JSON.stringify(join(root, "notifications"))}, options.body + "\\n");
      return Promise.resolve(Response.json({ok:true}));
    };`,
  );
  function command(...args: string[]) {
    const r = Bun.spawnSync([process.execPath, cli, ...args], { env, cwd: root });
    if (r.exitCode) throw new Error(r.stderr.toString());
    return r.stdout.toString();
  }
  function start(shutdownTimeout = "30s") {
    return Bun.spawn([process.execPath, "--preload", preload, cli, "serve"], {
      env: { ...env, BRIEF_SHUTDOWN_TIMEOUT: shutdownTimeout },
      cwd: root,
      detached: true,
      stdout: "ignore",
      stderr: "inherit",
    });
  }
  async function until(check: () => boolean | Promise<boolean>) {
    const end = Date.now() + 12000;
    while (Date.now() < end) {
      if (await check()) return;
      await Bun.sleep(75);
    }
    throw new Error("Timed out: " + check);
  }
  command("init", "alpha", "Observe timing.");
  command("init", "beta", "Observe independent runs.");
  // Beta uses the original single-file project layout.
  rmSync(join(b, "RUN.md"));
  writeFileSync(join(b, "AGENTS.md"), "Observe independent runs.");
  // Seed the original tables before the daemon adopts them into its migration history.
  const previous = new Database(join(home, "scheduler.sqlite"), { create: true });
  previous.run(`CREATE TABLE activity(id INTEGER PRIMARY KEY, project TEXT NOT NULL,
    created_at TEXT NOT NULL, text TEXT NOT NULL);
    CREATE INDEX activity_project_id ON activity(project, id);
    INSERT INTO activity VALUES(1,'beta','2025-05-01T12:00:00.000Z','Initial plan');`);
  previous.run(`CREATE TABLE wakes(id TEXT PRIMARY KEY, dir TEXT NOT NULL, at INTEGER NOT NULL,
    deadline INTEGER NOT NULL, note TEXT NOT NULL, state TEXT NOT NULL, detail TEXT, reviewed INTEGER DEFAULT 0,
    rule TEXT, attempts INTEGER DEFAULT 0, retry_at INTEGER DEFAULT 0);`);
  const future = Date.now() + 3600000;
  previous.run("INSERT INTO wakes(id,dir,at,deadline,note,state) VALUES(?,?,?,?,?,?)", [
    "existing",
    a,
    future,
    future,
    "Review next week",
    "pending",
  ]);
  previous.close();
  const feedItems = new Brief({ home, project: a }).rpc.feedItems;
  let daemon = start();
  const client = new Client({ name: "scheduler-test", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [cli, "mcp", "--project", a],
    cwd: root,
    env: { ...env } as Record<string, string>,
  });
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const result = await client.callTool({ name, arguments: args });
    const text = (result.content as { text: string }[])[0].text;
    if (result.isError) throw new Error(text);
    return JSON.parse(text);
  };
  async function ready() {
    await until(() => {
      try {
        return JSON.parse(command("serve", "status")).pid === daemon.pid;
      } catch {
        return false;
      }
    });
  }
  try {
    await ready();
    await client.connect(transport);
    const alphaWakes = new Brief({ home, project: a }).rpc.wakeups;
    const betaWakes = new Brief({ home, project: b }).rpc.wakeups;
    expect(await alphaWakes.list.query()).toMatchObject([{ id: "existing", state: "pending" }]);
    expect(await betaWakes.cancel.mutate({ ids: ["existing"] })).toEqual({ changed: 0 });
    expect(await alphaWakes.cancel.mutate({ ids: ["existing", "existing"] })).toEqual({
      changed: 1,
    });
    const legacy = await fetch("http://localhost/request", {
      unix: join(daemonSocketDir(home), "daemon.sock"),
      method: "POST",
      body: JSON.stringify({ action: "project_feed_get", args: {}, project: a }),
    });
    expect(legacy.status).toBe(200);
    expect(await legacy.json()).toEqual(await feedItems.latest.query());
    expect((await client.listTools()).tools.map((t) => t.name)).toContain("wakeups.schedule");
    expect(await feedItems.latest.query()).toMatchObject([
      { project: "beta", text: "Initial plan", urgency: "normal" },
    ]);
    await expect(call("feedItems.create", { text: "Silent" })).rejects.toThrow("disabled");
    writeFileSync(
      join(a, "brief.toml"),
      '[agents.default]\nmodel = "fixture/coach"\nthinking = "medium"\n[agents.researcher]\nmodel = "fixture/research"\nthinking = "high"\n[feed]\nchattiness = 5\ndescription = "Plans workouts"\n',
    );
    const reader = new Client({ name: "beta-reader", version: "1" });
    await reader.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [cli, "mcp", "--project", b],
        cwd: root,
        env: { ...env } as Record<string, string>,
      }),
    );
    try {
      const projects = await reader.callTool({ name: "projects.list", arguments: {} });
      expect(JSON.parse((projects.content as { text: string }[])[0].text)).toContainEqual({
        name: "alpha",
        description: "Plans workouts",
        path: a,
      });
      const post = await call("feedItems.create", { text: "Long run moved to Wednesday." });
      const feed = await reader.callTool({
        name: "feedItems.latest",
        arguments: { projects: ["alpha"] },
      });
      expect(JSON.parse((feed.content as { text: string }[])[0].text)).toEqual([post]);
      const later = await feedItems.create.mutate({ text: "Start time confirmed." });
      expect(JSON.parse(command("feed", "alpha", "beta", "--limit", "1", "--json"))).toEqual([
        later,
      ]);
      expect(command("feed", "alpha")).toContain(post.text);
      expect(command("feed", "unknown")).toContain("No updates");
      expect(
        await call("feedItems.latest", { projects: ["alpha"], after_id: 0, limit: 1 }),
      ).toEqual([post]);
      expect(await call("feedItems.latest", { after_id: post.id })).toEqual([later]);
    } finally {
      await reader.close();
    }
    const newRule = {
      name: "weekly-review",
      cron: "0 9 * * FRI",
      timezone: "America/New_York",
      tolerance: "2h",
      note: "Friday review",
    };
    const [rule] = await call("schedules.set", newRule);
    expect(rule.next).toBe(JSON.parse(command("schedule", "reload"))[0].next);
    expect(readFileSync(join(a, "brief.toml"), "utf8")).toContain("FRI");
    const saved = readFileSync(join(a, "brief.toml"), "utf8");
    expect(Bun.TOML.parse(saved)).toMatchObject({
      agents: { default: { model: "fixture/coach", thinking: "medium" } },
      feed: { chattiness: 5, description: "Plans workouts" },
    });
    writeFileSync(join(a, "brief.toml"), "invalid [");
    expect(() => command("schedule", "reload")).toThrow();
    writeFileSync(join(a, "brief.toml"), saved);
    await call("wakeups.schedule", { after: "0s", note: "hold" });
    await until(() => existsSync(join(a, "entered")));
    expect(readFileSync(join(a, "selected-model"), "utf8").trim()).toBe("fixture/coach");
    expect(readFileSync(join(a, "selected-level"), "utf8").trim()).toBe("medium");
    expect(JSON.parse(readFileSync(join(a, "overlay"), "utf8"))).toEqual({
      task: { agentModelOverrides: { researcher: "fixture/research:high" } },
    });
    expect(() => command("run", "alpha", "overlap")).toThrow("already has a running");
    await call("wakeups.schedule", { after: "0s", tolerance: "400ms", note: "expire" });
    await call("wakeups.schedule", { after: "0s", note: "follow-up" });
    const beta = Bun.spawnSync(
      [process.execPath, cli, "wake", "--after", "0s", "--note", "independent"],
      {
        env: { ...env, BRIEF_PROJECT_DIR: b },
        cwd: b,
      },
    );
    expect(beta.exitCode).toBe(0);
    await until(() => existsSync(join(b, "log")));
    expect(readFileSync(join(b, "log"), "utf8")).toContain(
      "this project's AGENTS.md and HANDOFF.md",
    );
    // A terminal sends Ctrl-C to the whole foreground process group.
    process.kill(-daemon.pid, "SIGINT");
    await until(() => existsSync(join(a, "draining")));
    expect(JSON.parse(command("serve", "status")).running).toBeGreaterThan(0);
    daemon.kill("SIGTERM");
    await until(() => daemon.exitCode !== null || daemon.signalCode !== null);
    expect(await daemon.exited).toBe(143);
    rmSync(join(a, "draining"));
    const registry = join(home, "projects.list");
    writeFileSync(registry, "relative/path\n");
    daemon = start();
    await ready();
    writeFileSync(registry, "");
    expect(JSON.parse(command("feed", "--json"))).toHaveLength(3);
    expect(() => command("run", "alpha", "still locked")).toThrow("already has a running");
    await until(async () => (await call("wakeups.missed")).length === 1);
    expect(readFileSync(join(a, "log"), "utf8")).not.toContain("Activation note: follow-up");
    writeFileSync(join(a, "release"), "");
    await until(async () =>
      (await call("wakeups.list")).some((r: any) => r.note === "follow-up" && r.state === "done"),
    );
    const log = readFileSync(join(a, "log"), "utf8");
    expect(log).toContain(`You are running the Brief project "alpha" in "${a}"`);
    expect(log).toContain("this project's RUN.md and HANDOFF.md");
    expect(log.match(/Activation note: follow-up/g)?.length).toBe(1);
    expect(log).not.toContain("Activation note: expire");
    const [missed] = await call("wakeups.missed");
    expect(missed.note).toBe("expire");
    expect(JSON.parse(command("wake", "ack", missed.id)).changed).toBe(1);
    expect(await call("wakeups.missed")).toEqual([]);
    const pending = await call("wakeups.schedule", { after: "1h", note: "cancel" });
    expect(JSON.parse(command("wake", "cancel", pending.id)).changed).toBe(1);

    // Make both the refresh and the recorded wake due while the registry is invalid.
    const scheduled = await call("wakeups.schedule", {
      after: "30s",
      note: "during catalog failure",
    });
    writeFileSync(registry, "relative/path\n");
    daemon.kill("SIGUSR2");
    await until(() =>
      readFileSync(join(a, "log"), "utf8").includes("Activation note: during catalog failure"),
    );
    writeFileSync(registry, "");
    await until(async () =>
      (await call("wakeups.list")).some((r: any) => r.id === scheduled.id && r.state === "done"),
    );

    const subscriptions = new Brief({ home, project: a }).rpc.subscriptions;
    expect(JSON.parse(command("subscriptions", "set", "normal", "test-owner"))).toMatchObject({
      recipient: "test-owner",
      minUrgency: "normal",
    });
    await subscriptions.set.mutate({ project: "alpha", recipient: "second", minUrgency: "off" });
    expect(await subscriptions.list.query({ project: "beta" })).toEqual([
      { recipient: "test-owner", minUrgency: "high" },
    ]);
    expect(await feedItems.create.mutate({ text: "Routine note", urgency: "low" })).toMatchObject({
      urgency: "low",
    });
    const notified = () =>
      existsSync(join(root, "notifications"))
        ? readFileSync(join(root, "notifications"), "utf8")
            .trim()
            .split("\n")
            .map((line) => JSON.parse(line))
        : [];
    expect(notified()).toEqual([]);
    await feedItems.create.mutate({ text: "Next week's plan changed" });
    await until(() => notified().length === 1);
    const betaItems = new Brief({ home, project: b }).rpc.feedItems;
    await expect(
      betaItems.create.mutate({ text: "Critical at zero", urgency: "critical" }),
    ).rejects.toThrow("disabled");
    writeFileSync(join(b, "brief.toml"), "[feed]\nchattiness = 1");
    for (const urgency of ["low", "normal", "high"] as const) {
      await expect(betaItems.create.mutate({ text: "Routine", urgency })).rejects.toThrow(
        "critical",
      );
    }
    await betaItems.create.mutate({
      text: "A slot opened for the next ten minutes",
      urgency: "critical",
    });
    command("subscriptions", "set", "critical", "test-owner");
    expect(JSON.parse(command("alert", "Deadline today", "Please review")).urgency).toBe("high");
    const post = await call("feedItems.create", { text: "Deadline today", urgency: "critical" });
    await until(() => notified().length === 3);
    expect(notified().sort((a, b) => a.text.localeCompare(b.text))).toEqual([
      { chat_id: "test-owner", text: "A slot opened for the next ten minutes" },
      { chat_id: "test-owner", text: "Deadline today" },
      { chat_id: "test-owner", text: "Next week's plan changed" },
    ]);
    expect(await feedItems.latest.query({ projects: ["alpha"], limit: 1 })).toEqual([post]);
    expect(
      JSON.parse(command("alert", "--critical", "Window open", "Confirm in five minutes")).urgency,
    ).toBe("critical");
    const terminated = await betaWakes.schedule.mutate({ after: "0s", note: "hold" });
    await until(() => existsSync(join(b, "entered")));
    daemon.kill("SIGTERM");
    await until(() => existsSync(join(a, "draining")));
    process.kill(-daemon.pid, "SIGINT");
    await until(() => daemon.exitCode !== null || daemon.signalCode !== null);
    expect(await daemon.exited).toBe(130);
    daemon = start("500ms");
    await ready();
    expect(await betaWakes.list.query()).toContainEqual(
      expect.objectContaining({ id: terminated.id, state: "uncertain" }),
    );
    writeFileSync(join(b, "release"), "");
    rmSync(join(a, "entered"));
    rmSync(join(a, "release"));
    const stalled = await alphaWakes.schedule.mutate({ after: "0s", note: "hold" });
    await until(() => existsSync(join(a, "entered")));
    command("serve", "stop");
    await until(() => daemon.exitCode !== null);
    expect(await daemon.exited).toBe(1);
    writeFileSync(join(a, "release"), "");
    rmSync(join(a, "draining"));
    daemon = start();
    await ready();
    expect(await alphaWakes.list.query()).toContainEqual(
      expect.objectContaining({ id: stalled.id, state: "uncertain" }),
    );
    writeFileSync(
      stub,
      `#!/bin/sh
touch finishing
while [ ! -e draining ]; do sleep .05; done
exec "$BRIEF_TEST_BUN" "$BRIEF_TEST_CLI" wake --after 0s --note "Next session"
`,
    );
    const finishing = await alphaWakes.schedule.mutate({ after: "0s", note: "Finish up" });
    await until(() => existsSync(join(a, "finishing")));
    command("serve", "stop");
    expect(await daemon.exited).toBe(0);
    const stopped = new Database(join(home, "scheduler.sqlite"), { readonly: true });
    try {
      expect(stopped.query("SELECT state FROM wakes WHERE id=?").get(finishing.id)).toEqual({
        state: "done",
      });
      expect(stopped.query("SELECT state FROM wakes WHERE note='Next session'").all()).toEqual([
        { state: "pending" },
      ]);
    } finally {
      stopped.close();
    }
  } finally {
    writeFileSync(join(a, "release"), "");
    writeFileSync(join(b, "release"), "");
    writeFileSync(join(a, "draining"), "");
    await client.close();
    if (daemon.exitCode === null) daemon.kill("SIGKILL");
    await daemon.exited;
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
