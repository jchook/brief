import fs from 'node:fs';
import {
  type MCPServer,
  MCPServerStdio,
  MCPServerStreamableHttp,
  MCPServerSSE,
} from '@openai/agents';
import { env } from './config/env';
import { resolveLocalPath } from './utils/paths';

type Transport = 'stdio' | 'http' | 'sse';

type CustomServerDefinition = {
  name: string;
  transport?: Transport;
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  cacheToolsList?: boolean;
};

export async function createMcpServers(): Promise<MCPServer[]> {
  const servers: MCPServer[] = [];

  if (env.braveApiKey) {
    servers.push(
      new MCPServerStdio({
        name: 'brave-search',
        command: 'npx',
        args: ['-y', '@brave/brave-search-mcp-server', '--transport', 'stdio'],
        env: {
          BRAVE_API_KEY: env.braveApiKey,
        },
        cacheToolsList: true,
      }),
    );
  }

  const customServers = loadCustomServerDefinitions();
  for (const definition of customServers) {
    const server = instantiateCustomServer(definition);
    if (server) {
      servers.push(server);
    }
  }

  await connectServers(servers);
  return servers;
}

export async function closeMcpServers(servers: MCPServer[]): Promise<void> {
  await Promise.all(
    servers.map(async (server) => {
      try {
        await server.close();
      } catch (error) {
        console.warn(`Failed to close MCP server ${server.name}:`, error);
      }
    }),
  );
}

function instantiateCustomServer(definition: CustomServerDefinition): MCPServer | null {
  const transport: Transport = definition.transport ?? 'stdio';
  if (transport === 'stdio') {
    if (!definition.command) {
      console.warn(`Skipping MCP server ${definition.name}: command missing`);
      return null;
    }
    return new MCPServerStdio({
      name: definition.name,
      command: definition.command,
      args: definition.args,
      env: definition.env,
      cacheToolsList: definition.cacheToolsList ?? true,
    });
  }

  if (transport === 'http') {
    if (!definition.url) {
      console.warn(`Skipping MCP HTTP server ${definition.name}: url missing`);
      return null;
    }
    return new MCPServerStreamableHttp({
      name: definition.name,
      url: definition.url,
      cacheToolsList: definition.cacheToolsList ?? true,
    });
  }

  if (!definition.url) {
    console.warn(`Skipping MCP SSE server ${definition.name}: url missing`);
    return null;
  }
  return new MCPServerSSE({
    name: definition.name,
    url: definition.url,
    cacheToolsList: definition.cacheToolsList ?? true,
  });
}

async function connectServers(servers: MCPServer[]): Promise<void> {
  for (const server of servers) {
    try {
      await server.connect();
    } catch (error) {
      console.error(`Failed to initialize MCP server ${server.name}:`, error);
      try {
        await server.close();
      } catch (closeError) {
        console.warn(`Failed to close MCP server ${server.name} after initialization error:`, closeError);
      }
      throw error;
    }
  }
}

function loadCustomServerDefinitions(): CustomServerDefinition[] {
  const configPath = resolveLocalPath('config', 'mcp.servers.json');
  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { servers?: CustomServerDefinition[] };
    if (!Array.isArray(parsed.servers)) {
      console.warn('No servers array found in MCP config');
      return [];
    }
    return parsed.servers;
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code === 'ENOENT') {
      return [];
    }
    console.warn('Failed to parse MCP config file', error);
    return [];
  }
}
