#!/usr/bin/env bun
import { Command } from "@cliffy/command";
import { CompletionsCommand } from "@cliffy/command/completions";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { catalog, listProjects, projects, register, statusText } from "./projects.ts";

import { manual, harnessExecutable } from "./launch.ts";
import { request, show } from "./service/client.ts";
import { weekly } from "./scheduling/schedule.ts";

const basePromptReference =
  "At the start of each session, run `brief base-prompt` for current shared guidance unless its output is already in the activation prompt. If Brief is unavailable, continue using this file and HANDOFF.md.";
const readBasePrompt = () => readFile(join(import.meta.dir, "prompts", "base-prompt.md"), "utf8");

async function scaffold(dir: string, instructions: string, handoff: string, status: string) {
  const existing = (await catalog()).get(basename(dir));
  if (existing) throw new Error(`Project already exists at ${existing}`);
  await mkdir(projects, { recursive: true });

  // Reserve the name before writing so a second init cannot replace project records.
  await mkdir(dir);

  await Promise.all(["research", "reports"].map((folder) => mkdir(join(dir, folder))));
  await writeFile(join(dir, "HANDOFF.md"), handoff);
  await writeFile(join(dir, "STATUS.md"), status);
  await writeFile(
    join(dir, "AGENTS.md"),
    instructions.trimEnd() + "\n\n" + basePromptReference + "\n",
  );
  await writeFile(join(dir, "brief.toml"), weekly());

  // Configure the project’s MCP server for omp.
  await mkdir(join(dir, ".omp"));
  const mcp = { mcpServers: { brief: { command: "brief", args: ["mcp"] } } };
  await writeFile(join(dir, ".omp", "mcp.json"), JSON.stringify(mcp, null, 2) + "\n");
  console.log(dir);
}

async function init(name: string, dir: string, objective: string) {
  await scaffold(
    dir,
    `# ${name}

## Objective

${objective}

## Working procedure

Read HANDOFF.md at the start of each activation. Choose the next action that
best advances the objective. Check existing work before repeating it.
Keep supporting evidence in research/ and finished reports in reports/.
Before finishing, update HANDOFF.md with what changed, relevant file paths,
open questions, and the next useful action. If progress depends on a human
decision or future event, record that dependency and finish.
`,
    `# Handoff

New project. Read the objective in AGENTS.md, then take the first useful step.
`,
    statusText("ready", "Project objective recorded.", "Take the first step toward the objective."),
  );
}

const projectName = /^[a-z0-9][a-z0-9._-]*$/i;

