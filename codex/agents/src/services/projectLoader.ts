import { promises as fs } from 'node:fs';
import path from 'node:path';
import { resolveProjectPath } from '../utils/paths';

export async function loadProjectMarkdown(slug: string): Promise<string> {
  const projectFile = resolveProjectPath(slug);
  try {
    return await fs.readFile(projectFile, 'utf8');
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code === 'ENOENT') {
      throw new Error(`Project file not found at ${projectFile}`);
    }
    throw error;
  }
}

export async function listProjectNotes(slug: string): Promise<string[]> {
  const notesDir = resolveProjectPath(slug, 'notes');
  try {
    const entries = await fs.readdir(notesDir);
    return entries
      .filter((file) => file.endsWith('.md'))
      .sort()
      .map((file) => path.join(notesDir, file));
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}
