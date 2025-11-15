import { z } from "zod";
import { refinanceOrderReportSchema } from "./refinanceOrder/format";

export const formats = [
  {
    key: "refinanceOrderReport",
    schema: refinanceOrderReportSchema,
  },
  {
    key: "markdown",
    schema: z.string(),
  },
] as const;

export type Format = (typeof formats)[number];
export type FormatKey = Format["key"];

export const formatKeys = formats.map((m) => m.key) as FormatKey[];

export const formatsByKey = Object.fromEntries(
  formats.map((m) => [m.key, m])
) as Record<FormatKey, Format>;

export function isFormatKey(key: string): key is FormatKey {
  return key in formatsByKey;
}


