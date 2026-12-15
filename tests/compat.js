import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';

const collection = dirname(import.meta.dirname);
const cli = join(collection, 'bin/cli.js');

function project(t) {
  const root = mkdtempSync(join(tmpdir(), 'egm-compat-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'project');
  const home = join(root, 'home');
  mkdirSync(home);
  mkdirSync(join(cwd, 'openspec/changes'), { recursive: true });
  const env = {
    PATH: process.env.PATH,
    HOME: home,
    XDG_CONFIG_HOME: join(home, 'config'),
    XDG_DATA_HOME: join(home, 'data'),
    OPENSPEC_TELEMETRY: '0',
    OPENSPEC_NO_UPDATE_CHECK: '1',
    CI: 'true',
  };
  const run = (command, ...args) =>
    execFileSync(command, args, { cwd, env, encoding: 'utf8', stdio: 'pipe' });
  const openspec = (...args) => run('openspec', ...args);
  const json = (...args) => JSON.parse(openspec(...args, '--json'));
  const write = (path, text) => {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  };
  return { cwd, run, openspec, json, write };
}

function requirement(name, behavior) {
  return `### Requirement: ${name}
The service SHALL ${behavior}.

#### Scenario: Successful delivery
- **WHEN** a delivery completes
- **THEN** the service will ${behavior}.
`;
}

function delta(template) {
  // Keep the published pair's punctuation intact: bold FROM/TO labels look
  // plausible in Markdown but OpenSpec silently drops those renames.
  const pair = template.match(/^.*FROM:.*### Requirement:.*\r?\n.*TO:.*### Requirement:.*$/m);
  assert.ok(pair, 'spec template must demonstrate a FROM/TO pair');
  const rename = pair[0]
    .replace(/(FROM:.*### Requirement: )[^`\r\n]+/, '$1Delivery log')
    .replace(/(TO:.*### Requirement: )[^`\r\n]+/, '$1Delivery history');
  for (const op of ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED']) {
    assert.match(template, new RegExp(`^## ${op} Requirements$`, 'm'));
  }
  return `## ADDED Requirements
${requirement('Delivery time', 'record the delivery timestamp')}
## MODIFIED Requirements
${requirement('Retention', 'keep receipts for thirty days')}
## REMOVED Requirements
### Requirement: Email receipt
**Reason:** Operators use the history view instead.
**Migration:** Read the delivery history for receipts.

## RENAMED Requirements
${rename}
`;
}

test('standalone schema: plan in dependency order, track tasks and archive all delta operations', (t) => {
  const { cwd, run, openspec, json, write } = project(t);
  const version = openspec('--version').trim();
  t.diagnostic(`OpenSpec ${version}`);
  if (process.env.EXPECTED_OPENSPEC_VERSION) assert.equal(version, process.env.EXPECTED_OPENSPEC_VERSION);
  assert.equal(run(process.execPath, cli, '--version').trim(), '2.0.1');
  run(process.execPath, cli);
  assert.equal(json('schema', 'which', 'egm').source, 'project');
  assert.equal(json('schema', 'validate', 'egm').valid, true);

  const change = 'revise-receipts';
  const dir = join(cwd, 'openspec/changes', change);
  const living = join(cwd, 'openspec/specs/receipts/spec.md');
  write(
    living,
    `# Receipts

## Purpose
Delivery receipts let operators audit completed deliveries and investigate errors.

## Requirements
${requirement('Retention', 'keep receipts for seven days')}
${requirement('Email receipt', 'send a receipt by email')}
${requirement('Delivery log', 'log the delivery identifier')}`,
  );
  openspec('new', 'change', change, '--schema', 'egm');
  const instructions = (id) => json('instructions', id, '--change', change);
  const artifact = (id) => {
    const result = instructions(id);
    assert.equal(result.schemaName, 'egm');
    assert.equal(result.artifactId, id);
    assert.match(result.instruction, /\S/);
    assert.ok(
      result.dependencies.every((dep) => dep.done),
      `${id} prerequisites`,
    );
    return result.template;
  };
  const ready = (...ids) => {
    const { artifacts, isPlanningComplete } = json('status', '--change', change);
    assert.deepEqual(
      artifacts
        .filter((a) => a.status === 'ready')
        .map((a) => a.id)
        .sort(),
      ids,
    );
    assert.equal(isPlanningComplete, ids.length === 0);
  };

  ready('proposal');
  const proposal = artifact('proposal');
  assert.match(proposal, /^## Why$/m);
  assert.match(proposal, /^## What Changes$/m);
  write(
    join(dir, 'proposal.md'),
    `# Change: Revise receipts

## Why
Operators need longer access to receipts without filling email inboxes.

## What Changes
Keep timestamped receipts for thirty days in delivery history instead of sending emails.
`,
  );
  ready('design', 'specs');
  assert.match(artifact('design'), /^```egm-plan$/m);
  write(join(dir, 'design.md'), '# Store timestamps and expire receipts after thirty days.\n');
  ready('specs');
  write(join(dir, 'specs/receipts/spec.md'), delta(artifact('specs')));
  ready('review');
  assert.match(artifact('review'), /^```egm-review$/m);
  // OpenSpec tracks presence, not approval. This test exercises its graph only.
  write(join(dir, 'review.md'), '# Review\nReceipt retention checked against the delivery requirements.\n');
  ready('tasks');
  assert.equal(instructions('apply').state, 'blocked');
  assert.match(artifact('tasks'), /- \[ \]/);
  const tasks = '## 1. Receipts\n- [ ] 1.1 Store dated receipts; verify: receipt retention test passes\n';
  write(join(dir, 'tasks.md'), tasks);
  ready();
  const apply = instructions('apply');
  assert.equal(apply.state, 'ready');
  assert.equal(apply.taskTrackingConfigured, true);
  assert.deepEqual(apply.progress, { total: 1, complete: 0, remaining: 1 });
  write(join(dir, 'tasks.md'), tasks.replace('[ ]', '[x]'));
  const done = instructions('apply');
  assert.equal(done.state, 'all_done');
  assert.deepEqual(done.progress, { total: 1, complete: 1, remaining: 0 });

  // validate --strict checks deltas; show also parses proposal headings and content.
  openspec('validate', change, '--strict');
  const { deltas } = json('show', change);
  assert.deepEqual(deltas.map((d) => d.operation).sort(), ['ADDED', 'MODIFIED', 'REMOVED', 'RENAMED']);
  assert.deepEqual(deltas.find((d) => d.operation === 'RENAMED').rename, {
    from: 'Delivery log',
    to: 'Delivery history',
  });
  assert.doesNotMatch(openspec('archive', change, '--yes'), /Proposal warnings/);
  assert.equal(existsSync(dir), false);
  assert.ok(readdirSync(join(cwd, 'openspec/changes/archive')).some((name) => name.endsWith(`-${change}`)));
  openspec('validate', 'receipts', '--type', 'spec', '--strict');
  const merged = readFileSync(living, 'utf8');
  assert.match(merged, /### Requirement: Delivery time\nThe service SHALL record the delivery timestamp/);
  assert.match(merged, /### Requirement: Retention\nThe service SHALL keep receipts for thirty days/);
  assert.match(merged, /### Requirement: Delivery history\nThe service SHALL log the delivery identifier/);
  assert.doesNotMatch(merged, /Email receipt|Delivery log|seven days/);
});

test('OpenSpec 2.4+: local presets supply lifecycle gates and Lite can skip specs', (t) => {
  const { cwd, openspec, json, write } = project(t);
  const version = openspec('--version').trim();
  assert.match(version, /^\d+\.\d+\.\d+/);
  const [major, minor] = version.split('.').map(Number);
  if (major < 2 || (major === 2 && minor < 4)) return t.skip('Presets require OpenSpec 2.4+');

  const presets = ['egm', 'egm-lite'];
  openspec('preset', 'add', ...presets, collection);
  const config = join(cwd, 'openspec/config.yaml');
  const linked = readFileSync(config, 'utf8');
  assert.deepEqual(parse(linked).presets[0].use, presets);
  // Local folders are live links. Only remote links advance on preset update.
  openspec('preset', 'update');
  assert.equal(readFileSync(config, 'utf8'), linked);

  for (const preset of presets) {
    const change = `check-${preset}`;
    const dir = join(cwd, 'openspec/changes', change);
    const create = json('instructions', 'create', '--preset', preset);
    assert.equal(create.preset, preset);
    assert.equal(create.lifecycleError, undefined);
    openspec('new', 'change', change, '--preset', preset);
    const metadata = join(dir, '.openspec.yaml');
    const selectors = parse(readFileSync(metadata, 'utf8'));
    assert.equal(selectors.preset, preset);
    assert.equal(selectors.schema, undefined);
    const instructions = (id) => json('instructions', id, '--change', change);
    const proposal = instructions('proposal');
    assert.equal(proposal.preset, preset);
    assert.equal(proposal.schemaName, 'egm');
    for (const phase of ['apply', 'archive']) {
      const result = instructions(phase);
      assert.equal(result.preset, preset);
      assert.equal(result.lifecycleError, undefined);
      assert.ok(result.operationGuidance?.length, `${preset} ${phase} guidance`);
      const before = result.lifecycle.before.map((action) => action.instructions).join('\n');
      assert.match(before, /openspec-schema-egm verify/);
      assert.match(before, new RegExp(`--phase ${phase}\\b`));
    }
    if (preset === 'egm-lite') {
      appendFileSync(metadata, '\nskip_specs: true\n');
      write(
        join(dir, 'proposal.md'),
        '## Why\nA duplicated formatter makes maintenance unnecessarily difficult.\n\n## What Changes\nShare the formatter without changing its output.\n',
      );
      write(join(dir, 'design.md'), '# Reuse the existing formatter.\n');
      const { artifacts } = json('status', '--change', change);
      assert.equal(artifacts.find((a) => a.id === 'specs').status, 'skipped');
      assert.equal(artifacts.find((a) => a.id === 'review').status, 'ready');
      assert.equal(artifacts.find((a) => a.id === 'tasks').status, 'blocked');
      assert.equal(instructions('specs').skipped, true);
      openspec('validate', change, '--strict');
    }
  }
});
