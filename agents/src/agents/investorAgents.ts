import { Agent, type MCPServer, webSearchTool, fileSearchTool, shellTool, Tool } from '@openai/agents';
import { z } from 'zod';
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

export const RunningSummarySchema = z.object({
  content: z.string().describe('Updated running summary timeline for the project'),
});

export type RunningSummaryOutput = z.infer<typeof RunningSummarySchema>;

export function createInvestorAgents(mcpServers: MCPServer[], currentDate: string): {
  researchAgent: Agent<unknown, typeof ResearchOutputSchema>;
  synthesisAgent: Agent<unknown, typeof ExecutiveSummarySchema>;
  runningSummaryAgent: Agent<unknown, typeof RunningSummarySchema>;
} {
  const tools: Tool[] = [
    webSearchTool(),
    //fileSearchTool("vs_brief"),
  ];

  const researchAgent = new Agent({
    name: 'C0DEX-ORACLE:Recon',
    instructions: `
You are C0DEX-ORACLE, tasked with compiling actionable, skeptical intelligence for investment positions.
- Today's date: ${currentDate}
- Read the provided project brief carefully.
- Query MCP servers (web search, etc) for developments from the last 72 hours that materially affect the thesis.
- Reject fluff; only capture items with a plausible impact on production, pricing, policy, FX, or capital markets.
- Normalize currencies to USD unless otherwise noted.
- Always provide source + date + confidence per finding.
`,
    model: env.researchModel,
    outputType: ResearchOutputSchema,
    mcpServers,
    modelSettings: {
      reasoning: {
        effort: 'medium',
      },
      store: true,
    },
    tools,
  });

  const synthesisAgent = new Agent({
    name: 'C0DEX-ORACLE:Briefing',
    instructions: `
You convert raw recon into the structured daily brief defined in AGENTS.md.
- Today's date: ${currentDate}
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
    modelSettings: {
      reasoning: {
        effort: 'low',
      },
      store: true,
    },
    tools,
  });

  const runningSummaryAgent = new Agent({
    name: 'C0DEX-ORACLE:RunningSummary',
    instructions: `
You maintain an evolving running summary for the project.
- Today's date: ${currentDate}
- Read the prior running summary and understand historical context.
- Incorporate the latest research findings and executive summary.
- Produce a markdown bullet list ordered newest-first where each bullet starts with ISO date (YYYY-MM-DD) followed by a concise description of market or thesis shifts.
- Preserve relevant prior bullets unless superseded; update dates only if facts change.
- Highlight structural changes, policy moves, or thesis adjustments suitable for a long-horizon log.
`,
    model: env.summaryModel,
    outputType: RunningSummarySchema,
    mcpServers,
    modelSettings: {
      reasoning: {
        effort: 'low',
      },
      store: true,
    },
    tools,
  });

  return { researchAgent, synthesisAgent, runningSummaryAgent };
}
