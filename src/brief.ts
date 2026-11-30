#!/usr/bin/env bun
import { Command } from "@cliffy/command";
import { CompletionsCommand } from "@cliffy/command/completions";
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { catalog, listProjects, projects, register, statusText } from "./projects.ts";

import { readMessage, messageFlag, fileFlag, messageHelp, fileHelp } from "./message.ts";
import { manual, harnessExecutable, beforeRun } from "./launch.ts";
import { request, show } from "./service/client.ts";
import { weekly } from "./scheduling/schedule.ts";

function introduction(dir: string) {
  const name = basename(dir);
  return `# ${name}

This directory holds the ${name} Brief project. See STATUS.md for its latest
summary and next action. RUN.md describes its objective and working procedure.
When visiting from another project, use these files as background for your own
assignment. Follow RUN.md when explicitly asked to run ${name}.
`;
}

async function scaffold(dir: string, instructions: string, handoff: string, status: string) {
  const existing = (await catalog()).get(basename(dir));
  if (existing) throw new Error(`Project already exists at ${existing}`);
  await mkdir(projects, { recursive: true });

  // Reserve the name before writing so a second init cannot replace project records.
  await mkdir(dir);

  await Promise.all(["research", "reports"].map((folder) => mkdir(join(dir, folder))));
  await writeFile(join(dir, "HANDOFF.md"), handoff);
  await writeFile(join(dir, "STATUS.md"), status);
  await writeFile(join(dir, "RUN.md"), instructions);
  await writeFile(join(dir, "AGENTS.md"), introduction(dir));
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

New project. Read the objective in RUN.md, then take the first useful step.
`,
    statusText("ready", "Project objective recorded.", "Take the first step toward the objective."),
  );
}

async function projectDirectory(name: string) {
  const dir = (await catalog()).get(name);
  if (!dir) throw new Error(`Unknown project "${name}". See brief ls.`);
  return dir;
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

  .command("before-run", "Print shared instructions for an explicit project run.")
  .alias("base-prompt")
  .action(async () => {
    process.stdout.write(beforeRun());
  })

  .command("ls", "List projects and their current status.")
  .option("--json", "Print project records as a JSON array.")
  .action(listProjects)

  .command("feed [projects...:string]", "Read recent updates from all or selected projects.")
  .option("--limit <count:integer>", "Number of updates to show (1–100, default 25).")
  .option("--json", "Print updates as a JSON array.")
  .action(async ({ limit, json, color = process.stdout.isTTY }, ...names) => {
    const posts = await request("project_feed_get", {
      projects: names.length ? names : undefined,
      limit,
    });
    if (json) return show(posts);
    if (!posts.length)
      return console.log("No updates yet" + (names.length ? " from the selected projects." : "."));
    const clean = (value: string) =>
      value.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, "");
    const blocks = posts.map(({ project, created_at, text }) => {
      const date = new Date(created_at).toLocaleString();
      const name = clean(project).replaceAll("\n", " ");
      const header = color ? `\x1b[1m${name}\x1b[0m  \x1b[2m${date}\x1b[0m` : name + "  " + date;
      return header + "\n  " + clean(text).replaceAll("\n", "\n  ");
    });
    console.log(blocks.join("\n\n"));
  })

  .command("add <path:file>", "Register an existing project directory.")
  .action(async (_, path) => {
    await register(path);
  })

  .command(
    "create <project:project> [idea:string]",
    "Work with your harness to define a project and its recurring procedure.",
  )
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .option("--prepare", "Create the intake files for an existing harness session.")
  .action(async ({ prepare, ...options }, name, idea) => {
    if (!prepare && (!process.stdin.isTTY || !process.stdout.isTTY)) {
      throw new Error(
        "Open a terminal for the project interview, or use --prepare to set up the project in an existing harness session.",
      );
    }

    const executable = prepare ? undefined : harnessExecutable();
    const dir = join(projects, name);
    const instructions = await readFile(join(import.meta.dir, "prompts", "onboarding.md"), "utf8");
    const emptyIntake =
      prepare &&
      !process.stdin.isTTY &&
      idea === undefined &&
      options.message === undefined &&
      options.file === undefined;
    const startingIdea = emptyIntake ? undefined : await readMessage(idea, options);
    const handoff = [
      "# Handoff",
      startingIdea
        ? `Starting idea from the owner:\n\n${startingIdea}`
        : "Ask the owner for their starting idea.",
      "The interactive intake is pending. Follow the interview in RUN.md.",
    ].join("\n\n");
    await scaffold(
      dir,
      instructions,
      handoff + "\n",
      statusText("intake", "Project interview pending.", "Continue the interview with the owner."),
    );

    if (executable) {
      await manual(dir, "Begin the project interview with me.", "interactive");
    }
  })

  .command(
    "init <project:project> [objective:string]",
    "Create a project with a long-term objective.",
  )
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .action(async (options, name, objective) => {
    await init(name, join(projects, name), await readMessage(objective, options));
  })

  .command(
    "note <project:string:projects> [text:string]",
    "Save owner feedback for the next project session.",
  )
  .complete("projects", async () => [...(await catalog()).keys()].sort())
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .action(async (options, name, text) => {
    const dir = await projectDirectory(name);
    const message = await readMessage(text, options);
    await appendFile(join(dir, "NOTES.md"), `\n## ${new Date().toISOString()}\n\n${message}\n`, {
      mode: 0o600,
    });
    console.log(`Saved note for ${name}.`);
  })

  .command(
    "chat <project:string:projects>",
    "Open an interactive chat in the project's most recently updated session.",
  )
  .complete("projects", async () => [...(await catalog()).keys()].sort())
  .action(async (_, name) => {
    await manual(await projectDirectory(name), undefined, "chat");
  })

  .command("run <project:string:projects> [note:string]", "Start a harness session in a project.")
  .complete("projects", async () => [...(await catalog()).keys()].sort())
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .option("-i, --interactive", "Interact with the harness during the session.")
  .option("-e, --edit", "Compose an optional activation note in your editor.")
  .action(async ({ edit, interactive, ...options }, name, note) => {
    const dir = await projectDirectory(name);
    const hasNote =
      edit || note !== undefined || options.message !== undefined || options.file !== undefined;
    await manual(
      dir,
      hasNote ? await readMessage(note, options) : undefined,
      interactive ? "interactive" : "run",
    );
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
      .option("--note <text:string>", "Instructions for this invocation.")
      .option(messageFlag, messageHelp)
      .option(fileFlag, fileHelp)

      .action(async ({ at, after, tolerance, note, ...options }) =>
        show(
          await request("wake", { at, after, tolerance, note: await readMessage(note, options) }),
        ),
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
    "alert <subject:string> [body:string]",
    "Queue an urgent message for the project owners.",
  )
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .action(async (options, subject, body) =>
    show(await request("alert", { subject, body: await readMessage(body, options) })),
  )

  .command("deliveries", "Show outbound alert delivery status.")
  .action(async () => show(await request("deliveries")))

  .command("completions", new CompletionsCommand());

try {
  await cli.parse(Bun.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
