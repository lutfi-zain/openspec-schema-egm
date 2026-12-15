import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { devNull, tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const fixture = join(import.meta.dirname, '../examples/webhook-delivery');
const cli = join(import.meta.dirname, '../bin/cli.js');
const change = 'add-webhook-delivery';

test('Full webhook example: review, apply, run the planned check, then verify archive', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'egm-example-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const dir = join(cwd, 'openspec/changes', change);
  const read = (name) => readFileSync(join(fixture, name), 'utf8');
  const write = (name, text) => writeFileSync(join(dir, name), text);

  // Don't inherit a caller's GIT_DIR, index, hooks or signing preferences.
  const env = { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: devNull, GIT_CONFIG_NOSYSTEM: '1' };
  const run = (cmd, ...args) => execFileSync(cmd, args, { cwd, env, encoding: 'utf8' }).trim();
  const git = (...args) => run('git', ...args);
  const egm = (...args) => run(process.execPath, cli, ...args);
  const fingerprint = () => JSON.parse(egm('fingerprint', change, '--json'));
  function verify(phase) {
    const result = JSON.parse(egm('verify', change, '--phase', phase, '--json'));
    assert.partialDeepStrictEqual(result, { ok: true, change, mode: 'full', phase, digest, reviewDigest });
  }

  assert.match(egm('--version'), /^(?:openspec-schema-egm )?v?2\.0\.1$/);
  git('init', '--quiet');
  const base = git(
    '-c',
    'user.name=Example',
    '-c',
    'user.email=example@example.invalid',
    'commit-tree',
    git('write-tree'),
    '-m',
    'Empty webhook project',
  );
  git('update-ref', 'HEAD', base);

  mkdirSync(join(dir, 'specs/webhook-delivery'), { recursive: true });
  for (const name of ['.openspec.yaml', 'proposal.md', 'specs/webhook-delivery/spec.md']) {
    copyFileSync(join(fixture, name), join(dir, name));
  }
  write('design.md', read('design.md').replace('$BASE', base));
  const { digest } = fingerprint();
  assert.match(digest, /^[a-f0-9]{64}$/);

  // Only replay the bundled synthetic decision inside this temporary repository.
  const review = read('review.md').replaceAll('$DIGEST', digest);
  const block = review.match(/```egm-review\r?\n([\s\S]+?)\r?\n```/)[1];
  const { approval, ...unsigned } = JSON.parse(block);
  write('review.md', review.replace(block, JSON.stringify(unsigned)));
  const { reviewDigest } = fingerprint();
  assert.match(reviewDigest, /^[a-f0-9]{64}$/);
  write('review.md', review.replace(approval.reviewDigest, reviewDigest));
  verify('review');

  const tasks = read('tasks.md');
  write('tasks.md', tasks);
  verify('apply');
  for (const name of ['check.mjs', 'delivery.mjs']) {
    copyFileSync(join(fixture, 'implementation', name), join(cwd, name));
  }
  const drift = read('drift.json').replace('$REVIEW_DIGEST', reviewDigest);
  assert.equal(run(process.execPath, 'check.mjs'), JSON.parse(drift).checks['1.1']);
  write('tasks.md', tasks.replace('- [ ]', '- [x]'));
  write('drift.json', drift);
  verify('archive');
});
