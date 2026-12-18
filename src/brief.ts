#!/usr/bin/env bun
import { z } from "zod";
import { urgencies } from "./db/schema.ts";
import { Brief } from "./index.ts";
import { Command } from "@cliffy/command";
import { CompletionsCommand } from "@cliffy/command/completions";
import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

import { catalog, listProjects, projects, register, statusText } from "./projects.ts";

import { readMessage, messageFlag, fileFlag, messageHelp, fileHelp } from "./message.ts";
import { manual, harnessExecutable, beforeRun } from "./launch.ts";

import { weekly } from "./scheduling/schedule.ts";

import {
  configKey,
  configPath,
  harness,
  home,
  initConfig,
  removeRoot,
  roots,
  setConfig,
} from "./config.ts";

const brief = new Brief();
const show = (value: unknown) => console.log(JSON.stringify(value, null, 2));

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
  await writeFile(join(dir, "brief.toml"), weekly());

  // Configure the project’s MCP server for omp.
  await mkdir(join(dir, ".omp"));
  const mcp = { mcpServers: { brief: { command: "brief", args: ["mcp"] } } };
  await writeFile(join(dir, ".omp", "mcp.json"), JSON.stringify(mcp, null, 2) + "\n");

  // The catalog discovers a project as soon as AGENTS.md exists.
  const introductionFile = join(dir, "AGENTS.md.tmp");
  await writeFile(introductionFile, introduction(dir));
  await rename(introductionFile, join(dir, "AGENTS.md"));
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
    const posts = await brief.rpc.feedItems.latest.query({
      projects: names.length ? names : undefined,
      limit,
    });
    if (json) return show(posts);
    if (!posts.length)
      return console.log("No updates yet" + (names.length ? " from the selected projects." : "."));
    const clean = (value: string) =>
      value.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, "");
    const blocks = posts.map(({ id, project, created_at, text, urgency }) => {
      const date = new Date(created_at).toLocaleString();
      const name = clean(project).replaceAll("\n", " ");
      const header = color ? `\x1b[1m${name}\x1b[0m  \x1b[2m${date}\x1b[0m` : name + "  " + date;
      return header + "  #" + id + "  " + urgency + "\n  " + clean(text).replaceAll("\n", "\n  ");
    });
    console.log(blocks.join("\n\n"));
  })

  .command("add <path:file>", "Register a Brief home, a directory of projects, or one project.")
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
    "config",
    new Command()
      .description("Manage home, harness and project roots. Environment variables take precedence.")
      .action(() => show({ home, harness: harness(), roots: roots() }))

      .command("init", "Write a default configuration without replacing an existing file.")
      .action(() => {
        initConfig();
        console.log(configPath);
      })

      .command("get <key:string>", "Print home, harness or roots.")
      .action((_, key) => {
        if (configKey(key) === "roots") return show(roots());
        console.log(key === "home" ? home : harness());
      })

      .command(
        "add <key:string> <path:file>",
        "Add a directory with brief config add roots <path>.",
      )
      .action(async (_, key, path) => {
        if (key !== "roots") throw new Error("Only roots supports add.");
        await register(path, { rootOnly: true });
      })

      .command(
        "remove <key:string> <path:file>",
        "Remove a directory with brief config remove roots <path>.",
      )
      .action((_, key, path) => {
        if (key !== "roots") throw new Error("Only roots supports remove.");
        removeRoot(path);
      })

      .command("set <key:string> <value:string>", "Save a home directory or harness executable.")
      .action((_, key, value) => setConfig(key, value))

      .command("unset <key:string>", "Restore the default home, harness or roots.")
      .action((_, key) => setConfig(key)),
  )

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
      .action(async () => show(await brief.rpc.daemon.status.query()))

      .command("stop", "Stop the daemon.")
      .action(async () => show(await brief.rpc.daemon.stop.mutate())),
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
      .action(async () => show(await brief.rpc.schedules.reload.mutate())),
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
          await brief.rpc.wakeups.schedule.mutate({
            at,
            after,
            tolerance,
            note: await readMessage(note, options),
          }),
        ),
      )

      .command("ls", "List wake-ups.")
      .action(async () => show(await brief.rpc.wakeups.list.query()))

      .command("missed", "List unreviewed missed work.")
      .action(async () => show(await brief.rpc.wakeups.missed.query()))

      .command("ack <ids...:string>", "Acknowledge missed work.")
      .action(async (_, ...ids) => show(await brief.rpc.wakeups.acknowledge.mutate({ ids })))

      .command("cancel <ids...:string>", "Cancel pending work.")
      .action(async (_, ...ids) => show(await brief.rpc.wakeups.cancel.mutate({ ids }))),
  )

  .command(
    "alert <subject:string> [body:string]",
    "Post a high-urgency alert to the shared feed and its matching channels.",
  )
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .option("--critical", "Reserve for breakthroughs that need immediate attention.")
  .action(async (options, subject, body) =>
    show(
      await brief.rpc.feedItems.create.mutate({
        text: subject + "\n\n" + (await readMessage(body, options)),
        urgency: options.critical ? "critical" : "high",
      }),
    ),
  )

  .command("thread <id:integer>", "Read a feed post and its discussion.")
  .option("--after-id <id:integer>", "Continue after this reply ID.")
  .action(async ({ afterId }, id) =>
    show(await brief.rpc.threads.read.query({ feedItemId: id, after_id: afterId })),
  )

  .command("reply <id:integer> [text:string]", "Reply as this project to a shared feed thread.")
  .option(messageFlag, messageHelp)
  .option(fileFlag, fileHelp)
  .action(async (options, id, text) =>
    show(
      await brief.rpc.threads.reply.mutate({
        feedItemId: id,
        text: await readMessage(text, options),
      }),
    ),
  )

  .command("replies", "Read activity on threads this project started or replied to.")
  .option("--after-id <id:integer>", "Read the next page after this reply ID.")
  .action(async ({ afterId }) => show(await brief.rpc.replies.list.query({ after_id: afterId })))

  .command(
    "channels",
    new Command()
      .description("Manage destinations shared by projects in this Brief home.")
      .action(async () => show(await brief.rpc.channels.list.query()))

      .command(
        "set <name:string> <sink:string> <address:string>",
        "Create a channel or update its destination.",
      )
      .action(async (_, name, sink, address) =>
        show(
          await brief.rpc.channels.set.mutate({
            name,
            sink: z.enum(["telegram", "webhook"]).parse(sink),
            address,
          }),
        ),
      )

      .command("remove <name:string>", "Delete a channel and its feed publishing configuration.")
      .action(async (_, name) => show(await brief.rpc.channels.remove.mutate({ name }))),
  )

  .command("publish <channel:string>", "Publish new posts from the shared feed to a channel.")
  .option(
    "--min-urgency <level:string>",
    "Minimum urgency: low (default), normal, high or critical.",
  )
  .action(async ({ minUrgency }, name) =>
    show(
      await brief.rpc.channels.publish.mutate({
        name,
        minUrgency: z.enum(urgencies).optional().parse(minUrgency),
      }),
    ),
  )

  .command("unpublish <channel:string>", "Stop publishing new feed activity to a channel.")
  .action(async (_, name) => show(await brief.rpc.channels.unpublish.mutate({ name })))

  .command("completions", new CompletionsCommand());

try {
  await cli.parse(Bun.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
