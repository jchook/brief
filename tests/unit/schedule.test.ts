import { expect, test } from "bun:test";
import { duration, parseConfig, serialize } from "../../src/scheduling/schedule.ts";

test("durations support zero tolerance and bound the scheduling horizon", () => {
  expect(duration("0ms")).toBe(0);
  expect(duration("2w")).toBe(14 * 86400000);
  for (const input of ["-1h", "1", "30minutes", "3651d"]) {
    expect(() => duration(input)).toThrow();
  }
});

test("project schedules preserve quoted notes and reject duplicate names", () => {
  const rule = {
    name: "review",
    cron: "0 9 * * MON",
    timezone: "UTC",
    tolerance: "2h",
    note: 'Review "urgent" items\nthen report.',
  };
  expect(parseConfig(serialize([rule])).schedule).toEqual([rule]);
  expect(() => parseConfig(serialize([rule, rule]))).toThrow("unique");
});
