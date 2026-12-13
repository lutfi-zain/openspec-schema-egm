import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { checkDelivery, checkScope } from '../src/scope.js';

const change = 'add-hook';
const dir = `openspec/changes/${change}`;
const tasks = ['1.1 Add hook; verify: run unit tests', '2.1 Deliver event; verify: inspect response'];
const digest = 'c'.repeat(64);
const drift = {
  reviewDigest: digest,
  reviewer: 'Rae',
  isolated: true,
  verdict: 'pass',
  evidence: 'Delivery matches the event spec: response is \"202: Accepted\".',
  checks: { 1.1: 'Unit tests passed', 2.1: 'Server returned 202' },
};

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function snapshot(parent) {
  const tree = git('write-tree');
  const id = git('commit-tree', tree, '-m', 'snapshot', ...(parent ? ['-p', parent] : []));
  git('update-ref', 'HEAD', id);
  return id;
}

function sandbox(t) {
  const cwd = process.cwd();
  const env = process.env;
  const root = mkdtempSync(join(tmpdir(), 'egm-scope-'));
  t.after(() => {
    process.chdir(cwd);
    process.env = env;
    rmSync(root, { recursive: true, force: true });
  });
  process.chdir(root);
  process.env = {
    PATH: env.PATH,
    HOME: root,
    XDG_CONFIG_HOME: root,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };
  mkdirSync(dir, { recursive: true });
}

function repository(t) {
  sandbox(t);
  git('init', '-q');
  writeFileSync('main.js', 'original');
  writeFileSync('other.js', 'other');
  git('add', '.');
  return { base: snapshot(), files: ['main.js'] };
}

test('scope accepts only planned files and the current change artifacts', (t) => {
  const plan = repository(t);
  writeFileSync('main.js', 'committed');
  git('add', 'main.js');
  snapshot(plan.base);
  writeFileSync('main.js', 'staged');
  git('add', 'main.js');
  writeFileSync('main.js', 'unstaged');
  mkdirSync(`${dir}/specs/events/hooks`, { recursive: true });
  for (const name of [
    '.openspec.yaml',
    'proposal.md',
    'design.md',
    'review.md',
    'tasks.md',
    'drift.json',
    'specs/events/hooks/spec.md',
  ]) {
    writeFileSync(`${dir}/${name}`, 'artifact');
  }
  checkScope(change, plan);
  mkdirSync(`${dir}-other`);
  for (const file of [
    `${dir}/specs/events/hooks/script.js`,
    `${dir}/extra.md`,
    `${dir}-other/tasks.md`,
    'main.js\nextra',
  ]) {
    writeFileSync(file, 'extra');
    assert.throws(() => checkScope(change, plan), /outside approved scope/i);
    rmSync(file);
  }
});

test('scope catches deletions and edits even if undone in another layer', (t) => {
  const plan = repository(t);
  const verify = () => checkScope(change, plan);
  rmSync('other.js');
  assert.throws(verify, /other\.js/);
  writeFileSync('other.js', 'changed');
  git('add', 'other.js');
  writeFileSync('other.js', 'other');
  assert.throws(verify, /other\.js/);
  writeFileSync('other.js', 'changed');
  snapshot(plan.base);
  assert.throws(verify, /other\.js/);
  writeFileSync('other.js', 'other');
  git('add', 'other.js');
  assert.throws(verify, /other\.js/);
});

test('both endpoints of a staged rename need approval', (t) => {
  const { base } = repository(t);
  renameSync('main.js', 'new name.js');
  git('add', '-A');
  assert.throws(() => checkScope(change, { base, files: ['main.js'] }), /new name\.js/);
  assert.throws(() => checkScope(change, { base, files: ['new name.js'] }), /main\.js/);
  checkScope(change, { base, files: ['main.js', 'new name.js'] });
});

test('a staged symlink cannot be hidden by a regular worktree file', (t) => {
  const plan = repository(t);
  rmSync('main.js');
  symlinkSync('other.js', 'main.js');
  git('add', 'main.js');
  rmSync('main.js');
  writeFileSync('main.js', 'original');
  assert.throws(() => checkScope(change, plan), /symlink/i);
});

test('scope requires a local Git root and an available ancestor commit', (t) => {
  const plan = repository(t);
  assert.throws(() => checkScope(change, { ...plan, base: 'f'.repeat(40) }), /git rev-parse/i);
  writeFileSync('main.js', 'unrelated');
  git('add', 'main.js');
  snapshot();
  assert.throws(() => checkScope(change, plan), /ancestor/i);
  process.chdir(dir);
  assert.throws(() => checkScope(change, plan), /repository root/i);
});

