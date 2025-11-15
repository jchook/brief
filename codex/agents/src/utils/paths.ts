import path from 'node:path';
import { fileURLToPath } from 'node:url';

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepoRoot = path.resolve(moduleDir, '../../..');
const defaultAgentsRoot = path.resolve(moduleDir, '../..');

export const paths = {
  repoRoot: process.env.BRIEF_REPO_ROOT
    ? path.resolve(process.env.BRIEF_REPO_ROOT)
    : defaultRepoRoot,
  agentsRoot: process.env.BRIEF_AGENTS_ROOT
    ? path.resolve(process.env.BRIEF_AGENTS_ROOT)
    : defaultAgentsRoot,
};

export function resolveProjectPath(slug: string, relative = 'project.md'): string {
  return path.join(paths.repoRoot, 'projects', slug, relative);
}

export function resolveLocalPath(...segments: string[]): string {
  return path.join(paths.agentsRoot, ...segments);
}
