import { harness } from "./config.ts";
import { existsSync, realpathSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { basename, join, relative, resolve, sep } from "node:path";

function sessionDirectories(dir: string) {
  const env = process.env;
  if (env.PI_CODING_AGENT_SESSION_DIR) return [resolve(dir, env.PI_CODING_AGENT_SESSION_DIR)];
  const pi = basename(harness()) === "pi";
  const profile = (env.OMP_PROFILE ?? env.PI_PROFILE)?.trim();
  const suffix = !pi && profile && profile !== "default" ? join("profiles", profile) : "";
  const base = join(homedir(), env.PI_CONFIG_DIR || (pi ? ".pi" : ".omp"), suffix, "agent");
  const xdg = env.XDG_DATA_HOME && join(env.XDG_DATA_HOME, "omp", suffix);
  const agentDir =
    !suffix && env.PI_CODING_AGENT_DIR ? resolve(dir, env.PI_CODING_AGENT_DIR) : base;
  const root = join(
    !pi && agentDir === base && xdg && existsSync(xdg) ? xdg : agentDir,
    "sessions",
  );
  const legacy = "--" + dir.slice(1).replace(/[/\\:]/g, "-") + "--";
  const paths = [join(root, legacy)];
  if (!pi) {
    for (const [parent, prefix] of [
      [homedir(), "-"],
      [tmpdir(), "-tmp"],
    ]) {
      const part = relative(realpathSync(parent), dir);
      if (part === ".." || part.startsWith(".." + sep)) continue;
      const encoded = part.replace(/[/\\:]/g, "-");
      paths.push(join(root, prefix + (prefix === "-tmp" && encoded ? "-" : "") + encoded));
      break;
    }
  }
  return paths;
}

export async function latestSession(project: string) {
  const dir = realpathSync(project);
  const candidates: { path: string; modified: number }[] = [];
  for (const bucket of sessionDirectories(dir)) {
    let files;
    try {
      files = await readdir(bucket, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") continue;
      throw error;
    }
    for (const file of files) {
      if (!file.isFile() || !file.name.endsWith(".jsonl")) continue;
      const path = join(bucket, file.name);
      candidates.push({ path, modified: (await stat(path)).mtimeMs });
    }
  }
  candidates.sort((a, b) => b.modified - a.modified || b.path.localeCompare(a.path));
  for (const { path } of candidates) {
    // Encoded directory names can collide, and an explicit session directory can be shared.
    const prefix = await Bun.file(path).slice(0, 65536).text();
    try {
      const header = JSON.parse(prefix.split("\n", 1)[0]);
      if (
        header?.type === "session" &&
        typeof header.cwd === "string" &&
        existsSync(header.cwd) &&
        realpathSync(header.cwd) === dir
      )
        return path;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
}
