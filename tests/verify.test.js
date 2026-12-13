import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';

const cli = resolve(import.meta.dirname, '../bin/cli.js');
const name = 'add-parser';
const hex = /^[0-9a-f]{64}$/;
const lenses = [
  'zoom-out',
  'inventive-catalyst',
  'comprehension',
  'design',
  'structural',
  'style',
  'intermediate-zoom-out',
  'implementation-readiness',
  'codebase-details',
  'readiness-style',
];
const plan = {
  base: 'a'.repeat(40),
  files: ['src/parser.js'],
  tasks: ['1.1 Reject empty input; verify: node --test test/parser.js'],
};
const major = {
  id: 'F1',
  lens: 'design',
  severity: 'major',
  evidence: 'design.md: missing empty input handling',
  disposition: 'PROPOSE FIX',
  resolution: 'design.md task 1.1 now rejects empty input',
};
const block = (tag, data) => `# Parser\n\n\`\`\`egm-${tag}\n${JSON.stringify(data)}\n\`\`\`\n`;
const hash = (record) => createHash('sha256').update(JSON.stringify(record)).digest('hex');
function approved(record) {
  return {
    ...record,
    approval: {
      decision: 'approved',
      by: 'Sam Lee',
      at: '2026-09-11T12:00:00Z',
      reference: 'PR #23 comment 41',
      reviewDigest: hash(record),
    },
  };
}

function report(digest, count = 2, mode = 'full') {
  return {
    version: 1,
    change: name,
    mode,
    rounds: Array.from({ length: count }, (_, i) => ({
      round: i + 1,
      digest,
      findings: [],
      reviewers: (mode === 'full' ? lenses : ['focused']).map((lens) => ({
        lens,
        status: 'completed',
        isolated: true,
        attempt: 1,
        evidence: `PR #23: ${lens} reviewer checked empty input handling in task 1.1, round ${i + 1}`,
      })),
    })),
  };
}

function project(t, metadata = 'schema: egm\n', specs = true) {
  const cwd = mkdtempSync(join(tmpdir(), 'egm-review-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const dir = join(cwd, 'openspec/changes', name);
  function write(file, text) {
    mkdirSync(dirname(join(dir, file)), { recursive: true });
    writeFileSync(join(dir, file), text);
  }
  function json(success, ...args) {
    const { error, status, stdout, stderr } = spawnSync(process.execPath, [cli, ...args, '--json'], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, HOME: cwd, XDG_DATA_HOME: cwd },
    });
    assert.ifError(error);
    const message = `${args.join(' ')} exited ${status}: ${stdout} ${stderr}`;
    assert.ok(success ? status === 0 : status > 0, message);
    const result = JSON.parse(stdout);
    assert.equal(result.ok, success, message);
    if (!success) assert.match(result.error, /\S/);
    assert.ok(!existsSync(join(cwd, 'openspec/schemas')), 'unexpected installer side effect');
    return result;
  }
  write('.openspec.yaml', metadata);
  write('proposal.md', '# Parse input and report empty strings\n');
  write('design.md', block('plan', plan));
  if (specs) write('specs/parser/spec.md', '# Reject empty input\n');
  return {
    dir,
    write,
    json,
    fingerprint: (success = true) => json(success, 'fingerprint', name),
    review: (success) => json(success, 'verify', name, '--phase', 'review'),
    save: (record) => write('review.md', block('review', record)),
  };
}

test('Full: fingerprint, record two clean rounds, then approve before generating tasks', (t) => {
  const p = project(t);
  const { digest, reviewDigest } = p.fingerprint();
  assert.match(digest, hex);
  assert.equal(reviewDigest, undefined);
  p.review(false);
  const record = report(digest);
  p.save(record);
  p.review(false);
  const next = p.fingerprint();
  assert.equal(next.digest, digest);
  assert.equal(next.reviewDigest, hash(record));
  const signed = approved(record);
  signed.approval.reviewDigest = next.reviewDigest;
  p.save(signed);
  const verified = p.review(true);
  assert.equal(verified.change, name);
  assert.equal(verified.mode, 'full');
  assert.equal(verified.phase, 'review');
  assert.equal(verified.digest, digest);
  assert.equal(p.fingerprint().reviewDigest, next.reviewDigest);
  p.json(false, 'verify', name);
  signed.rounds[0].reviewers[0].attempt = 2;
  p.save(signed);
  assert.notEqual(p.fingerprint().reviewDigest, next.reviewDigest);
  p.review(false);
});

