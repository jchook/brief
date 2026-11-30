import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Cron } from "croner";
import { z } from "zod";

export function duration(input: string) {
  const match = /^(\d+)(ms|s|m|h|d|w)$/.exec(input);
  if (!match) throw new Error("Use a duration such as 30s, 15m, 2h or 7d.");
  const scale: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60000,
    h: 3600000,
    d: 86400000,
    w: 604800000,
  };
  const value = Number(match[1]) * scale[match[2]];
  if (!Number.isSafeInteger(value) || value > 3650 * 86400000)
    throw new Error("Duration exceeds ten years.");
  return value;
}

export const schedule = z
  .object({
    name: z.string().regex(/^[\w.-]+$/),
    cron: z.string(),
    timezone: z.string().min(1),
    tolerance: z.string().default("1m"),
    note: z.string().trim().min(1),
  })
  .strict();
export type Schedule = z.infer<typeof schedule>;

const feed = z.strictObject({
  chattiness: z.int().min(0).max(10).default(0),
  description: z.string().trim().max(280).optional(),
});
const agent = z.strictObject({
  model: z.string().trim().min(1).optional(),
  thinking: z.enum(["off", "minimal", "low", "medium", "high", "xhigh", "max", "auto"]).optional(),
});
const agents = z
  .object({ default: agent.optional() })
  .catchall(agent.extend({ model: z.string().trim().min(1) }))
  .optional();

export function projectConfigText(dir: string) {
  const file = join(dir, "brief.toml");
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

export function projectAgents(dir: string) {
  return z.object({ agents }).parse(Bun.TOML.parse(projectConfigText(dir))).agents;
}

const config = z.strictObject({
  agents,
  schedule: z.array(schedule).default([]),
  feed: feed.optional(),
});

export function next(s: Schedule, from: number) {
  duration(s.tolerance);
  new Intl.DateTimeFormat("en", { timeZone: s.timezone });
  const cron = new Cron(s.cron, { timezone: s.timezone, paused: true, mode: "5-part" });
  const date = cron.nextRun(new Date(from));
  if (!date) throw new Error(`Schedule ${s.name} has no next occurrence.`);
  return date.getTime();
}

export function parseConfig(text: string) {
  const settings = config.parse(Bun.TOML.parse(text));
  const schedules = settings.schedule;
  if (new Set(schedules.map((s) => s.name)).size !== schedules.length)
    throw new Error("Schedule names must be unique.");
  for (const s of schedules) next(s, Date.now());
  return settings;
}

export function serialize(
  schedules: Schedule[],
  { feed: settings, agents }: Pick<z.infer<typeof config>, "feed" | "agents"> = {},
) {
  const header = settings
    ? "[feed]\nchattiness = " +
      settings.chattiness +
      "\n" +
      (settings.description ? "description = " + JSON.stringify(settings.description) + "\n" : "") +
      "\n"
    : "";
  const profiles = Object.entries(agents ?? {}).map(
    ([name, profile]) =>
      "[agents." +
      JSON.stringify(name) +
      "]\n" +
      Object.entries(profile)
        .map(([key, value]) => key + " = " + JSON.stringify(value))
        .join("\n") +
      "\n\n",
  );
  return (
    profiles.join("") +
    header +
    schedules
      .map(
        (s) =>
          "[[schedule]]\n" +
          Object.entries(s)
            .map(([k, v]) => k + " = " + JSON.stringify(v))
            .join("\n") +
          "\n",
      )
      .join("\n")
  );
}

export function weekly() {
  return serialize(
    [
      {
        name: "weekly-review",
        cron: "0 9 * * MON",
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        tolerance: "2h",
        note: "Review the handoff and advance the project objective.",
      },
    ],
    { feed: { chattiness: 0 } },
  );
}

export function projectSettings(dir: string) {
  return parseConfig(projectConfigText(dir));
}
