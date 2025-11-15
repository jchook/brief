import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export const configSchema = z.object({
  banner: z
    .string()
    .default("C0DEX-ORACLE utility hub online")
    .describe("Optional greeting banner"),
  debug: z.boolean().default(false).describe("Enable verbose logging"),
});

type ServerConfig = z.infer<typeof configSchema>;

export default function createServer({ config }: { config: ServerConfig }) {
  const server = new McpServer({
    name: "brief-mcp",
    version: "0.1.0",
  });

  const log = (...args: unknown[]) => {
    if (config?.debug) {
      console.log("[brief-mcp]", ...args);
    }
  };

  server.tool(
    "hello",
    "Say hello to someone",
    {
      name: z.string().min(1).describe("Name to greet"),
    },
    async ({ name }) => {
      log("hello", name);
      return {
        content: [
          {
            type: "text",
            text: `${config?.banner ?? "Utility hub ready"}, ${name}.`,
          },
        ],
      };
    },
  );

  server.tool(
    "echo",
    "Echo arbitrary JSON payloads for round-trip testing",
    {
      payload: z.any().describe("Any JSON-serializable payload"),
    },
    async ({ payload }) => {
      log("echo", payload);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              {
                receivedAt: new Date().toISOString(),
                payload,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  return server.server;
}
