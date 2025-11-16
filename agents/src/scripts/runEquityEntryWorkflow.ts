#!/usr/bin/env bun
import { runEquityEntryWorkflow } from '../workflows/equityEntry';

async function main() {
  const [, , companyNameArg, ...promptParts] = process.argv;
  if (!companyNameArg) {
    console.error('Usage: bun run src/scripts/runEquityEntryWorkflow.ts <companyName> [prompt]');
    process.exit(1);
  }

  const prompt = promptParts.length ? promptParts.join(' ').trim() : undefined;

  const result = await runEquityEntryWorkflow({
    companyName: companyNameArg,
    prompt,
  });

  console.log('Equity entry analysis complete.');
  console.log(`Company: ${result.companyName}`);
  console.log(`Report path: ${result.outputPath}`);
}

main().catch((error) => {
  console.error('Failed to run equity entry workflow:', error);
  process.exit(1);
});
