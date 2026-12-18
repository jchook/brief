import { appendFile, mkdir, readdir, readFile, stat } from "node:fs/promises";
import { basename, isAbsolute, join, resolve } from "node:path";

import { addRoot, expand, home, roots } from "./config.ts";

export { home };
export const projects = join(home, "projects");
const registry = join(home, "projects.list");

function missing(error: unknown) {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

async function optionalText(path: string) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (missing(error)) return "";
    throw error;
  }
}

function absolutePath(path: string) {
  return resolve(expand(path));
}

async function registeredPaths() {
  const paths = (await optionalText(registry)).split(/\r?\n/).filter(Boolean);
  return paths.map((path) => {
    if (!isAbsolute(path) && !path.startsWith("~/")) {
      throw new Error(`Expected an absolute project path in ${registry}: ${path}`);
    }
    return absolutePath(path);
  });
}

async function isProject(dir: string) {
  try {
    return (await stat(join(dir, "AGENTS.md"))).isFile();
  } catch (error) {
    if (missing(error) || (error as NodeJS.ErrnoException).code === "ENOTDIR") return false;
    throw error;
  }
}

async function scan(root: string) {
  try {
    const entries = await readdir(root, { withFileTypes: true });
    const dirs: string[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const dir = join(root, entry.name);
      if (await isProject(dir)) dirs.push(dir);
    }
    return dirs.sort();
  } catch (error) {
    if (missing(error) || (error as NodeJS.ErrnoException).code === "ENOTDIR") return [];
    throw error;
  }
}

export async function catalog() {
  const paths = new Map<string, string>();
  const addedRoots = new Set(roots());
  addedRoots.delete(projects);
  const groups = await Promise.all([
    registeredPaths(),
    scan(projects),
    ...Array.from(addedRoots, scan),
    scan(join(import.meta.dir, "..", "projects")),
  ]);

  // Explicit registrations and local projects take precedence over added roots.
  for (const group of groups) {
    for (const dir of group) {
      const name = basename(dir);
      if (!paths.has(name)) paths.set(name, dir);
    }
  }
  return paths;
}

async function findRoot(dir: string, explicit: boolean) {
  const nested = join(dir, "projects");
  if ((await scan(nested)).length) return nested;
  if (explicit) {
    if (!(await stat(dir)).isDirectory()) throw new Error(`Expected a directory: ${dir}`);
    return dir;
  }
  if ((await scan(dir)).length) return dir;
}

export async function register(path: string, { rootOnly = false } = {}) {
  const dir = absolutePath(path);
  if (/[\r\n]/.test(dir) || !basename(dir)) throw new Error("Invalid project path.");

  const root = await findRoot(dir, rootOnly);
  if (root) {
    addRoot(root);
    console.log(root);
    return;
  }

  if (!(await isProject(dir))) throw new Error(`No projects or AGENTS.md found in ${dir}`);
  if (!(await registeredPaths()).includes(dir)) {
    await mkdir(home, { recursive: true });
    await appendFile(registry, "\n" + dir + "\n", { mode: 0o600 });
  }

  const winner = (await catalog()).get(basename(dir));
  console.log(
    winner === dir ? dir : `Registered ${dir}. The name currently resolves to ${winner}.`,
  );
}

export function statusText(state: string, summary: string, next: string) {
  return `# Status\n\nState: ${state}\nSummary: ${summary}\nNext: ${next}\n`;
}

export async function listProjects({ json = false, color = process.stdout.isTTY } = {}) {
  const paths = await catalog();
  const records = [];
  for (const [name, dir] of [...paths].sort(([a], [b]) => a.localeCompare(b))) {
    let state = "unavailable";
    let summary = "";
    let next = "";
    try {
      if ((await stat(dir)).isDirectory()) {
        const status = await optionalText(join(dir, "STATUS.md"));
        const fields = new Map<string, string>();
        for (const line of status.split(/\r?\n/)) {
          const match = /^(State|Summary|Next):[ \t]*(.*)$/i.exec(line);
          if (match) fields.set(match[1].toLowerCase(), match[2].trim());
        }
        state = fields.get("state") || "unknown";
        summary = fields.get("summary") || "";
        next = fields.get("next") || "";
      }
    } catch (error) {
      if (!missing(error) && (error as NodeJS.ErrnoException).code !== "EACCES") throw error;
    }
    records.push({ name, state, summary, next, path: dir });
  }

  if (json) {
    console.log(JSON.stringify(records, null, 2));
    return;
  }

  if (!records.length) {
    console.log("No projects yet. Use brief create or brief add.");
    return;
  }

  if (color) {
    const blocks = records.map(({ name, state, summary, next, path }) => {
      const lines = [`\x1b[1m${name}\x1b[0m  \x1b[36m${state}\x1b[0m`];
      if (summary) lines.push(`  ${summary}`);
      if (next) lines.push(`  \x1b[1mNext:\x1b[0m ${next}`);
      lines.push(`  \x1b[2m${path}\x1b[0m`);
      return lines.join("\n");
    });
    console.log(blocks.join("\n\n"));
    return;
  }

  const rows = [
    ["PROJECT", "STATE", "SUMMARY", "NEXT", "PATH"],
    ...records.map(({ name, state, summary, next, path }) => [name, state, summary, next, path]),
  ];
  const widths = rows[0].map((_, i) => Math.max(...rows.map((row) => row[i].length)));
  for (const row of rows) {
    console.log(
      row.map((cell, i) => (i === row.length - 1 ? cell : cell.padEnd(widths[i]))).join("  "),
    );
  }
}
