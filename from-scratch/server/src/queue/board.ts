import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { FastifyAdapter } from "@bull-board/fastify";
import { examinationQueue } from "./queues";

const serverAdapter = new FastifyAdapter();

createBullBoard({
  queues: [new BullMQAdapter(examinationQueue)],
  serverAdapter,
});

serverAdapter.setBasePath("/v1/admin/queues");

export const bullBoard = serverAdapter.registerPlugin();
