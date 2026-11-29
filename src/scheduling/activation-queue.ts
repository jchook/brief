import { Queue, Worker } from "bunqueue/client";
import type { createScheduler } from "./scheduler.ts";

export function openActivationQueue(
  dataPath: string,
  scheduler: ReturnType<typeof createScheduler>,
) {
  const options = { embedded: true, dataPath };
  const queue = new Queue<{ id: string }>("activations", options);
  const submitted = new Set<string>();

  // Run different projects concurrently and one activation at a time per project.
  const worker = new Worker<{ id: string }>(
    "activations",
    async (job) => {
      const id = job.data.id;
      try {
        await scheduler.execute(id);
      } finally {
        submitted.delete(id);
      }
    },
    { ...options, concurrency: 8, group: { concurrency: 1 } },
  );
  worker.on("error", (e) => console.error("Queue worker:", e));

  async function dispatch() {
    for (const row of scheduler.due()) {
      if (submitted.has(row.id)) continue;
      submitted.add(row.id);
      try {
        await queue.add(
          "run",
          { id: row.id },
          { group: { id: row.dir }, durable: true, removeOnComplete: true },
        );
      } catch (e) {
        submitted.delete(row.id);
        throw e;
      }
    }
  }

  async function close() {
    await worker.close();
    await queue.close();
  }

  return { dispatch, worker, close };
}
