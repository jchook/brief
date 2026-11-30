import { expect, test } from "bun:test";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pkg from "../../package.json";

test("ls selects plain, styled, or JSON output from the CLI flags", () => {
  const checkout = join(import.meta.dir, "../..");
  const root = mkdtempSync(join(tmpdir(), "brief-ls-"));
  const home = join(root, "home");
  function brief(...args: string[]) {
    const result = Bun.spawnSync([process.execPath, join(root, pkg.bin.brief), ...args], {
      env: { ...process.env, BRIEF_HOME: home },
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
