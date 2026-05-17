#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises';
import { renderBrief } from './brief-core.mjs';

function usage() {
  console.log(`Usage:
  evidence-brief <input.json> [--format markdown|json|csv] [--out path]

Examples:
  node src/cli.mjs examples/remote-work-scan.json
  node src/cli.mjs examples/remote-work-scan.json --format csv --out brief.csv
`);
}

function parseArgs(argv) {
  const args = [...argv];
  const options = { format: 'markdown', out: '' };
  const input = args.shift();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === '--format' || arg === '-f') {
      options.format = args[++index];
    } else if (arg === '--out' || arg === '-o') {
      options.out = args[++index];
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return { input, options };
}

async function main() {
  const { input, options } = parseArgs(process.argv.slice(2));
  if (options.help || !input) {
    usage();
    return;
  }
  const payload = JSON.parse(await readFile(input, 'utf8'));
  const output = renderBrief(payload, options.format);
  if (options.out) {
    await writeFile(options.out, output);
    return;
  }
  process.stdout.write(output);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
