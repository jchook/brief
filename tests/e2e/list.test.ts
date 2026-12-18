import { expect, test } from "bun:test";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pkg from "../../package.json";

test("brief ls supports plain text, color, and JSON", () => {
  const checkout = join(import.meta.dir, "../..");
  const root = mkdtempSync(join(tmpdir(), "brief-ls-"));
  const home = join(root, "home");
  function brief(...args: string[]) {
    const result = Bun.spawnSync([process.execPath, join(root, pkg.bin.brief), ...args], {
      env: { ...process.env, XDG_CONFIG_HOME: join(root, "config"), BRIEF_HOME: home },
    });
    if (result.exitCode) throw new Error(result.stderr.toString());
    return result.stdout.toString();
  }
  try {
    for (const file of pkg.files)
      cpSync(join(checkout, file), join(root, file), { recursive: true });
    symlinkSync(join(checkout, "node_modules"), join(root, "node_modules"));
    expect(JSON.parse(brief("ls", "--json"))).toEqual([]);
    brief("--no-color", "init", "sample", "Test output.");
    const plain = brief("ls");
    expect(plain).toStartWith("PROJECT");
    expect(plain).not.toContain("\x1b");
    expect(brief("ls", "--no-color")).toBe(plain);
    const styled = brief("--color", "ls");
    expect(styled).toContain("\x1b[1msample");
    expect(styled).toBe(brief("ls", "--color"));
    expect(JSON.parse(brief("ls", "--color", "--json"))).toEqual([
      {
        name: "sample",
        state: "ready",
        summary: "Project objective recorded.",
        next: "Take the first step toward the objective.",
        path: join(home, "projects", "sample"),
      },
    ]);
    const dir = brief("create", "--prepare", "coach").trim();
    const agents = join(dir, "AGENTS.md");
    const run = join(dir, "RUN.md");
    expect(readFileSync(agents, "utf8")).toContain("When visiting");
    expect(readFileSync(run, "utf8")).toContain("## Interview");
    expect(brief("before-run")).toBe(brief("base-prompt"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("brief ls skips projects that failed to initialize", () => {
  const home = mkdtempSync(join(tmpdir(), "brief-init-"));
  const cli = join(import.meta.dir, "../../src/brief.ts");
  const env = { ...process.env, XDG_CONFIG_HOME: join(home, "config"), BRIEF_HOME: home };
  const name = "interrupted-" + crypto.randomUUID();
  try {
    const preload = join(home, "interrupt.ts");
    writeFileSync(
      preload,
      `import { mock } from "bun:test";
      import * as fs from "node:fs/promises";
      const original = fs.writeFile;
      mock.module("node:fs/promises", () => ({ ...fs, writeFile(path, ...args) {
        if (path.endsWith("/brief.toml")) throw new Error("Interrupted configuration write");
        return original(path, ...args);
      } }));`,
    );
    const init = Bun.spawnSync(
      [process.execPath, "--preload", preload, cli, "init", name, "Test"],
      { env },
    );
    expect(init.exitCode).not.toBe(0);
    expect(init.stderr.toString()).toContain("Interrupted configuration write");
    const list = Bun.spawnSync([process.execPath, cli, "ls", "--json"], { env });
    expect(list.exitCode).toBe(0);
    expect(JSON.parse(list.stdout.toString()).map((p: { name: string }) => p.name)).not.toContain(
      name,
    );
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("brief add and config add roots share discovery across homes", () => {
  const root = mkdtempSync(join(tmpdir(), "brief-roots-"));
  const cli = join(import.meta.dir, "../../src/brief.ts");
  const env = {
    ...process.env,
    XDG_CONFIG_HOME: join(root, "config"),
    BRIEF_HOME: join(root, "home"),
  };
  function brief(...args: string[]) {
    const result = Bun.spawnSync([process.execPath, cli, ...args], { cwd: root, env });
    if (result.exitCode) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  }
  function project(path: string) {
    const dir = join(root, path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "AGENTS.md"), "");
    return dir;
  }
  function paths() {
    return JSON.parse(brief("ls", "--json")).map((entry: { path: string }) => entry.path);
  }
  try {
    project("work");
    project("work/ignored");
    const alpha = project("work/projects/alpha");
    const beta = project("personal/beta");
    project("personal/alpha");
    brief("add", "work");
    brief("config", "add", "roots", "work");
    brief("config", "add", "roots", "personal");
    brief("add", "personal");
    expect(JSON.parse(brief("config", "get", "roots"))).toEqual([
      join(root, "work/projects"),
      join(root, "personal"),
    ]);
    expect(paths()).toEqual([alpha, beta]);
    const gamma = project("personal/gamma");
    const local = project("home/projects/alpha");
    expect(paths()).toEqual([local, beta, gamma]);
    const single = project("solo/alpha");
    brief("add", "solo/alpha");
    expect(paths()).toEqual([single, beta, gamma]);
    env.BRIEF_HOME = join(root, "new-home");
    expect(paths()).toEqual([alpha, beta, gamma]);
    brief("config", "remove", "roots", "work");
    expect(paths()).toEqual([join(root, "personal/alpha"), beta, gamma]);
    brief("config", "unset", "roots");
    expect(paths()).toEqual([]);
    mkdirSync(join(root, "empty"));
    expect(() => brief("add", "empty")).toThrow("No projects");
    brief("config", "add", "roots", "empty");
    const delta = project("empty/delta");
    expect(paths()).toEqual([delta]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
