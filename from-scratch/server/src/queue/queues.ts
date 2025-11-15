import { Queue } from "bullmq";

interface ExaminationJobData {
  examinationId: number;
}

// Create the queue
export const examinationQueue = new Queue<ExaminationJobData>("examinations", {
  connection: {
    host: "redis",
    port: 6379,
  },
});
