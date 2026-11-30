import { z } from "zod";
import { schedule } from "../scheduling/schedule.ts";

const empty = z.strictObject({});

export const wakeInput = z.object({
  at: z.iso.datetime({ offset: true }).optional(),
  after: z.string().optional(),
  note: z.string().trim().min(1),
  tolerance: z.string().default("1m"),
});

const ids = z.object({ ids: z.array(z.string()).nonempty() });
const changed = z.object({ changed: z.number() });
const schedules = z.array(schedule.extend({ next: z.string() }));

const wakes = z.array(
  z.object({
    id: z.string(),
    dir: z.string(),
    at: z.number(),
    deadline: z.number(),
    note: z.string(),
    state: z.string(),
    detail: z.string().nullable(),
    reviewed: z.number(),
    rule: z.string().nullable(),
    attempts: z.number(),
    retry_at: z.number(),
  }),
);

const post = z.object({
  id: z.int().positive(),
  project: z.string(),
  created_at: z.iso.datetime(),
  text: z.string(),
});

export const protocol = {
  list_projects: {
    input: empty,
    result: z.array(z.object({ name: z.string(), description: z.string(), path: z.string() })),
  },
  project_feed_get: {
    input: z.strictObject({
      projects: z.array(z.string().min(1)).optional(),
      limit: z.int().min(1).max(100).default(25),
      after_id: z.int().nonnegative().optional(),
    }),
    result: z.array(post),
  },
  project_feed_post: {
    input: z.strictObject({ text: z.string().trim().min(1).max(1000) }),
    result: post,
  },

  status: {
    input: empty,
    result: z.object({ pid: z.number(), home: z.string(), log: z.string(), running: z.number() }),
  },
  stop: { input: empty, result: z.object({ stopping: z.literal(true) }) },

  reload: { input: empty, result: schedules },
  set_schedule: { input: schedule, result: schedules },

  wake: {
    input: wakeInput,
    result: z.object({ id: z.string(), at: z.string(), latestStart: z.string() }),
  },
  list: { input: empty, result: wakes },
  missed: { input: empty, result: wakes },
  ack: { input: ids, result: changed },
  cancel: { input: ids, result: changed },

  deliveries: {
    input: empty,
    result: z.array(
      z.object({
        id: z.string(),
        state: z.string(),
        tries: z.number(),
        detail: z.string().nullable(),
      }),
    ),
  },
  alert: {
    input: z.object({ subject: z.string().trim().min(1), body: z.string().trim().min(1) }),
    result: z.array(z.object({ id: z.string(), state: z.literal("queued") })),
  },
};

export type Action = keyof typeof protocol;
export type Input<A extends Action> = z.input<(typeof protocol)[A]["input"]>;
export type Result<A extends Action> = z.output<(typeof protocol)[A]["result"]>;