const cli = new Command()
  .name("brief")
  .description(`Work on long-term projects with an AI assistant.

Get started
  brief create trainer "Each week, adjust my workout plan based on what I logged."
  brief ls                    # See project status and next steps
  brief run trainer           # Run one session now
  brief serve -d              # Start the scheduler in the background`)
  .globalOption("--color", "Force styled output, even when stdout is redirected.")
  .globalOption("--no-color", "Disable styled output.")
  .globalType("project", ({ value }) => {
    if (!projectName.test(value)) {
      throw new Error(
        "Project names must start with a letter or digit and contain only letters, digits, dots, underscores, or hyphens.",
      );
    }
    return value;
  })
  .action(function () {
    this.showHelp();
  })

  .command("base-prompt", "Print the current shared instructions for a project session.")
  .action(async () => {
    process.stdout.write(await readBasePrompt());
  })

  .command("ls", "List projects and their current status.")
  .option("--json", "Print project records as a JSON array.")
  .action(listProjects)

  .command("add <path:file>", "Register an existing project directory.")
  .action(async (_, path) => {
    await register(path);
  })

  .command(
    "create <project:project> [idea:string]",
    "Work with your harness to define a project and its recurring procedure.",
  )
  .option("--prepare", "Create the intake files for an existing harness session.")
  .action(async ({ prepare }, name, idea) => {
    if (!prepare && (!process.stdin.isTTY || !process.stdout.isTTY)) {
      throw new Error(
        "Open a terminal for the project interview, or use --prepare to set up the project in an existing harness session.",
      );
    }

    const executable = prepare ? undefined : harnessExecutable();
    const dir = join(projects, name);
    const instructions = await readFile(join(import.meta.dir, "prompts", "onboarding.md"), "utf8");
    const handoff = [
      "# Handoff",
      idea?.trim()
        ? `Starting idea from the owner:\n\n${idea.trim()}`
        : "Ask the owner for their starting idea.",
      "The interactive intake is pending. Follow the interview in AGENTS.md.",
    ].join("\n\n");
    await scaffold(
      dir,
      instructions,
      handoff + "\n",
      statusText("intake", "Project interview pending.", "Continue the interview with the owner."),
    );

    if (executable) {
      await manual(
        dir,
        "Read AGENTS.md and HANDOFF.md. Begin the project interview with me.",
        true,
      );
    }
  })

  .command(
    "init <project:project> <objective:string>",
    "Create a project with a long-term objective.",
  )
  .action(async (_, name, objective) => {
    if (!objective.trim()) throw new Error("Provide a non-empty objective.");
    await init(name, join(projects, name), objective.trim());
  })

  .command(
    "run <project:string:projects> [note:string]",
    "Start a non-interactive harness session in a project.",
  )
  .complete("projects", async () => [...(await catalog()).keys()].sort())
  .action(async (_, name, note) => {
    const dir = (await catalog()).get(name);
    if (!dir) throw new Error(`Unknown project "${name}". See brief ls.`);
    await manual(dir, note);
  })

  .command(
    "serve",
    new Command()
      .description("Dispatch project wake-ups and owner alerts.")
      .option("-d, --detach", "Start in the background.")
      .action(async ({ detach }) => {
        const service = await import("./service/daemon.ts");
        if (detach) show(await service.detach());
        else await service.serve();
      })

      .command("status", "Show daemon status.")
      .action(async () => show(await request("status")))

      .command("stop", "Stop the daemon.")
      .action(async () => show(await request("stop"))),
  )

  .command("mcp", "Expose project tools over MCP stdio.")
  .option("--project <path:file>", "Bind to a registered project directory.")
  .action(async ({ project }) => {
    await (await import("./mcp.ts")).mcp(project);
  })

  .command(
    "schedule",
    new Command()
      .description("Manage recurring project schedules.")

      .command("reload", "Apply brief.toml and print the next occurrences.")
      .action(async () => show(await request("reload"))),
  )

  .command(
    "wake",
    new Command()
      .description("Schedule and inspect project wake-ups.")
      .option("--at <timestamp:string>", "Start time including timezone.")
      .option("--after <duration:string>", "Delay such as 2h.")
      .option("--tolerance <duration:string>", "Allowed lateness (default 1m).")
      .option("--note <text:string>", "Instructions for this invocation.", { required: true })
      .action(async ({ at, after, tolerance, note }) =>
        show(await request("wake", { at, after, tolerance, note })),
      )

      .command("ls", "List wake-ups.")
      .action(async () => show(await request("list")))

      .command("missed", "List unreviewed missed work.")
      .action(async () => show(await request("missed")))

      .command("ack <ids...:string>", "Acknowledge missed work.")
      .action(async (_, ...ids) => show(await request("ack", { ids })))

      .command("cancel <ids...:string>", "Cancel pending work.")
      .action(async (_, ...ids) => show(await request("cancel", { ids }))),
  )

  .command(
    "alert <subject:string> <body:string>",
    "Queue an urgent message for the project owners.",
  )
  .action(async (_, subject, body) => show(await request("alert", { subject, body })))

  .command("deliveries", "Show outbound alert delivery status.")
  .action(async () => show(await request("deliveries")))

  .command("completions", new CompletionsCommand());

try {
  await cli.parse(Bun.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
