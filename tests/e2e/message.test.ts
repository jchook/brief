import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("the CLI reads messages from arguments, files, and the editor", () => {
  const root = mkdtempSync(join(tmpdir(), "brief-message-test-"));
  const env = {
    ...process.env,
    XDG_CONFIG_HOME: join(root, "config"),
    BRIEF_HOME: root,
    VISUAL: 'sh "test editor.sh"',
    EDITOR: "false",
  };
  const name = "message-test-" + crypto.randomUUID();
  const project = join(root, "projects", name);
  const cli = join(import.meta.dir, "../../src/brief.ts");
  function brief(...args: string[]) {
    const result = Bun.spawnSync([process.execPath, cli, ...args], { cwd: root, env });
    if (result.exitCode) throw new Error(result.stderr.toString());
    return result.stdout.toString();
  }
  try {
    writeFileSync(join(root, "test editor.sh"), 'printf "Two dinners left.\\nUse lentils." > "$1"');
    writeFileSync(join(root, "plan.md"), "Plan dinners.\n\nUse the pantry.\n");
    brief("init", name, "--file", "plan.md");
    expect(readFileSync(join(project, "RUN.md"), "utf8")).toContain(
      "Plan dinners.\n\nUse the pantry.",
    );
    brief("note", name, "-m", "Changed plans.");
    brief("note", name);
    const notes = () => readFileSync(join(project, "NOTES.md"), "utf8");
    const saved = notes();
    expect(saved).toContain("Changed plans.");
    expect(saved).toContain("Two dinners left.\nUse lentils.");
    expect(() => brief("note", name, "one", "--file", "plan.md")).toThrow("one message source");
    writeFileSync(join(root, "test editor.sh"), "exit 0");
    expect(() => brief("note", name)).toThrow("Empty message");
    writeFileSync(join(root, "test editor.sh"), "exit 1");
    expect(() => brief("note", name)).toThrow("Editor exited");
    expect(notes()).toBe(saved);
    const draft = brief("create", "--prepare", name + "-draft", "--file", "plan.md").trim();
    expect(readFileSync(join(draft, "HANDOFF.md"), "utf8")).toContain(
      "Plan dinners.\n\nUse the pantry.",
    );
    expect(brief("before-run")).toContain("NOTES.md");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
