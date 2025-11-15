import { Worker, ConnectionOptions } from "bullmq";
import { db } from "../db";
import { examinations } from "../db/schema";
import { eq } from "drizzle-orm";
import { refinanceOrder } from "../methods/refinanceOrder";

const connection: ConnectionOptions = {
  host: "redis",
  port: 6379,
};

export interface ExaminationJobData {
  examinationId: number;
}

export const examinationWorker = new Worker<ExaminationJobData>(
  "examinations",
  async (job) => {
    const { examinationId } = job.data;

    try {
      // Set the examination status to processing
      await db
        .update(examinations)
        .set({ status: "processing" })
        .where(eq(examinations.id, examinationId));

      // Run the refinanceOrder function
      await refinanceOrder(job);

      // Update the examination status
      await db
        .update(examinations)
        .set({ status: "completed" })
        .where(eq(examinations.id, examinationId));
    } catch (error) {
      // Update the examination status to error
      await db
        .update(examinations)
        .set({
          status: "error",
          statusMessage:
            error instanceof Error ? error.message : "Unknown error",
        })
        .where(eq(examinations.id, examinationId));

      // Re-throw the error so BullMQ can handle it
      throw error;
    }
  },
  {
    connection,
    concurrency: 50,
    removeOnComplete: {
      age: 3600, // keep up to 1 hour
      count: 1000, // keep up to 1000 jobs
    },
    removeOnFail: {
      count: 5000, // keep up to 5000 failed jobs
    },
  }
);

// Handle worker errors
examinationWorker.on("failed", (job, err) => {
  console.error(err);
  console.error(`Job ${job?.id} failed with error ${err.message}`);
});

// Log when worker is ready
examinationWorker.on("ready", () => {
  console.log("Examination worker is ready to process jobs");
});
