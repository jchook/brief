import { expect, test } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("user defaults persist across commands and environment overrides are temporary", () => {
  const root = mkdtempSync(join(tmpdir(), "brief-config-"));
  const cli = join(import.meta.dir, "../../src/brief.ts");
  const env = {
    ...process.env,
    HOME: root,
    XDG_CONFIG_HOME: join(root, "settings"),
    XDG_DATA_HOME: join(root, "data"),
    BRIEF_HOME: "",
    BRIEF_HARNESS: "",
  };
  let cwd = root;
  function run(...args: string[]) {
    return Bun.spawnSync([process.execPath, cli, ...args], { env, cwd });
  }
  function brief(...args: string[]) {
    const result = run(...args);
    if (result.exitCode) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  }
  try {
    const file = join(env.XDG_CONFIG_HOME, "brief", "config.json");
    const defaultHome = join(env.XDG_DATA_HOME, "brief");
    expect(brief("config", "init")).toBe(file);
    expect(brief("config", "get", "home")).toBe(defaultHome);
    brief("config", "set", "home", "my projects");
    cwd = env.XDG_CONFIG_HOME;
    brief("config", "set", "harness", "pi");
    expect(run("config", "init").exitCode).not.toBe(0);
    expect(run("config", "set", "unknown", "test").exitCode).not.toBe(0);
    expect(run("config", "set", "home", " ").exitCode).not.toBe(0);
    const home = join(root, "my projects");
    expect(brief("init", "trainer", "Review my workouts.")).toBe(join(home, "projects", "trainer"));
    env.BRIEF_HOME = join(root, "override");
    env.BRIEF_HARNESS = "custom";
    expect(JSON.parse(brief("config"))).toEqual({
      home: env.BRIEF_HOME,
      harness: "custom",
      roots: [],
    });
    expect(brief("ls", "--json")).toBe("[]");
    env.BRIEF_HOME = env.BRIEF_HARNESS = "";
    expect(JSON.parse(brief("config"))).toEqual({ home, harness: "pi", roots: [] });
    brief("config", "unset", "home");
    expect(JSON.parse(brief("config"))).toEqual({ home: defaultHome, harness: "pi", roots: [] });
    writeFileSync(file, "{");
    const invalid = run("ls");
    expect(invalid.exitCode).not.toBe(0);
    expect(invalid.stderr.toString()).toContain(file);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
