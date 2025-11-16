import path from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = path.resolve(moduleDir, '../../..');
const defaultAgentsRoot = path.resolve(moduleDir, '../..');

const repoRoot = process.env.BRIEF_REPO_ROOT ? path.resolve(process.env.BRIEF_REPO_ROOT) : defaultRepoRoot;
const agentsRoot = process.env.BRIEF_AGENTS_ROOT ? path.resolve(process.env.BRIEF_AGENTS_ROOT) : defaultAgentsRoot;
const briefHome = process.env.BRIEF_HOME?.length ? path.resolve(process.env.BRIEF_HOME) : repoRoot;

export const paths = {
  repoRoot,
  agentsRoot,
  briefHome,
};

export function resolveProjectDir(slug: string): string {
  return path.join(paths.briefHome, 'projects', slug);
}

export function resolveProjectPath(slug: string, relative = 'README.md'): string {
  return path.join(resolveProjectDir(slug), relative);
}

export function resolveLocalPath(...segments: string[]): string {
  return path.join(paths.agentsRoot, ...segments);
}

export function resolveAnalysisPath(...segments: string[]): string {
  return path.join(paths.briefHome, 'analyses', ...segments);
}

export function formatRunTimestamp(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return [
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`,
  ].join('--');
}