function checklist(items, state = 'x') {
  writeFileSync(`${dir}/tasks.md`, ['# Tasks', ...items.map((item) => `- [${state}] ${item}`)].join('\r\n'));
}

test('apply permits pending tasks but requires every exact checkbox in reviewed order', (t) => {
  sandbox(t);
  const apply = () => checkDelivery(change, { tasks }, 'apply', digest);
  checklist(tasks, ' ');
  apply();
  assert.throws(() => checkDelivery(change, { tasks }, 'archive', digest), /incomplete/i);
  for (const items of [
    tasks.toReversed(),
    tasks.slice(1),
    [...tasks, tasks[0]],
    [tasks[0], `${tasks[1]} `],
  ]) {
    checklist(items);
    assert.throws(apply, /tasks\.md/);
  }
  for (const extra of ['  * [ ] extra', '- [X] extra', '1. [x] extra']) {
    checklist(tasks);
    writeFileSync(`${dir}/tasks.md`, `\n${extra}`, { flag: 'a' });
    assert.throws(apply, /tasks\.md/);
  }
});

test('archive binds an isolated passing drift review and exact check evidence to the approval', (t) => {
  sandbox(t);
  checklist(tasks);
  const archive = () => checkDelivery(change, { tasks }, 'archive', digest);
  const report = (patch) => writeFileSync(`${dir}/drift.json`, JSON.stringify({ ...drift, ...patch }));
  assert.throws(archive, /drift\.json/);
  report({});
  archive();
  const duplicate = JSON.stringify(drift).replace('"checks":{', '"checks":{"1.\\u0031":"fail",');
  writeFileSync(`${dir}/drift.json`, duplicate);
  assert.throws(archive, /duplicate JSON field/);
  for (const patch of [
    { reviewDigest: 'd'.repeat(64) },
    { reviewer: ' ' },
    { isolated: false },
    { verdict: 'fail' },
    { evidence: '' },
    { checks: { 1.1: 'pass' } },
    { checks: { ...drift.checks, 3.1: 'pass' } },
    { checks: { ...drift.checks, 2.1: ' ' } },
    { checks: { 1.1: 'pass', 2.2: 'pass' } },
  ]) {
    report(patch);
    assert.throws(archive, /drift\.json/);
  }
});

test('archive rejects unfinished or failed drift evidence even with a pass verdict', (t) => {
  sandbox(t);
  checklist(tasks);
  const archive = () => checkDelivery(change, { tasks }, 'archive', digest);
  const report = (patch) => writeFileSync(`${dir}/drift.json`, JSON.stringify({ ...drift, ...patch }));
  for (const patch of [
    { reviewer: '<independent reviewer name>' },
    { reviewer: ' [Pending] ' },
    { evidence: '<comparison of approved behavior with implementation and scenario coverage>' },
    { evidence: 'TODO: compare the scenarios' },
    { evidence: 'Unresolved' },
    { evidence: 'FAIL: missing retry coverage' },
  ]) {
    report(patch);
    assert.throws(archive, /drift\.json/, JSON.stringify(patch));
  }
  for (const result of [
    '<command, observed passing results and covered boundaries>',
    '{{result}}',
    '...',
    'N/A',
    'none',
    'pending',
    'not run',
    '0 tests executed',
    'skipped',
    'FAILED',
    'Unit tests failed.',
    'node --test: 4 passed, 1 failure',
    'npm test exited with code 1',
  ]) {
    report({ checks: { ...drift.checks, 1.1: result } });
    assert.throws(archive, /verification evidence for task 1\.1/, result);
  }
  report({ checks: { 1.1: '0 failures', 2.1: 'Error handling verified: 3 passed, 0 failed' } });
  archive();
});

test('delivery does not follow symlinked tasks or drift records', (t) => {
  sandbox(t);
  checklist(tasks);
  writeFileSync(`${dir}/drift.json`, JSON.stringify(drift));
  for (const name of ['tasks.md', 'drift.json']) {
    const file = `${dir}/${name}`;
    renameSync(file, `${file}.bak`);
    symlinkSync(`${name}.bak`, file);
    assert.throws(() => checkDelivery(change, { tasks }, 'archive', digest), /symlink/i);
    rmSync(file);
    renameSync(`${file}.bak`, file);
  }
});
