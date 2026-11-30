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

test("project wake-ups survive restart, expire individually, and reload through MCP", async () => {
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
    BRIEF_TELEGRAM_TOKEN: "test-only",
    BRIEF_TELEGRAM_OWNERS: JSON.stringify({ [a]: ["test-owner"] }),
  };
  const preload = join(root, "preload.ts");
  writeFileSync(
    preload,
    `const original=globalThis.fetch; globalThis.fetch=(url,options)=>String(url).startsWith("https://api.telegram.org/")?Promise.resolve(Response.json({ok:true})):original(url,options);`,
  );
  function command(...args: string[]) {
    const r = Bun.spawnSync([process.execPath, cli, ...args], { env, cwd: root });
    if (r.exitCode) throw new Error(r.stderr.toString());
    return r.stdout.toString();
  }
  function start() {
    return Bun.spawn([process.execPath, "--preload", preload, cli, "serve"], {
      env,
      cwd: root,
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
    expect((await client.listTools()).tools.map((t) => t.name)).toContain("schedule_wakeup");
    expect(await call("project_feed_get")).toEqual([]);
    await expect(call("project_feed_post", { text: "Silent" })).rejects.toThrow("disabled");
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
      const projects = await reader.callTool({ name: "list_projects", arguments: {} });
      expect(JSON.parse((projects.content as { text: string }[])[0].text)).toContainEqual({
        name: "alpha",
        description: "Plans workouts",
        path: a,
      });
      const post = await call("project_feed_post", { text: "Long run moved to Wednesday." });
      const feed = await reader.callTool({
        name: "project_feed_get",
        arguments: { projects: ["alpha"] },
      });
      expect(JSON.parse((feed.content as { text: string }[])[0].text)).toEqual([post]);
      const later = await call("project_feed_post", { text: "Start time confirmed." });
      expect(JSON.parse(command("feed", "alpha", "beta", "--limit", "1", "--json"))).toEqual([
        later,
      ]);
      expect(command("feed", "alpha")).toContain(post.text);
      expect(command("feed", "beta")).toContain("No updates");
      expect(await call("project_feed_get", { after_id: 0, limit: 1 })).toEqual([post]);
      expect(await call("project_feed_get", { after_id: post.id })).toEqual([later]);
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
    const [rule] = await call("set_schedule", newRule);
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
    await call("schedule_wakeup", { after: "0s", note: "hold" });
    await until(() => existsSync(join(a, "entered")));
    expect(readFileSync(join(a, "selected-model"), "utf8").trim()).toBe("fixture/coach");
    expect(readFileSync(join(a, "selected-level"), "utf8").trim()).toBe("medium");
    expect(JSON.parse(readFileSync(join(a, "overlay"), "utf8"))).toEqual({
      task: { agentModelOverrides: { researcher: "fixture/research:high" } },
    });
    expect(() => command("run", "alpha", "overlap")).toThrow("already has a running");
    await call("schedule_wakeup", { after: "0s", tolerance: "400ms", note: "expire" });
    await call("schedule_wakeup", { after: "0s", note: "follow-up" });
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
    daemon.kill("SIGKILL");
    await daemon.exited;
    daemon = start();
    await ready();
    expect(JSON.parse(command("feed", "--json"))).toHaveLength(2);
    expect(() => command("run", "alpha", "still locked")).toThrow("already has a running");
    await until(async () => (await call("list_missed_wakeups")).length === 1);
    expect(readFileSync(join(a, "log"), "utf8")).not.toContain("Activation note: follow-up");
    writeFileSync(join(a, "release"), "");
    await until(async () =>
      (await call("list_wakeups")).some((r: any) => r.note === "follow-up" && r.state === "done"),
    );
    const log = readFileSync(join(a, "log"), "utf8");
    expect(log).toContain(`You are running the Brief project "alpha" in "${a}"`);
    expect(log).toContain("this project's RUN.md and HANDOFF.md");
    expect(log.match(/Activation note: follow-up/g)?.length).toBe(1);
    expect(log).not.toContain("Activation note: expire");
    const [missed] = await call("list_missed_wakeups");
    expect(missed.note).toBe("expire");
    expect(JSON.parse(command("wake", "ack", missed.id)).changed).toBe(1);
    expect(await call("list_missed_wakeups")).toEqual([]);
    const pending = await call("schedule_wakeup", { after: "1h", note: "cancel" });
    expect(JSON.parse(command("wake", "cancel", pending.id)).changed).toBe(1);
    await call("alert_owner", { subject: "Deadline", body: "Please review." });
    await until(() => JSON.parse(command("deliveries"))[0]?.state === "sent");
    command("serve", "stop");
    expect(await daemon.exited).toBe(0);
  } finally {
    writeFileSync(join(a, "release"), "");
    await client.close();
    if (daemon.exitCode === null) daemon.kill("SIGKILL");
    await daemon.exited;
    rmSync(root, { recursive: true, force: true });
  }
}, 30000);