test('Lite: only explicit skip_specs permits one focused round without deltas', (t) => {
  const p = project(t, 'preset: egm-lite\n', false);
  p.fingerprint(false);
  p.write('.openspec.yaml', 'preset: egm-lite\nskip_specs: true\n');
  const { digest } = p.fingerprint();
  const record = report(digest, 1, 'lite');
  p.save(record);
  p.review(false);
  p.save(approved(record));
  assert.equal(p.review(true).mode, 'lite');
  record.rounds[0].reviewers = [];
  p.save(approved(record));
  p.review(false);
  p.write('.openspec.yaml', 'schema: egm\nskip_specs: true\n');
  p.fingerprint(false);
});

test('Lite with skip_specs rejects even a stray file in specs', (t) => {
  const p = project(t, 'preset: egm-lite\nskip_specs: true\n', false);
  p.save(approved(report(p.fingerprint().digest, 1, 'lite')));
  p.write('specs/draft.md', '# Draft delta\n');
  p.fingerprint(false);
  p.review(false);
});

test('Full rejects unreviewed files alongside nested specs', (t) => {
  const p = project(t);
  p.write('specs/api/v2/spec.md', '# Reject invalid input\n');
  p.save(approved(report(p.fingerprint().digest)));
  p.review(true);
  p.write('specs/api/v2/notes.txt', 'Allow invalid input instead\n');
  p.fingerprint(false);
  p.review(false);
});

test('reject absent, ambiguous, unsupported and duplicate metadata selectors', (t) => {
  const p = project(t);
  for (const metadata of [
    '{}',
    'schema: egm-lite',
    'preset: other',
    'schema: egm\npreset: egm-lite',
    'schema: egm\npreset: egm',
    'preset: egm\npreset: egm-lite',
  ]) {
    p.write('.openspec.yaml', metadata);
    p.fingerprint(false);
  }
  rmSync(join(p.dir, '.openspec.yaml'));
  p.fingerprint(false);
});

test('fingerprint requires a complete, unambiguous plan with exact project paths and task IDs', (t) => {
  const p = project(t);
  for (const patch of [
    { base: 'HEAD' },
    { files: ['src/*.js'] },
    { files: ['../other.js'] },
    { files: ['/tmp/parser.js'] },
    { files: ['openspec/changes/add-parser/review.md'] },
    { tasks: [] },
    { tasks: ['1.1 Reject empty input'] },
    { tasks: [...plan.tasks, '1.1 Reject spaces; verify: node --test'] },
  ]) {
    p.write('design.md', block('plan', { ...plan, ...patch }));
    p.fingerprint(false);
  }
  p.write('design.md', block('plan', plan).repeat(2));
  p.fingerprint(false);
  p.write('design.md', block('plan', plan));
  rmSync(join(p.dir, 'proposal.md'));
  p.fingerprint(false);
});

test('approval does not transfer to a different change or a different exact set of inputs', (t) => {
  const p = project(t, 'preset: egm\n');
  const spec = 'specs/api/v2/parser/spec.md';
  p.write(spec, '# Empty input yields a parse error\n');
  const { digest } = p.fingerprint();
  const signed = approved(report(digest));
  p.save(signed);
  assert.equal(p.review(true).mode, 'full');
  const copy = join(dirname(p.dir), 'other-parser');
  cpSync(p.dir, copy, { recursive: true });
  p.json(false, 'verify', 'other-parser', '--phase', 'review');
  p.json(false, 'fingerprint', 'other-parser');
  rmSync(join(copy, 'review.md'));
  assert.notEqual(p.json(true, 'fingerprint', 'other-parser').digest, digest);
  p.write('specs/extra/nested/spec.md', '# New capability\n');
  p.review(false);
  rmSync(join(p.dir, 'specs/extra'), { recursive: true });
  renameSync(join(p.dir, 'specs/api'), join(p.dir, 'specs/service'));
  p.review(false);
  renameSync(join(p.dir, 'specs/service'), join(p.dir, 'specs/api'));
  p.write(spec, '# Empty input yields a parse error\r\n');
  p.review(false);
  rmSync(join(p.dir, spec));
  p.review(false);
  p.write(spec, '# Empty input yields a parse error\n');
  p.write('.openspec.yaml', 'schema: egm\n');
  p.review(false);
  p.write('.openspec.yaml', 'preset: egm\n');
  p.write('design.md', block('plan', { ...plan, files: ['src/other.js'] }));
  p.review(false);
  p.write('design.md', block('plan', plan));
  p.write('proposal.md', '# Allow empty strings\n');
  const fresh = p.fingerprint().digest;
  assert.notEqual(fresh, digest);
  p.review(false);
  for (const round of signed.rounds) round.digest = fresh;
  p.save(signed);
  p.review(false);
});

