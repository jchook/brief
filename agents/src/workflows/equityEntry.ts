import { promises as fs } from 'node:fs';
import path from 'node:path';
import { AgentInputItem, Runner, withTrace } from '@openai/agents';
import {
  createEquityEntryAgents,
  type EquityAnalysisOutput,
  type EquityReportOutput,
  type EquityResearchOutput,
  type ResearchEvaluationOutput,
} from '../agents/equityEntryAgents';
import { createMcpServers, closeMcpServers } from '../mcp';
import { env } from '../config/env';
import { formatRunTimestamp, resolveAnalysisPath } from '../utils/paths';

type QualityRating = ResearchEvaluationOutput['rating'];

export type EquityEntryInput = {
  companyName: string;
  prompt?: string;
  maxIterations?: number;
};

export type EquityEntryResult = {
  companyName: string;
  currentDate: string;
  runTimestamp: string;
  research: EquityResearchOutput;
  analysis: EquityAnalysisOutput;
  evaluation: ResearchEvaluationOutput;
  report: EquityReportOutput;
  outputPath: string;
};

const ACCEPTABLE_RATINGS: QualityRating[] = ['excellent', 'good'];

export async function runEquityEntryWorkflow({
  companyName,
  prompt = 'Evaluate readiness to enter or scale a position.',
  maxIterations = 3,
}: EquityEntryInput): Promise<EquityEntryResult> {
  if (!companyName) {
    throw new Error('companyName is required for equity entry analysis.');
  }

  const currentDate = new Date().toISOString().slice(0, 10);
  const runTimestamp = formatRunTimestamp();
  const companySlug = slugify(companyName);
  const analysisDir = resolveAnalysisPath('equity-entry', companySlug);
  await fs.mkdir(analysisDir, { recursive: true });
  const outputPath = path.join(analysisDir, `${runTimestamp}.md`);

  const mcpServers = await createMcpServers();
  const { researchAgent, researchEvaluator, analystAgent, reportAgent } = createEquityEntryAgents(mcpServers, {
    companyName,
    currentDate,
  });

  const researchConversation: AgentInputItem[] = [
    {
      role: 'user',
      content: [
        {
          type: 'input_text',
          text: [
            `COMPANY_NAME: ${companyName}`,
            `PROMPT: ${prompt}`,
            `CURRENT_DATE: ${currentDate}`,
            'REQUIRED_SECTIONS: MARKET DATA, EARNINGS, RECENT NEWS, KEY METRICS, SOURCES',
          ].join('\n\n'),
        },
      ],
    },
  ];

  return withTrace(`equity-entry:${companySlug}`, async () => {
    const runner = new Runner({
      traceMetadata: {
        workflow: 'equity-entry',
        company: companySlug,
        __trace_source__: env.traceSource,
      },
    });
    registerRunnerDebugHooks(runner);

    try {
      const maxLoops = Math.max(1, maxIterations);
      let researchResult: EquityResearchOutput | null = null;
      let evaluationResult: ResearchEvaluationOutput | null = null;

      for (let iteration = 1; iteration <= maxLoops; iteration += 1) {
        const researchRun = await runner.run(researchAgent, researchConversation);
        if (!researchRun.finalOutput) {
          throw new Error('Research agent did not return output.');
        }
        researchResult = researchRun.finalOutput;

        const evaluatorConversation: AgentInputItem[] = [
          {
            role: 'user',
            content: [
              {
                type: 'input_text',
                text: [
                  `COMPANY_NAME: ${companyName}`,
                  `CURRENT_DATE: ${currentDate}`,
                  'RESEARCH_PACKET:',
                  JSON.stringify(researchResult, null, 2),
                ].join('\n\n'),
              },
            ],
          },
        ];
        const evaluationRun = await runner.run(researchEvaluator, evaluatorConversation);
        if (!evaluationRun.finalOutput) {
          throw new Error('Research evaluator did not return output.');
        }
        const evaluation = evaluationRun.finalOutput;
        evaluationResult = evaluation;

        if (ACCEPTABLE_RATINGS.includes(evaluation.rating)) {
          break;
        }

        if (iteration === maxLoops) {
          throw new Error(
            `Unable to reach acceptable research quality (last rating: ${evaluation.rating}).`,
          );
        }

        researchConversation.push({
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: [
                `FEEDBACK ITERATION ${iteration}`,
                `COMPLETENESS: ${evaluation.completeness}`,
                `ACCURACY: ${evaluation.accuracy}`,
                `CURRENCY: ${evaluation.currency}`,
                'IMPROVEMENT_PLAN:',
                evaluation.improvementPlan,
                'MISSING_DATA:',
                evaluation.missingData.join('\n'),
              ].join('\n\n'),
            },
          ],
        });
      }

      if (!researchResult || !evaluationResult) {
        throw new Error('Research phase did not complete.');
      }

      const analystConversation: AgentInputItem[] = [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: [
                `COMPANY_NAME: ${companyName}`,
                `CURRENT_DATE: ${currentDate}`,
                'VERIFIED_RESEARCH:',
                JSON.stringify(researchResult, null, 2),
              ].join('\n\n'),
            },
          ],
        },
      ];
      const analystRun = await runner.run(analystAgent, analystConversation);
      if (!analystRun.finalOutput) {
        throw new Error('Analyst agent did not return output.');
      }
      const analysisResult = analystRun.finalOutput;

      const reportConversation: AgentInputItem[] = [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: [
                `COMPANY_NAME: ${companyName}`,
                `CURRENT_DATE: ${currentDate}`,
                'VERIFIED_RESEARCH:',
                JSON.stringify(researchResult, null, 2),
                'ANALYSIS_SUMMARY:',
                JSON.stringify(analysisResult, null, 2),
              ].join('\n\n'),
            },
          ],
        },
      ];
      const reportRun = await runner.run(reportAgent, reportConversation);
      if (!reportRun.finalOutput) {
        throw new Error('Report agent did not return output.');
      }

      await fs.writeFile(outputPath, reportRun.finalOutput.markdown, 'utf8');

      return {
        companyName,
        currentDate,
        runTimestamp,
        research: researchResult,
        analysis: analysisResult,
        evaluation: evaluationResult,
        report: reportRun.finalOutput,
        outputPath,
      };
    } finally {
      await closeMcpServers(mcpServers);
    }
  });
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function registerRunnerDebugHooks(runner: Runner): void {
  const log = (event: string, payload: Record<string, unknown>) => {
    const timestamp = new Date().toISOString();
    console.log(`[equity-runner:${event}]`, JSON.stringify({ ts: timestamp, ...payload }));
  };

  runner.on('agent_start', (_ctx, agent) => {
    log('agent_start', { agent: agent.name });
  });

  runner.on('agent_end', (_ctx, agent, output) => {
    log('agent_end', { agent: agent.name, output: truncate(output) });
  });
}

function truncate(value: string, length = 240): string {
  if (value.length <= length) {
    return value;
  }
  return `${value.slice(0, length)}…`;
}
