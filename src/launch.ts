import { dlopen } from "bun:ffi";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, realpathSync } from "node:fs";
import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import { home } from "./projects.ts";

const libc = process.platform === "darwin" ? "/usr/lib/libSystem.B.dylib" : "libc.so.6";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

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
  const name = process.env.BRIEF_HARNESS || "omp";
  const path = Bun.which(name);
  if (!path)
    throw new Error(
      `Cannot find harness "${name}" on PATH. Set BRIEF_HARNESS to select another executable.`,
    );
  return path;
}

export function launch(dir: string, prompt: string, fd: number, interactive = false) {
  // The harness inherits the locked open file description even if Brief is killed.
  const { BRIEF_TELEGRAM_TOKEN, BRIEF_TELEGRAM_OWNERS, ...environment } = process.env;
  return Bun.spawn([harnessExecutable(), ...(interactive ? [] : ["-p"]), prompt], {
    cwd: dir,
    stdio: [interactive ? "inherit" : "ignore", "inherit", "inherit", fd],
    env: { ...environment, BRIEF_PROJECT_DIR: dir, BRIEF_HOME: home },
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
    missed &&
      `${missed} missed wake-up(s) await review. Use list_missed_wakeups or brief wake missed.`,
  ]
    .filter(Boolean)
    .join("\n\n");
}

export async function manual(dir: string, note?: string, interactive = false) {
  const fd = projectLock(dir);
  if (fd === null) throw new Error("This project already has a running Brief invocation.");
  try {
    process.exitCode = await launch(dir, activation(dir, note), fd, interactive).exited;
  } finally {
    closeSync(fd);
  }
}
