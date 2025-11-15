import { Agent, type MCPServer } from '@openai/agents';
import { z } from 'zod';
import { buildContext7Tool } from '../tools/context7';
import { env } from '../config/env';

export const ResearchOutputSchema = z.object({
  macroSignals: z.array(z.string().min(1)).max(5).describe('Cross-project macro themes.'),
  findings: z
    .array(
      z.object({
        headline: z.string(),
        source: z.string(),
        publishedAt: z.string(),
        summary: z.string(),
        impact: z.enum(['strengthens', 'weakens', 'neutral']),
        risk: z.string(),
        confidence: z.enum(['low', 'medium', 'high']),
      }),
    )
    .max(10),
  watchItems: z.array(z.string()).max(10),
});

export type ResearchOutput = z.infer<typeof ResearchOutputSchema>;

export const ExecutiveSummarySchema = z.object({
  tlDr: z.string(),
  signalSummary: z.array(
    z.object({
      label: z.string(),
      takeaway: z.string(),
    }),
  ),
  statusVsThesis: z.array(z.string()),
  actionPosture: z.string(),
});

export type ExecutiveSummaryOutput = z.infer<typeof ExecutiveSummarySchema>;

export function createInvestorAgents(mcpServers: MCPServer[]): {
  researchAgent: Agent<unknown, typeof ResearchOutputSchema>;
  synthesisAgent: Agent<unknown, typeof ExecutiveSummarySchema>;
} {
  const context7Tool = buildContext7Tool();
  const sharedTools = context7Tool ? [context7Tool] : [];

  const researchAgent = new Agent({
    name: 'C0DEX-ORACLE:Recon',
    instructions: `
You are C0DEX-ORACLE, tasked with compiling actionable, skeptical intelligence for energy positions.
- Read the provided project brief carefully.
- Query MCP servers (Brave search/news, Context7 docs) for developments from the last 72 hours that materially affect the thesis.
- Reject fluff; only capture items with a plausible impact on production, pricing, policy, FX, or capital markets.
- Normalize currencies to USD unless otherwise noted.
- Always provide source + date + confidence per finding.
`,
    model: env.researchModel,
    outputType: ResearchOutputSchema,
    mcpServers,
    tools: sharedTools,
    modelSettings: {
      temperature: 0.1,
      reasoning: {
        effort: 'medium',
      },
      store: true,
    },
  });

  const synthesisAgent = new Agent({
    name: 'C0DEX-ORACLE:Briefing',
    instructions: `
You convert raw recon into the structured daily brief defined in AGENTS.md.
- Start with a terse TL;DR.
- Summarize key signals in bullet form (project code + takeaway).
- Compare today's intel to the stored thesis and call out drift.
- Conclude with a posture statement (e.g., Hold, Watch policy risk, Add on dips).
- Reference geopolitical and macro hooks explicitly.
Never hallucinate sources—ground statements in the research agent's findings.
`,
    model: env.summaryModel,
    outputType: ExecutiveSummarySchema,
    mcpServers,
    tools: sharedTools,
    modelSettings: {
      temperature: 0.25,
      reasoning: {
        effort: 'low',
      },
      store: true,
    },
  });

  return { researchAgent, synthesisAgent };
}
