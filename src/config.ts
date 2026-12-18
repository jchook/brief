import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { z } from "zod";

const { XDG_CONFIG_HOME, XDG_DATA_HOME } = process.env;
export const configPath = join(
  XDG_CONFIG_HOME && isAbsolute(XDG_CONFIG_HOME) ? XDG_CONFIG_HOME : join(homedir(), ".config"),
  "brief",
  "config.json",
);
const defaultHome = join(
  XDG_DATA_HOME && isAbsolute(XDG_DATA_HOME) ? XDG_DATA_HOME : join(homedir(), ".local", "share"),
  "brief",
);

const value = z
  .string()
  .refine((s) => s.trim() !== "" && !s.includes("\0"), "Expected a nonempty value");
export function expand(path: string) {
  return path === "~" || path.startsWith("~/") ? join(homedir(), path.slice(1)) : path;
}

const directory = value
  .transform(expand)
  .refine(isAbsolute, "Expected an absolute directory")
  .transform((path) => resolve(path));

const schema = z.strictObject({
  // A null home keeps the default responsive to XDG_DATA_HOME.
  home: directory.nullable().default(null),
  roots: z.array(directory).default([]),
  harness: value.default("omp"),
});

function readConfig() {
  try {
    return schema.parse(JSON.parse(readFileSync(configPath, "utf8")));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return schema.parse({});
    throw new Error(`Cannot read ${configPath}: ${error instanceof Error ? error.message : error}`);
  }
}

const saved = readConfig();
export const home = resolve(process.env.BRIEF_HOME || saved.home || defaultHome);
export const harness = () => process.env.BRIEF_HARNESS || saved.harness;

// The daemon calls catalog repeatedly, so pick up edits without switching its home.
export function roots() {
  return readConfig().roots;
}

export function configKey(key: string) {
  if (key === "home" || key === "harness" || key === "roots") return key;
  throw new Error(`Unknown setting "${key}". Choose home, harness or roots.`);
}

export function initConfig() {
  mkdirSync(dirname(configPath), { recursive: true, mode: 0o700 });
  writeFileSync(configPath, JSON.stringify(schema.parse({}), null, 2) + "\n", {
    mode: 0o600,
    flag: "wx",
  });
}

export function setConfig(name: string, input?: string) {
  const key = configKey(name);
  if (key === "roots" && input !== undefined) throw new Error("Use brief config add roots <path>.");
  const setting = input === undefined ? undefined : value.parse(input);
  save({ ...saved, [key]: key === "home" && setting ? resolve(expand(setting)) : setting });
}

export function addRoot(path: string) {
  if (!saved.roots.includes(path)) save({ ...saved, roots: [...saved.roots, path] });
}

export function removeRoot(path: string) {
  const dir = resolve(expand(value.parse(path)));
  const root = saved.roots.includes(dir) ? dir : join(dir, "projects");
  if (!saved.roots.includes(root)) throw new Error(`Unknown root: ${dir}`);
  save({ ...saved, roots: saved.roots.filter((entry) => entry !== root) });
}

function save(settings: z.input<typeof schema>) {
  const next = schema.parse(settings);
  mkdirSync(dirname(configPath), { recursive: true, mode: 0o700 });
  const temp = configPath + "." + crypto.randomUUID();
  writeFileSync(temp, JSON.stringify(next, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  renameSync(temp, configPath);
}
