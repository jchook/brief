#!/usr/bin/env bun
import { env, requireEnv } from './config/env';
import { runInvestorBriefWorkflow } from './workflows/investorBrief';

async function main() {
  requireEnv('openAiApiKey');

  const projectSlug = process.argv[2] ?? process.env.PROJECT ?? 'vista';
  const promptArg = process.argv.slice(3).join(' ').trim();
  const userPrompt = promptArg.length > 0 ? promptArg : process.env.BRIEF_PROMPT ?? 'Run daily recon';

  const result = await runInvestorBriefWorkflow({
    projectSlug,
    prompt: userPrompt,
  });

  console.log('░▒▓ Research');
  console.log(JSON.stringify(result.research, null, 2));

  console.log('\n░▒▓ Executive Summary');
  console.log(JSON.stringify(result.executiveSummary, null, 2));
}

main().catch((error) => {
  console.error('Workflow execution failed:', error);
  process.exitCode = 1;
});
