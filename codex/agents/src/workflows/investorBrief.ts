import { AgentInputItem, Runner, withTrace } from '@openai/agents';
import { createInvestorAgents, type ExecutiveSummaryOutput, type ResearchOutput } from '../agents/investorAgents';
import { loadProjectMarkdown } from '../services/projectLoader';
import { createMcpServers, closeMcpServers } from '../mcp';
import { env } from '../config/env';

export type InvestorBriefInput = {
  projectSlug?: string;
  prompt?: string;
};

export type InvestorBriefResult = {
  research: ResearchOutput;
  executiveSummary: ExecutiveSummaryOutput;
};

export async function runInvestorBriefWorkflow({
  projectSlug = 'vista',
  prompt = 'Provide a daily investor brief',
}: InvestorBriefInput): Promise<InvestorBriefResult> {
  const projectMarkdown = await loadProjectMarkdown(projectSlug);
  const mcpServers = createMcpServers();
  const { researchAgent, synthesisAgent } = createInvestorAgents(mcpServers);

  const conversation: AgentInputItem[] = [
    {
      role: 'user',
      content: [
        {
          type: 'input_text',
          text: [
            `PROJECT_SLUG: ${projectSlug}`,
            `PROMPT: ${prompt}`,
            'PROJECT_CONTEXT:',
            projectMarkdown,
          ].join('\n\n'),
        },
      ],
    },
  ];

  return withTrace(`investor-brief:${projectSlug}`, async () => {
    const runner = new Runner({
      traceMetadata: {
        workflow: 'investor-brief',
        project: projectSlug,
        __trace_source__: env.traceSource,
      },
    });

    try {
      const researchResult = await runner.run(researchAgent, conversation);
      if (!researchResult.finalOutput) {
        throw new Error('Research agent did not produce output');
      }

      conversation.push(...researchResult.newItems.map((item) => item.rawItem));
      conversation.push({
        role: 'user',
        content: [
          {
            type: 'input_text',
            text: 'Synthesize the research into the required brief template.',
          },
        ],
      });

      const briefResult = await runner.run(synthesisAgent, conversation);
      if (!briefResult.finalOutput) {
        throw new Error('Briefing agent did not produce output');
      }

      return {
        research: researchResult.finalOutput,
        executiveSummary: briefResult.finalOutput,
      };
    } finally {
      await closeMcpServers(mcpServers);
    }
  });
}
