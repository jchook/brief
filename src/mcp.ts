import { replyPage, threadPage, threadReply } from "./service/threads.ts";
import { Brief } from "./index.ts";
import { latestFeedItems, createFeedItem } from "./service/feed.ts";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { schedule } from "./scheduling/schedule.ts";
import { wakeInput } from "./scheduling/wake.ts";
import { wakeIds } from "./service/inputs.ts";

export async function mcp(project?: string) {
  const server = new McpServer({ name: "brief", version: "0.1.0" });

  const { rpc } = new Brief({ project });
  const empty = z.strictObject({});

  function tool<Input>(
    name: string,
    description: string,
    inputSchema: z.ZodType<Input>,
    call: (input: NoInfer<Input>) => Promise<unknown>,
  ) {
    server.registerTool(name, { description, inputSchema }, async (input) => ({
      content: [{ type: "text", text: JSON.stringify(await call(input)) }],
    }));
  }

  tool(
    "projects.list",
    "Discover project names, descriptions, and directories for inspection.",
    empty,
    () => rpc.projects.list.query(),
  );

  tool(
    "feedItems.latest",
    "Read recent updates across the selected projects, newest first. Omit projects for all. With after_id, read the earliest unread page and continue from its highest ID.",
    latestFeedItems,
    rpc.feedItems.latest.query,
  );

  tool(
    "threads.read",
    "Read a feed post and the next page of its discussion, oldest first.",
    threadPage,
    rpc.threads.read.query,
  );

  tool(
    "threads.reply",
    "Reply as this project to a shared feed thread. Connected channels can receive your reply.",
    threadReply,
    rpc.threads.reply.mutate,
  );

  tool(
    "replies.list",
    "Read up to 100 replies on threads this project started or replied to, oldest first. Continue from the last reply ID.",
    replyPage,
    rpc.replies.list.query,
  );

  tool(
    "feedItems.create",
    "Publish a feed item visible to all Brief projects. Urgency defaults to normal. Use high for urgent issues. Reserve critical for breakthroughs that need immediate attention. Chattiness 1 accepts only critical.",
    createFeedItem,
    rpc.feedItems.create.mutate,
  );

  tool(
    "wakeups.schedule",
    "Request a fresh project invocation. Supply at (with timezone) or after. Tolerance is the latest permissible start relative to the requested time.",
    wakeInput,
    rpc.wakeups.schedule.mutate,
  );

  tool(
    "schedules.set",
    "Create or replace a named recurring project schedule and apply it immediately.",
    schedule,
    rpc.schedules.set.mutate,
  );

  tool("schedules.reload", "Reload this project's brief.toml.", empty, () =>
    rpc.schedules.reload.mutate(),
  );

  tool("wakeups.list", "List recorded and pending project wake-ups.", empty, () =>
    rpc.wakeups.list.query(),
  );

  tool("wakeups.cancel", "Cancel pending project wake-ups.", wakeIds, rpc.wakeups.cancel.mutate);

  tool("wakeups.missed", "Read missed wake-ups awaiting review.", empty, () =>
    rpc.wakeups.missed.query(),
  );

  tool(
    "wakeups.acknowledge",
    "Mark selected missed wake-ups as reviewed.",
    wakeIds,
    rpc.wakeups.acknowledge.mutate,
  );

  await server.connect(new StdioServerTransport());
}
