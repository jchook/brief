import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { request } from "./service-client.ts";
import { schedule } from "./schedule.ts";

export async function mcp(project?: string) {
  const server = new McpServer({ name: "brief", version: "0.1.0" });
  function tool(name: string, description: string, inputSchema: z.ZodRawShape, action: string) {
    server.registerTool(name, { description, inputSchema }, async (args) => ({
      content: [{ type: "text" as const, text: JSON.stringify(await request(action, args, project)) }],
    }));
  }
  tool(
    "schedule_wakeup",
    "Request a fresh project invocation. Supply at (with timezone) or after. Tolerance is the latest permissible start relative to the requested time.",
    {
      at: z.string().optional(),
      after: z.string().optional(),
      note: z.string(),
      tolerance: z.string().optional(),
    },
    "wake"
  );
  tool(
    "set_schedule",
    "Create or replace a named recurring project schedule and apply it immediately.",
    schedule.shape,
    "set_schedule"
  );
  tool("reload_schedule", "Reload this project's brief.toml.", {}, "reload");
  tool("list_wakeups", "List recorded and pending project wake-ups.", {}, "list");
  tool("cancel_wakeups", "Cancel pending project wake-ups.", { ids: z.array(z.string()) }, "cancel");
  tool("list_missed_wakeups", "Read missed wake-ups awaiting review.", {}, "missed");
  tool(
    "acknowledge_missed",
    "Mark selected missed wake-ups as reviewed.",
    { ids: z.array(z.string()) },
    "ack"
  );
  tool(
    "alert_owner",
    "Queue an urgent message for the project's configured owners.",
    { subject: z.string(), body: z.string() },
    "alert"
  );
  await server.connect(new StdioServerTransport());
}
