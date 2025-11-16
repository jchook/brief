import { AgentInputItem, Runner, withTrace } from '@openai/agents';
import {
  createInvestorAgents,
  type ExecutiveSummaryOutput,
  type ResearchOutput,
  type RunningSummaryOutput,
} from '../agents/investorAgents';
import { loadProjectMarkdown, loadRunningSummary, persistProjectRun, saveRunningSummary } from '../services/projectLoader';
import { createMcpServers, closeMcpServers } from '../mcp';
import { env } from '../config/env';
import { formatRunTimestamp } from '../utils/paths';

export type InvestorBriefInput = {
  projectSlug?: string;
  prompt?: string;
};

export type InvestorBriefResult = {
  research: ResearchOutput;
  executiveSummary: ExecutiveSummaryOutput;
  projectSlug: string;
  runTimestamp: string;
  outputPath: string;
  runningSummary: RunningSummaryOutput;
};

export async function runInvestorBriefWorkflow({
  projectSlug = 'vista',
  prompt = 'Provide a daily investor brief',
}: InvestorBriefInput): Promise<InvestorBriefResult> {
  const projectMarkdown = await loadProjectMarkdown(projectSlug);
  const priorRunningSummary = await loadRunningSummary(projectSlug);
  const currentDate = new Date().toISOString().slice(0, 10);
  const runTimestamp = formatRunTimestamp();
  const mcpServers = await createMcpServers();
  const { researchAgent, synthesisAgent, runningSummaryAgent } = createInvestorAgents(mcpServers, currentDate);

  const conversation: AgentInputItem[] = [
    {
      role: 'user',
      content: [
        {
          type: 'input_text',
          text: [
            `PROJECT_SLUG: ${projectSlug}`,
            `PROMPT: ${prompt}`,
            `CURRENT_DATE: ${currentDate}`,
            'PROJECT_CONTEXT:',
            projectMarkdown,
            'RUNNING_SUMMARY:',
            priorRunningSummary,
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
    registerRunnerDebugHooks(runner);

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

      const runningSummaryConversation: AgentInputItem[] = [
        {
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: [
                `PROJECT_SLUG: ${projectSlug}`,
                `CURRENT_DATE: ${currentDate}`,
                'EXISTING_RUNNING_SUMMARY:',
                priorRunningSummary,
                'EXECUTIVE_SUMMARY:',
                JSON.stringify(briefResult.finalOutput, null, 2),
                'RESEARCH_OUTPUT:',
                JSON.stringify(researchResult.finalOutput, null, 2),
              ].join('\n\n'),
            },
          ],
        },
      ];

      const runningSummaryResult = await runner.run(runningSummaryAgent, runningSummaryConversation);
      if (!runningSummaryResult.finalOutput) {
        throw new Error('Running summary agent did not produce output');
      }

      await saveRunningSummary(projectSlug, runningSummaryResult.finalOutput.content);

      const outputPath = await persistProjectRun({
        projectSlug,
        timestamp: runTimestamp,
        prompt,
        research: researchResult.finalOutput,
        executiveSummary: briefResult.finalOutput,
        runningSummary: runningSummaryResult.finalOutput.content,
      });

      return {
        research: researchResult.finalOutput,
        executiveSummary: briefResult.finalOutput,
        projectSlug,
        runTimestamp,
        outputPath,
        runningSummary: runningSummaryResult.finalOutput,
      };
    } finally {
      await closeMcpServers(mcpServers);
    }
  });
}

function registerRunnerDebugHooks(runner: Runner): void {
  const log = (event: string, payload: Record<string, unknown>) => {
    const timestamp = new Date().toISOString();
    console.log(`[runner:${event}]`, JSON.stringify({ ts: timestamp, ...payload }));
  };

  runner.on('agent_start', (_ctx, agent) => {
    log('agent_start', { agent: agent.name });
  });

  runner.on('agent_end', (_ctx, agent, output) => {
    log('agent_end', { agent: agent.name, output: truncate(output) });
  });

  runner.on('agent_handoff', (_ctx, fromAgent, toAgent) => {
    log('agent_handoff', { from: fromAgent.name, to: toAgent.name });
  });

  runner.on('agent_tool_start', (_ctx, agent, tool, details) => {
    const callId = getToolCallId(details);
    log('agent_tool_start', {
      agent: agent.name,
      tool: tool.name,
      callId,
    });
  });

  runner.on('agent_tool_end', (_ctx, agent, tool, result, details) => {
    const callId = getToolCallId(details);
    log('agent_tool_end', {
      agent: agent.name,
      tool: tool.name,
      callId,
      result: truncate(result),
    });
  });
}

function truncate(value: string, length = 240): string {
  if (value.length <= length) {
    return value;
  }
  return `${value.slice(0, length)}…`;
}

function getToolCallId(details: unknown): string {
  if (
    details &&
    typeof details === 'object' &&
    'toolCall' in details &&
    details.toolCall &&
    typeof (details as { toolCall: { id?: unknown } }).toolCall === 'object'
  ) {
    const id = (details as { toolCall: { id?: unknown } }).toolCall.id;
    if (typeof id === 'string' && id.length > 0) {
      return id;
    }
  }
  return 'unknown';
}
