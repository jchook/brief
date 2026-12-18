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
function expand(path: string) {
  return path === "~" || path.startsWith("~/") ? join(homedir(), path.slice(1)) : path;
}

const schema = z.strictObject({
  // A null home keeps the default responsive to XDG_DATA_HOME.
  home: value
    .transform(expand)
    .refine(isAbsolute, "Expected an absolute home path")
    .nullable()
    .default(null),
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

export function configKey(key: string) {
  if (key === "home" || key === "harness") return key;
  throw new Error(`Unknown setting "${key}". Choose home or harness.`);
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
  const setting = input === undefined ? undefined : value.parse(input);
  const next = schema.parse({
    ...saved,
    [key]: key === "home" && setting ? resolve(expand(setting)) : setting,
  });
  mkdirSync(dirname(configPath), { recursive: true, mode: 0o700 });
  const temp = configPath + "." + crypto.randomUUID();
  writeFileSync(temp, JSON.stringify(next, null, 2) + "\n", { mode: 0o600, flag: "wx" });
  renameSync(temp, configPath);
}
