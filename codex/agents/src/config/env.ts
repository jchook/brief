import fs from 'node:fs';
import path from 'node:path';
import { config as loadEnv } from 'dotenv';
import { paths } from '../utils/paths';

const candidateEnvFiles = [
  path.join(paths.repoRoot, '.env.local'),
  path.join(paths.repoRoot, '.env'),
  path.join(paths.agentsRoot, '.env.local'),
  path.join(paths.agentsRoot, '.env'),
];

for (const filePath of candidateEnvFiles) {
  if (fs.existsSync(filePath)) {
    loadEnv({ path: filePath, override: true });
  }
}

export const env = {
  openAiApiKey: process.env.OPENAI_API_KEY ?? '',
  researchModel: process.env.OPENAI_RESEARCH_MODEL ?? 'gpt-5.1-mini',
  summaryModel: process.env.OPENAI_SUMMARY_MODEL ?? 'gpt-5.1',
  traceSource: process.env.TRACE_SOURCE ?? 'agents/openai',
  braveApiKey: process.env.BRAVE_API_KEY ?? '',
  context7ApiKey: process.env.CONTEXT7_API_KEY ?? '',
  context7BaseUrl: process.env.CONTEXT7_BASE_URL ?? '',
  context7LibraryId: process.env.CONTEXT7_LIBRARY_ID ?? '',
};

export type AppEnv = typeof env;

export function requireEnv<K extends keyof AppEnv>(key: K): AppEnv[K] {
  const value = env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${String(key)}`);
  }
  return value;
}
