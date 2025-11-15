import { tool, type Tool } from '@openai/agents';
import { z } from 'zod';
import { env } from '../config/env';

const context7RequestSchema = z.object({
  query: z.string().min(3, 'Query must be at least 3 characters'),
  library: z.string().min(1).default(env.context7LibraryId || ''),
  topic: z.string().optional(),
  limit: z.number().int().min(1).max(25).default(5),
});

export function buildContext7Tool(): Tool | null {
  if (!env.context7ApiKey || !env.context7BaseUrl) {
    return null;
  }

  return tool({
    name: 'context7_lookup',
    description:
      'Search Context7 for relevant documentation or research snippets. Use to ground claims in primary sources.',
    parameters: context7RequestSchema,
    execute: async (input) => {
      const payload = {
        library: input.library || env.context7LibraryId,
        query: input.query,
        topic: input.topic,
        limit: input.limit ?? 5,
      };

      const endpoint = buildContext7Url('/api/search');
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.context7ApiKey}`,
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Context7 lookup failed (${response.status}): ${errorText}`);
      }

      const data = await response.json();
      return JSON.stringify(data, null, 2);
    },
  });
}

function buildContext7Url(pathname: string): string {
  const url = new URL(env.context7BaseUrl);
  url.pathname = pathname;
  return url.toString();
}
