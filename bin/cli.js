#!/usr/bin/env node

import { parseArgs } from 'node:util';
import pkg from '../package.json' with { type: 'json' };

const usage = `Usage: openspec-schema-egm [--global | -g] [--force]
       openspec-schema-egm --version
       openspec-schema-egm --help
       openspec-schema-egm fingerprint <change> [--json]
       openspec-schema-egm verify <change> [--phase review|apply|archive] [--json]

No arguments installs the standalone schema in openspec/schemas/egm.
Use --global for the OpenSpec user data directory. --force replaces the entire
existing egm directory, including local edits. Before running review commands,
check --version against the required version (${pkg.version}). The default phase is apply.`;

async function main(args) {
  const [command, ...rest] = args;
  if (args.length === 1) {
    if (command === '--version' || command === '-v') return console.log(pkg.version);
    if (command === '--help' || command === '-h') return console.log(usage);
  }

  if (args.every((arg) => ['-g', '--global', '--force'].includes(arg))) {
    const { install } = await import('../src/install.js');
    return install({
      global: args.includes('-g') || args.includes('--global'),
      force: args.includes('--force'),
    });
  }

  if (command !== 'fingerprint' && command !== 'verify') throw new Error(usage);
  const options = { json: { type: 'boolean' } };
  if (command === 'verify') options.phase = { type: 'string', multiple: true };
  const { values, positionals } = parseArgs({ args: rest, options, allowPositionals: true });
  if (positionals.length !== 1) throw new Error(`${command} requires exactly one change name`);
  const [phase = 'apply'] = values.phase ?? [];
  if (values.phase?.length > 1 || !['review', 'apply', 'archive'].includes(phase)) {
    throw new Error('Expected one --phase: review, apply or archive');
  }

  const { run } = await import('../src/verify.js');
  const result = run(command, positionals[0], phase);
  if (values.json) return console.log(JSON.stringify(result));
  console.log(
    `${result.change} (${result.mode}): ${command === 'verify' ? `${phase} verified` : 'fingerprint'}`,
  );
  console.log(`digest: ${result.digest}`);
  if (result.reviewDigest) console.log(`reviewDigest: ${result.reviewDigest}`);
}

const args = process.argv.slice(2);
try {
  await main(args);
} catch (error) {
  process.exitCode = 1;
  if (args.includes('--json')) console.log(JSON.stringify({ ok: false, error: error.message }));
  else console.error(`Error: ${error.message}`);
}
