import { harness } from "./config.ts";
import { dlopen } from "bun:ffi";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import { latestSession } from "./sessions.ts";
import { projectAgents } from "./scheduling/schedule.ts";
import { home } from "./projects.ts";

const libc = process.platform === "darwin" ? "/usr/lib/libSystem.B.dylib" : "libc.so.6";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

/** Try to acquire an exclusive lock without waiting. The caller owns the returned file descriptor. */
export function tryLock(key: string, lockHome = home) {
  const locks = join(lockHome, "locks");
  mkdirSync(locks, { recursive: true, mode: 0o700 });
  const fd = openSync(join(locks, hash(key)), "a", 0o600);
  const lib = dlopen(libc, { flock: { args: ["i32", "i32"], returns: "i32" } });
  try {
    if (lib.symbols.flock(fd, 6) === 0) return fd; // LOCK_EX | LOCK_NB
    closeSync(fd);
    return null;
  } finally {
    lib.close();
  }
}

export const projectLock = (dir: string, lockHome = home) => tryLock(realpathSync(dir), lockHome);

export function harnessExecutable() {
  const name = harness();
  const path = Bun.which(name);
  if (!path)
    throw new Error(
      `Cannot find harness "${name}" on PATH. Set BRIEF_HARNESS to select another executable.`,
    );
  return path;
}

/** Start the harness with a copy of the project lock so it stays locked even if Brief exits. */
export function launch(
  dir: string,
  prompt: string | undefined,
  fd: number,
  mode: "scheduled" | "run" | "interactive" | "chat" = "scheduled",
  session?: string,
) {
  const { BRIEF_CHANNELS, BRIEF_TELEGRAM_TOKEN, BRIEF_TELEGRAM_OWNERS, ...environment } =
    process.env;
  const { default: profile, ...subagents } = projectAgents(dir) ?? {};
  const args: string[] = [];
  if (profile?.model) args.push("--model", profile.model);
  if (profile?.thinking) args.push("--thinking", profile.thinking);
  if (Object.keys(subagents).length) {
    const overrides = Object.fromEntries(
      Object.entries(subagents).map(([name, agent]) => [
        name,
        agent.thinking ? agent.model + ":" + agent.thinking : agent.model,
      ]),
    );
    // The project lock keeps this overlay stable for the lifetime of the harness.
    const configs = join(home, "harness-configs");
    mkdirSync(configs, { recursive: true, mode: 0o700 });
    const file = join(configs, hash(realpathSync(dir)) + ".json");
    writeFileSync(file, JSON.stringify({ task: { agentModelOverrides: overrides } }), {
      mode: 0o600,
    });
    args.push("--config", file);
  }
  const interactive = mode === "interactive" || mode === "chat";
  if (!interactive) args.push("-p");
  if (session) args.push("--resume", session);
  if (prompt !== undefined) args.push(prompt);
  return Bun.spawn([harnessExecutable(), ...args], {
    cwd: dir,
    // A terminal interrupt for the daemon must leave scheduled sessions free to finish.
    detached: mode === "scheduled",
    stdio: [interactive ? "inherit" : "ignore", "inherit", "inherit", fd],
    env: { ...environment, PWD: dir, BRIEF_PROJECT_DIR: dir, BRIEF_HOME: home },
  });
}

export const beforeRun = () =>
  readFileSync(join(import.meta.dir, "prompts", "before-run.md"), "utf8");

export function activation(dir: string, note?: string, missed = 0) {
  const procedure = existsSync(join(dir, "RUN.md")) ? "RUN.md" : "AGENTS.md";
  readFileSync(join(dir, procedure), "utf8");
  return [
    `You are running the Brief project ${JSON.stringify(basename(dir))} in ${JSON.stringify(dir)}.`,
    `Read this project's ${procedure} and HANDOFF.md, then advance its objective.`,
    beforeRun().trimEnd(),
    note && `Activation note: ${note}`,
    missed && `${missed} missed wake-up(s) await review. Use wakeups.missed or brief wake missed.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function manual(
  dir: string,
  note?: string,
  mode: "run" | "interactive" | "chat" = "run",
) {
  const fd = projectLock(dir);
  if (fd === null) throw new Error("This project already has a running Brief invocation.");
  try {
    const session = mode === "chat" ? await latestSession(dir) : undefined;
    const prompt = mode === "chat" ? undefined : activation(dir, note);
    process.exitCode = await launch(dir, prompt, fd, mode, session).exited;
  } finally {
    closeSync(fd);
  }
}
