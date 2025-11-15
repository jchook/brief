import { z } from "zod";
import { refinanceOrderReportSchema } from "./refinanceOrder/format";

const methodList = [
  {
    key: "refinanceOrder",
    name: "Refinance Order",
    description: "Refinance Order",
    version: "1.0",
  },
] as const;

export type Method = (typeof methodList)[number];
export type MethodKey = Method["key"];

export const methodsByKey = Object.fromEntries(
  methodList.map((m) => [m.key, m])
) as Record<MethodKey, Method>;

export function isMethodKey(key: string): key is MethodKey {
  return key in methodsByKey;
}

export const methodSchemasByKey: Record<MethodKey, z.ZodSchema> = {
  refinanceOrder: refinanceOrderReportSchema,
}

export const methods: Method[] = [...methodList];

export const MethodSchema = z.object({
  key: z.string(),
  name: z.string(),
  description: z.string(),
  version: z.string(),
});

export const MethodKeySchema = z.custom<MethodKey>(
  (val): val is MethodKey => typeof val === "string" && val in methodsByKey,
  { message: "Invalid method key" }
);

export const MethodsByKeySchema = z.record(
  z.string(),
  MethodSchema
);

export function isValidMethod(key: string): key is MethodKey {
  return key in methodsByKey;
}
