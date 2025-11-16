import { MCPServerStdio } from '@openai/agents';

export const braveSearch = new MCPServerStdio({
  cacheToolsList: true,
  command: 'npx',
  args: ["-y", "@brave/brave-search-mcp-server", "--transport", "stdio"],
  env: {
    BRAVE_API_KEY: process.env.BRAVE_API_KEY ?? '',
  },
});


