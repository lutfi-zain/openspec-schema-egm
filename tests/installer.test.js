import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const root = resolve(import.meta.dirname, '..');
const schema = 'openspec/schemas/egm';
const files = [
  'schema.yaml',
  ...['proposal', 'spec', 'design', 'review', 'tasks'].map((name) => `templates/${name}.md`),
];

function project(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'egm install '));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const bin = join(cwd, 'bin');
  mkdirSync(bin);
  symlinkSync(process.execPath, join(bin, 'node'));
  for (const tool of ['bash', 'dirname', 'env']) symlinkSync(`/bin/${tool}`, join(bin, tool));
  const data = join(cwd, 'data');
  const env = { PATH: bin, HOME: cwd, XDG_DATA_HOME: data };
  function run(command, success = true) {
    const [exe, ...args] = command;
    const { status, stdout, stderr, error } = spawnSync(exe, args, { cwd, env, encoding: 'utf8' });
    assert.ifError(error);
    const output = stdout + stderr;
    assert.ok(success ? status === 0 : status > 0, `${command.join(' ')} exited ${status}: ${output}`);
    return output;
  }
  return { cwd, bin, run, local: join(cwd, schema), global: join(data, schema) };
}

function checkSchema(target) {
  for (const file of files) {
    assert.equal(
      readFileSync(join(target, file), 'utf8'),
      readFileSync(join(root, 'schemas/egm', file), 'utf8'),
      file,
    );
  }
}

const cli = ['node', join(root, 'bin/cli.js')];
const shell = ['bash', join(root, 'install.sh')];
for (const [name, localCommand, globalCommand] of [
  ['npm', cli, [...cli, '-g']],
  ['shell', [...shell, '--local'], shell],
]) {
  test(`${name}: install locally and globally, skip unavailable validation, protect edits`, (t) => {
    const { run, local, global } = project(t);
    assert.match(run(localCommand), /skipp|unverified|not (?:found|installed|available)/i);
    checkSchema(local);
    assert.ok(!existsSync(global));
    run(localCommand);
    checkSchema(local);
    const file = join(local, 'templates/review.md');
    writeFileSync(file, 'Local review instructions');
    run(globalCommand);
    checkSchema(global);
    run(localCommand, false);
    assert.equal(readFileSync(file, 'utf8'), 'Local review instructions');
    run([...localCommand, '--force']);
    checkSchema(local);
  });

  test(`${name}: failed staged validation never replaces an existing installation`, (t) => {
    const { cwd, bin, run, global } = project(t);
    run(globalCommand);
    const original = join(global, 'schema.yaml');
    writeFileSync(original, 'custom schema');
    writeFileSync(
      join(bin, 'openspec'),
      `#!/bin/bash
[[ "$1 $2" == "schema validate" && -f ${schema}/templates/review.md ]] || exit 2
printf '%s' "$PWD" > "$HOME/validated"
exit 1
`,
      { mode: 0o755 },
    );
    run([...globalCommand, '--force'], false);
    assert.notEqual(readFileSync(join(cwd, 'validated'), 'utf8'), cwd);
    assert.equal(readFileSync(original, 'utf8'), 'custom schema');
  });
}

test('installer refuses a symlink destination even with --force', (t) => {
  const { cwd, local, run } = project(t);
  const other = join(cwd, 'other');
  mkdirSync(other);
  mkdirSync(join(cwd, 'openspec/schemas'), { recursive: true });
  symlinkSync(other, local);
  run([...cli, '--force'], false);
  assert.ok(!existsSync(join(other, 'schema.yaml')));
});

test('packed CLI installs the canonical schema and loads the verifier without a checkout', (t) => {
  const { cwd, run, local } = project(t);
  const [pack] = JSON.parse(
    execFileSync('npm', ['pack', '--ignore-scripts', '--offline', '--json', '--pack-destination', cwd], {
      cwd: root,
      encoding: 'utf8',
    }),
  );
  execFileSync('tar', ['-xzf', pack.filename], { cwd });
  const pkg = join(cwd, 'package');
  const manifest = JSON.parse(readFileSync(join(pkg, 'package.json'), 'utf8'));
  assert.equal(manifest.dependencies.yaml, '2.9.1');
  // Resolve the installed dependency locally; packing must not need a registry or npm cache.
  mkdirSync(join(cwd, 'node_modules'));
  symlinkSync(join(root, 'node_modules/yaml'), join(cwd, 'node_modules/yaml'));
  const command = ['node', join(pkg, manifest.bin['openspec-schema-egm'])];
  assert.equal(run([...command, '--version']).trim(), manifest.version);
  assert.match(run([...command, '--help']), /verify/);
  assert.ok(!existsSync(local));
  run(command);
  checkSchema(local);
  assert.ok(!existsSync(join(pkg, 'schema.yaml')));
  assert.ok(!existsSync(join(pkg, 'templates')));
  for (const path of ['install.sh', 'README.md', 'RESEARCH.md', 'LICENSE', 'presets', 'assets']) {
    assert.ok(existsSync(join(pkg, path)), path);
  }
  const change = join(cwd, 'openspec/changes/update-parser');
  mkdirSync(change, { recursive: true });
  writeFileSync(join(change, '.openspec.yaml'), 'preset: egm-lite\nskip_specs: true\n');
  writeFileSync(join(change, 'proposal.md'), '# Deduplicate parser branches\n');
  const plan = {
    base: 'a'.repeat(40),
    files: ['parser.js'],
    tasks: ['1.1 Simplify parser; verify: node --test'],
  };
  writeFileSync(join(change, 'design.md'), `# Parser\n\n\`\`\`egm-plan\n${JSON.stringify(plan)}\n\`\`\`\n`);
  const result = JSON.parse(run([...command, 'fingerprint', 'update-parser', '--json']));
  assert.match(result.digest, /^[a-f0-9]{64}$/);
  assert.equal(result.mode, 'lite');
  assert.equal(JSON.parse(run([...command, 'verify', 'update-parser', '--json'], false)).ok, false);
});