test('same bytes reached through a symlink cannot authorize review', (t) => {
  const p = project(t);
  p.save(approved(report(p.fingerprint().digest)));
  for (const path of ['proposal.md', 'specs/parser', 'review.md', '.']) {
    const source = join(p.dir, path);
    const target = join(dirname(p.dir), 'external');
    renameSync(source, target);
    symlinkSync(target, source);
    p.review(false);
    rmSync(source);
    renameSync(target, source);
  }
});

test('approval must be explicit, attributable and bound to a single record', (t) => {
  const p = project(t);
  const record = report(p.fingerprint().digest);
  for (const patch of [
    { decision: 'pending' },
    { decision: 'rejected' },
    { by: '' },
    { by: '<name>' },
    { at: 'yesterday' },
    { reference: 'TODO' },
    { reviewDigest: '0'.repeat(64) },
  ]) {
    const signed = approved(record);
    Object.assign(signed.approval, patch);
    p.save(signed);
    p.review(false);
  }
  const valid = block('review', approved(record));
  for (const text of ['# Approved', '```egm-review\n{bad json}\n```', valid + valid]) {
    p.write('review.md', text);
    p.review(false);
  }
});

test('convergence uses complete final rounds, not aggregates or a human override', (t) => {
  const p = project(t);
  const { digest } = p.fingerprint();
  const passing = report(digest, 3);
  passing.rounds[0].findings.push(major);
  passing.rounds[1].reviewers[0].attempt = 2;
  p.save(approved(passing));
  p.review(true);
  // Rebind every negative record so a stale approval cannot mask a validation bug.
  function reject(record) {
    p.save(approved(record));
    p.review(false);
  }
  reject(report(digest, 1));
  reject(report(digest, 6));
  reject({ ...report(digest), version: 2 });
  reject({ ...report(digest), change: 'another-change' });
  reject({ ...report(digest), mode: 'lite' });
  for (const mutate of [
    (rounds) => {
      rounds[1].round = 1;
    },
    (rounds) => {
      rounds[1].round = 3;
    },
    (rounds) => {
      rounds[0].digest = 'f'.repeat(64);
    },
    (rounds) => {
      rounds[0].reviewers.splice(4, 1);
    },
    (rounds) => {
      rounds[0].reviewers[4] = rounds[0].reviewers[3];
    },
    (rounds) => {
      rounds[0].findings = [major];
    },
  ]) {
    const record = report(digest);
    mutate(record.rounds);
    reject(record);
  }
  for (const patch of [
    { status: 'failed', attempt: 2 },
    { attempt: 3 },
    { isolated: false },
    { evidence: 'TODO' },
  ]) {
    const record = report(digest);
    Object.assign(record.rounds[0].reviewers[0], patch);
    reject(record);
  }
  const trailingDirty = report(digest, 3);
  trailingDirty.rounds[2].findings.push(major);
  reject(trailingDirty);
  const capped = report(digest, 5);
  capped.rounds[3].findings.push(major);
  reject(capped);
  for (const patch of [
    { resolution: '' },
    { disposition: 'CONTEST', resolution: '' },
    { disposition: 'ESCALATE', resolution: '' },
    { disposition: 'DECLINE' },
    { evidence: '' },
    { severity: 'minor' },
  ]) {
    const record = report(digest, 3);
    record.rounds[0].findings.push({ ...major, ...patch });
    reject(record);
  }
  const reopened = report(digest, 4);
  reopened.rounds[0].findings.push(major);
  reopened.rounds[1].findings.push({ ...major, disposition: 'CONTEST' });
  reject(reopened);
});

test('bad flags, phase or change path fail as JSON without falling through to installation', (t) => {
  const p = project(t);
  p.save(approved(report(p.fingerprint().digest)));
  for (const args of [
    ['verify', name, '--phase', 'review', '--force'],
    ['verify'],
    ['verify', name, '--phase'],
    ['verify', name, '--phase', 'unknown'],
    ['fingerprint', name, '--force'],
    ['fingerprint', name, '--phase', 'apply'],
    ['fingerprint', `../${name}`],
    ['fingerprint', name, 'extra'],
    ['verfiy', name],
  ])
    p.json(false, ...args);
});
