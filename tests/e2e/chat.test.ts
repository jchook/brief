import { expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("brief chat resumes the most recently updated session for that project", () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "brief-chat-")));
  const sessions = join(root, "sessions");
  const harness = join(root, "harness");
  const env = {
    ...process.env,
    XDG_CONFIG_HOME: join(root, "config"),
    BRIEF_HOME: root,
    BRIEF_HARNESS: harness,
    PI_CODING_AGENT_SESSION_DIR: sessions,
  };
  function brief(...args: string[]) {
    const result = Bun.spawnSync(
      [process.execPath, join(import.meta.dir, "../../src/brief.ts"), ...args],
      { env },
    );
    if (result.exitCode) throw new Error(result.stderr.toString());
    return result.stdout.toString().trim();
  }
  try {
    writeFileSync(
      harness,
      `#!${process.execPath}
if (process.cwd() !== process.env.BRIEF_PROJECT_DIR || process.env.PWD !== process.cwd())
  process.exit(1);
for (const arg of process.argv.slice(2)) console.log(arg);
`,
      { mode: 0o700 },
    );
    const dir = brief("init", "chat-fixture", "Review the weekly plan.");
    expect(brief("chat", "chat-fixture")).toBe("");
    mkdirSync(sessions);
    for (const [name, cwd, time] of [
      ["terminal", dir, 1],
      ["scheduled", dir, 2],
      ["other", root, 3],
    ] as const) {
      const path = join(sessions, name + ".jsonl");
      writeFileSync(path, JSON.stringify({ type: "session", cwd, id: name }) + "\n");
      utimesSync(path, time, time);
    }
    expect(brief("chat", "chat-fixture")).toBe("--resume\n" + join(sessions, "scheduled.jsonl"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
