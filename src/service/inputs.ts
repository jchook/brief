import { z } from "zod";

export const wakeIds = z.object({ ids: z.array(z.string()).nonempty() });
