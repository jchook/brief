import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { request } from "./service/client.ts";
import { protocol } from "./service/protocol.ts";

export async function mcp(project?: string) {
  const server = new McpServer({ name: "brief", version: "0.1.0" });

  async function reply(result: Promise<unknown>) {
    return { content: [{ type: "text" as const, text: JSON.stringify(await result) }] };
  }

  server.registerTool(
    "list_projects",
    {
      description: "Discover project names, descriptions, and directories for inspection.",
      inputSchema: protocol.list_projects.input,
    },
    () => reply(request("list_projects", {}, project)),
  );

  server.registerTool(
    "project_feed_get",
    {
      description:
        "Read recent updates across the selected projects, newest first. Omit projects for all. With after_id, read the earliest unread page and continue from its highest ID.",
      inputSchema: protocol.project_feed_get.input,
    },
    (args) => reply(request("project_feed_get", args, project)),
  );

  server.registerTool(
    "project_feed_post",
    {
      description: "Publish a short update visible to the owner and all Brief projects.",
      inputSchema: protocol.project_feed_post.input,
    },
    (args) => reply(request("project_feed_post", args, project)),
  );

  server.registerTool(
    "schedule_wakeup",
    {
      description:
        "Request a fresh project invocation. Supply at (with timezone) or after. Tolerance is the latest permissible start relative to the requested time.",
      inputSchema: protocol.wake.input,
    },
    (args) => reply(request("wake", args, project)),
  );

  server.registerTool(
    "set_schedule",
    {
      description: "Create or replace a named recurring project schedule and apply it immediately.",
      inputSchema: protocol.set_schedule.input,
    },
    (args) => reply(request("set_schedule", args, project)),
  );

  server.registerTool(
    "reload_schedule",
    {
      description: "Reload this project's brief.toml.",
      inputSchema: protocol.reload.input,
    },
    (args) => reply(request("reload", args, project)),
  );

  server.registerTool(
    "list_wakeups",
    {
      description: "List recorded and pending project wake-ups.",
      inputSchema: protocol.list.input,
    },
    (args) => reply(request("list", args, project)),
  );

  server.registerTool(
    "cancel_wakeups",
    {
      description: "Cancel pending project wake-ups.",
      inputSchema: protocol.cancel.input,
    },
    (args) => reply(request("cancel", args, project)),
  );

  server.registerTool(
    "list_missed_wakeups",
    {
      description: "Read missed wake-ups awaiting review.",
      inputSchema: protocol.missed.input,
    },
    (args) => reply(request("missed", args, project)),
  );

  server.registerTool(
    "acknowledge_missed",
    {
      description: "Mark selected missed wake-ups as reviewed.",
      inputSchema: protocol.ack.input,
    },
    (args) => reply(request("ack", args, project)),
  );

  server.registerTool(
    "alert_owner",
    {
      description: "Queue an urgent message for the project's configured owners.",
      inputSchema: protocol.alert.input,
    },
    (args) => reply(request("alert", args, project)),
  );

  await server.connect(new StdioServerTransport());
}
