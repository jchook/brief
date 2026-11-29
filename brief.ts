#!/usr/bin/env bun
import { Command } from "@cliffy/command";
import { CompletionsCommand } from "@cliffy/command/completions";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { catalog, listProjects, projects, register, statusText } from "./projects.ts";

const basePromptReference = "At the start of each session, run `brief base-prompt` for current shared guidance unless its output is already in the activation prompt. If Brief is unavailable, continue using this file and HANDOFF.md.";
const readBasePrompt = () => readFile(join(import.meta.dir, "base-prompt.md"), "utf8");

async function scaffold(dir: string, instructions: string, handoff: string, status: string) {
  const existing = (await catalog()).get(basename(dir));
  if (existing) throw new Error(`Project already exists at ${existing}`);
  await mkdir(projects, { recursive: true });
  // Reserve the name before writing so a second init cannot replace project records.
  await mkdir(dir);
  await Promise.all(["research", "reports"].map(folder => mkdir(join(dir, folder))));
  await writeFile(join(dir, "HANDOFF.md"), handoff);
  await writeFile(join(dir, "STATUS.md"), status);
  await writeFile(join(dir, "AGENTS.md"), instructions.trimEnd() + "\n\n" + basePromptReference + "\n");
  console.log(dir);
}

async function init(name: string, dir: string, objective: string) {
  await scaffold(dir, `# ${name}

## Objective

${objective}

## Working procedure

Read HANDOFF.md at the start of each activation. Choose the next action that
best advances the objective. Check existing work before repeating it.
Keep supporting evidence in research/ and finished reports in reports/.
Before finishing, update HANDOFF.md with what changed, relevant file paths,
open questions, and the next useful action. If progress depends on a human
decision or future event, record that dependency and finish.
`, `# Handoff

New project. Read the objective in AGENTS.md, then take the first useful step.
`, statusText("ready", "Project objective recorded.", "Take the first step toward the objective."));
}

function harnessExecutable() {
  const name = process.env.BRIEF_HARNESS || "omp";
  const executable = Bun.which(name);
  if (!executable) {
    throw new Error(`Cannot find harness "${name}". Install it on PATH or set BRIEF_HARNESS to a compatible executable such as pi.`);
  }
  return executable;
}

async function launch(executable: string, dir: string, prompt: string, interactive: boolean) {
  const args = interactive ? [prompt] : ["-p", prompt];
  const child = Bun.spawn([executable, ...args], {
    cwd: dir, stdin: interactive ? "inherit" : "ignore", stdout: "inherit", stderr: "inherit",
  });
  process.exitCode = await child.exited;
}

async function run(dir: string, note?: string) {
  await readFile(join(dir, "AGENTS.md"), "utf8");
  const prompt = [
    "Review AGENTS.md and HANDOFF.md, then advance your project objective.",
    "Current output of `brief base-prompt`:\n\n" + (await readBasePrompt()).trimEnd(),
    note && `Activation note: ${note}`,
  ].filter(Boolean).join("\n\n");
  await launch(harnessExecutable(), dir, prompt, false);
}

const projectName = /^[a-z0-9][a-z0-9._-]*$/i;

const cli = new Command()
  .name("brief")
  .description("Create project directories and launch a harness to advance their objectives.")
  .globalType("project", ({ value }) => {
    if (!projectName.test(value)) {
      throw new Error("Project names must start with a letter or digit and contain only letters, digits, dots, underscores, or hyphens.");
    }
    return value;
  })
  .action(function () { this.showHelp(); })
  .command("base-prompt", "Print the current shared instructions for a project session.")
  .action(async () => { process.stdout.write(await readBasePrompt()); })
  .command("ls", "List projects and their current status.")
  .action(listProjects)
  .command("add <path:file>", "Register an existing project directory.")
  .action(async (_, path) => { await register(path); })
  .command("create <project:project> [idea:string]", "Work with your harness to define a project and its recurring procedure.")
  .option("--prepare", "Create the intake files for an existing harness session.")
  .action(async ({ prepare }, name, idea) => {
    if (!prepare && (!process.stdin.isTTY || !process.stdout.isTTY)) {
      throw new Error("Open a terminal for the project interview, or use --prepare to set up the project in an existing harness session.");
    }
    const executable = prepare ? undefined : harnessExecutable();
    const dir = join(projects, name);
    const instructions = await readFile(join(import.meta.dir, "onboarding.md"), "utf8");
    const handoff = [
      "# Handoff",
      idea?.trim() ? `Starting idea from the owner:\n\n${idea.trim()}` : "Ask the owner for their starting idea.",
      "The interactive intake is pending. Follow the interview in AGENTS.md.",
    ].join("\n\n");
    await scaffold(dir, instructions, handoff + "\n", statusText("intake", "Project interview pending.", "Continue the interview with the owner."));
    if (executable) {
      await launch(executable, dir, "Read AGENTS.md and HANDOFF.md. Begin the project interview with me.", true);
    }
  })
  .command("init <project:project> <objective:string>", "Create a project with a long-term objective.")
  .action(async (_, name, objective) => {
    if (!objective.trim()) throw new Error("Provide a non-empty objective.");
    await init(name, join(projects, name), objective.trim());
  })
  .command("run <project:string:projects> [note:string]", "Start a non-interactive harness session in a project.")
  .complete("projects", async () => [...(await catalog()).keys()].sort())
  .action(async (_, name, note) => {
    const dir = (await catalog()).get(name);
    if (!dir) throw new Error(`Unknown project "${name}". See brief ls.`);
    await run(dir, note);
  })
  .command("completions", new CompletionsCommand());

try {
  await cli.parse(Bun.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
