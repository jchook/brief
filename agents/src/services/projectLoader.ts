import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ExecutiveSummaryOutput, ResearchOutput } from '../agents/investorAgents';
import { resolveProjectPath, resolveProjectDir } from '../utils/paths';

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

export async function loadRunningSummary(slug: string): Promise<string> {
  const summaryPath = resolveProjectPath(slug, 'running-summary.md');
  try {
    return await fs.readFile(summaryPath, 'utf8');
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code !== 'ENOENT') {
      throw error;
    }

    const fallback = await loadLatestHistoricalSummary(slug);
    return fallback ?? '_No running summary exists yet. Begin the timeline with today’s insights._';
  }
}

async function loadLatestHistoricalSummary(slug: string): Promise<string | null> {
  const projectDir = resolveProjectDir(slug);
  try {
    const entries = await fs.readdir(projectDir, { withFileTypes: true });
    const runDirs = entries
      .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}--/.test(entry.name))
      .sort((a, b) => b.name.localeCompare(a.name));

    for (const dir of runDirs) {
      const candidate = path.join(projectDir, dir.name, 'running-summary.md');
      try {
        return await fs.readFile(candidate, 'utf8');
      } catch (error) {
        const err = error as NodeJS.ErrnoException;
        if (err.code === 'ENOENT') {
          continue;
        }
        throw error;
      }
    }
  } catch (error) {
    const err = error as NodeJS.ErrnoException;
    if (err.code !== 'ENOENT') {
      throw error;
    }
  }
  return null;
}

export async function saveRunningSummary(slug: string, summaryContent: string): Promise<string> {
  const summaryPath = resolveProjectPath(slug, 'running-summary.md');
  await fs.mkdir(path.dirname(summaryPath), { recursive: true });
  await fs.writeFile(summaryPath, summaryContent, 'utf8');
  return summaryPath;
}

type ProjectRunArtifacts = {
  projectSlug: string;
  timestamp: string;
  prompt: string;
  research: ResearchOutput;
  executiveSummary: ExecutiveSummaryOutput;
  runningSummary: string;
};

export async function persistProjectRun({
  projectSlug,
  timestamp,
  prompt,
  research,
  executiveSummary,
  runningSummary,
}: ProjectRunArtifacts): Promise<string> {
  const runDir = resolveProjectPath(projectSlug, timestamp);
  await fs.mkdir(runDir, { recursive: true });
  const runReadmePath = path.join(runDir, 'README.md');
  const markdown = buildRunReadme({
    projectSlug,
    timestamp,
    prompt,
    research,
    executiveSummary,
    runningSummary,
  });
  await fs.writeFile(runReadmePath, markdown, 'utf8');
  await fs.writeFile(path.join(runDir, 'running-summary.md'), runningSummary, 'utf8');
  return runReadmePath;
}

function buildRunReadme({
  projectSlug,
  timestamp,
  prompt,
  research,
  executiveSummary,
  runningSummary,
}: ProjectRunArtifacts): string {
  const lines: string[] = [];
  lines.push(`# ${projectSlug} — Brief ${timestamp}`);
  lines.push(`**Prompt:** ${prompt}`);
  lines.push(`**Generated:** ${new Date().toISOString()}`);

  lines.push('## Running Summary Snapshot');
  lines.push(runningSummary);

  lines.push('## Executive Summary');
  lines.push(`### TL;DR\n${executiveSummary.tlDr}`);

  lines.push('### Signal Summary');
  if (executiveSummary.signalSummary.length === 0) {
    lines.push('_No signals provided._');
  } else {
    lines.push(
      executiveSummary.signalSummary
        .map((signal) => `- **${signal.label}** — ${signal.takeaway}`)
        .join('\n'),
    );
  }

  lines.push('### Status vs Thesis');
  lines.push(formatBulletSection(executiveSummary.statusVsThesis));

  lines.push('### Action Posture');
  lines.push(executiveSummary.actionPosture);

  lines.push('## Research Recon');
  lines.push('### Macro Signals');
  lines.push(formatBulletSection(research.macroSignals));

  lines.push('### Findings');
  if (research.findings.length === 0) {
    lines.push('_No findings recorded._');
  } else {
    lines.push(
      research.findings
        .map((finding, index) => {
          return [
            `#### ${index + 1}. ${finding.headline}`,
            `- Source: ${finding.source}`,
            `- Published: ${finding.publishedAt}`,
            `- Impact: ${finding.impact}`,
            `- Risk: ${finding.risk}`,
            `- Confidence: ${finding.confidence}`,
            '',
            finding.summary,
          ].join('\n');
        })
        .join('\n\n'),
    );
  }

  lines.push('### Watch Items');
  lines.push(formatBulletSection(research.watchItems));

  return lines.join('\n\n');
}

function formatBulletSection(items: string[]): string {
  if (!items.length) {
    return '_None recorded._';
  }
  return items.map((item) => `- ${item}`).join('\n');
}
