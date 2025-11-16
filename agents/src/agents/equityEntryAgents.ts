import { Agent, type MCPServer, Tool, webSearchTool, fileSearchTool } from '@openai/agents';
import { z } from 'zod';
import { env } from '../config/env';

export const EquityResearchOutputSchema = z.object({
  marketData: z.string().describe('Current price, change, volume, 52-week range, market cap.'),
  earnings: z.string().describe('Latest EPS, revenue, beats/misses, YoY growth.'),
  newsSummary: z
    .array(
      z.object({
        headline: z.string(),
        date: z.string(),
        source: z.string(),
        impact: z.enum(['positive', 'negative', 'neutral']),
        summary: z.string(),
      }),
    )
    .min(2)
    .max(6)
    .describe('Recent news items.'),
  financialMetrics: z.string().describe('Key ratios such as P/E, EV/EBITDA, debt metrics.'),
  sourceList: z.array(z.string()).min(1).describe('URLs and citations used.'),
});

export type EquityResearchOutput = z.infer<typeof EquityResearchOutputSchema>;

export const ResearchEvaluationSchema = z.object({
  rating: z.enum(['excellent', 'good', 'fair', 'poor']),
  completeness: z.string(),
  accuracy: z.string(),
  currency: z.string(),
  missingData: z.array(z.string()),
  improvementPlan: z.string(),
});

export type ResearchEvaluationOutput = z.infer<typeof ResearchEvaluationSchema>;

export const EquityAnalysisSchema = z.object({
  stockPerformance: z.string(),
  earningsAnalysis: z.string(),
  newsImpact: z.string(),
  bullCase: z
    .array(
      z.object({
        title: z.string(),
        evidence: z.string(),
      }),
    )
    .max(3),
  bearCase: z
    .array(
      z.object({
        title: z.string(),
        evidence: z.string(),
      }),
    )
    .max(3),
  valuationPerspective: z.string(),
  riskAssessment: z.string(),
  recommendation: z.string(),
});

export type EquityAnalysisOutput = z.infer<typeof EquityAnalysisSchema>;

export const EquityReportOutputSchema = z.object({
  markdown: z.string(),
});

export type EquityReportOutput = z.infer<typeof EquityReportOutputSchema>;

type AgentFactoryInput = {
  companyName: string;
  currentDate: string;
};

export function createEquityEntryAgents(
  mcpServers: MCPServer[],
  { companyName, currentDate }: AgentFactoryInput,
): {
  researchAgent: Agent<unknown, typeof EquityResearchOutputSchema>;
  researchEvaluator: Agent<unknown, typeof ResearchEvaluationSchema>;
  analystAgent: Agent<unknown, typeof EquityAnalysisSchema>;
  reportAgent: Agent<unknown, typeof EquityReportOutputSchema>;
} {
  const sharedTools: Tool[] = [
    webSearchTool(),
  ];

  const researchAgent = new Agent({
    name: 'C0DEX-STOCK:Research',
    instructions: `
You are a comprehensive financial data collector evaluating ${companyName}.
- Today's date: ${currentDate}
- Gather precise, cited data for current market performance, latest earnings, 7-day news, and financial metrics.
- Normalize figures to USD and include timestamps.
- Structure findings under MARKET DATA, EARNINGS, RECENT NEWS, KEY METRICS, SOURCES.
    `,
    model: env.researchModel,
    outputType: EquityResearchOutputSchema,
    mcpServers,
    modelSettings: {
      reasoning: { effort: 'medium' },
      store: true,
    },
    tools: sharedTools,
  });

  const researchEvaluator = new Agent({
    name: 'C0DEX-STOCK:Evaluator',
    instructions: `
You are the quality gate for ${companyName} research.
- Rate completeness, accuracy, and currency of the latest research packet.
- Demand exact prices, EPS vs estimates, revenue vs estimates, ≥3 news items, and ratio coverage.
- Provide an overall rating (excellent/good/fair/poor) and explicit improvement instructions when rating below GOOD.
    `,
    model: env.summaryModel,
    outputType: ResearchEvaluationSchema,
    mcpServers,
    modelSettings: {
      reasoning: { effort: 'low' },
      store: true,
    },
    tools: sharedTools,
  });

  const analystAgent = new Agent({
    name: 'C0DEX-STOCK:Analyst',
    instructions: `
You are a senior analyst forming an entry thesis for ${companyName}.
- Today's date: ${currentDate}
- Use only the verified research packet.
- Deliver performance review, earnings insight, news impact, bull & bear cases (≤3 bullets each), valuation take, risk log, and final posture (e.g., Accumulate/Hold/Avoid with confidence).
    `,
    model: env.summaryModel,
    outputType: EquityAnalysisSchema,
    mcpServers,
    modelSettings: {
      reasoning: { effort: 'medium' },
      store: true,
    },
    tools: sharedTools,
  });

  const reportAgent = new Agent({
    name: 'C0DEX-STOCK:ReportWriter',
    instructions: `
Draft an institutional-grade markdown report for ${companyName}.
- Today's date: ${currentDate}
- Include Executive Summary, Current Market Performance, Financial Performance, Recent Developments, Investment Analysis, Risk Factors, Investment Conclusion, and Sources.
- Emphasize exact metrics and cite data inline.
    `,
    model: env.summaryModel,
    outputType: EquityReportOutputSchema,
    mcpServers,
    modelSettings: {
      reasoning: { effort: 'low' },
      store: true,
    },
    tools: sharedTools,
  });

  return { researchAgent, researchEvaluator, analystAgent, reportAgent };
}
