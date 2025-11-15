import { examinationWorker } from "./queue/workers";

console.log("Starting examination worker...");

// Handle process termination
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down worker...");
  await examinationWorker.close();
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, shutting down worker...");
  await examinationWorker.close();
  process.exit(0);
});
