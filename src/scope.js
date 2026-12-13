import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, realpathSync } from 'node:fs';

const artifacts = new Set([
  '.openspec.yaml',
  'proposal.md',
  'design.md',
  'review.md',
  'tasks.md',
  'drift.json',
]);
const utf8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

function git(...args) {
  const { error, status, stdout, stderr } = spawnSync('git', ['--no-replace-objects', ...args]);
  if (error) throw error;
  if (status !== 0) {
    if (args[0] === 'merge-base' && status === 1) throw new Error('Plan base must be an ancestor of HEAD');
    throw new Error(`git ${args[0]} failed: ${stderr.toString().trim() || `exit ${status}`}`);
  }
  return utf8.decode(stdout);
}

export function checkScope(change, { base, files }) {
  const root = git('rev-parse', '--show-toplevel').replace(/\n$/, '');
  if (realpathSync(root) !== process.cwd()) throw new Error('Run verification from the Git repository root');
  if (git('rev-parse', '--verify', `${base}^{commit}`).trim() !== base) {
    throw new Error('Plan base must be a full Git commit ID');
  }
  git('merge-base', '--is-ancestor', base, 'HEAD');

  const allowed = new Set(files);
  const prefix = `openspec/changes/${change}/`;
  function checkPath(file, symlink) {
    if (symlink) throw new Error(`Symlink not allowed: ${file}`);
    if (file.startsWith(prefix)) {
      const relative = file.slice(prefix.length);
      if (artifacts.has(relative) || /^specs\/(?:[^/]+\/)+spec\.md$/.test(relative)) return;
    }
    if (!allowed.has(file)) throw new Error(`Outside approved scope: ${file}`);
  }

  // Compare each layer separately: a later edit can undo an out-of-scope change.
  // With renames disabled both endpoints appear, each with its own file mode.
  for (const revisions of [[base, 'HEAD'], ['--cached', 'HEAD'], []]) {
    const entries = git(
      'diff',
      '--raw',
      '-z',
      '--no-renames',
      '--ignore-submodules=none',
      ...revisions,
      '--',
    ).split('\0');
    for (let i = 0; i < entries.length - 1; i += 2) {
      checkPath(entries[i + 1], entries[i].split(' ', 2)[1] === '120000');
    }
  }
  for (const file of git('ls-files', '--others', '--exclude-standard', '-z').split('\0')) {
    if (file) checkPath(file, lstatSync(file).isSymbolicLink());
  }
}

function readArtifact(change, name) {
  const file = `openspec/changes/${change}/${name}`;
  if (!lstatSync(file).isFile()) throw new Error(`${file} must be a regular file, not a symlink`);
  return utf8.decode(readFileSync(file));
}

export function parseRecord(text, label) {
  // JSON.parse silently overwrites duplicate keys. Compare the surviving field
  // count with the number of key separators outside JSON strings.
  let fields = 0;
  let record;
  try {
    record = JSON.parse(text, (_, value) => {
      if (value && typeof value === 'object' && !Array.isArray(value)) fields += Object.keys(value).length;
      return value;
    });
  } catch (error) {
    throw new Error(`${label}: invalid JSON: ${error.message}`, { cause: error });
  }
  for (const [token] of text.matchAll(/"(?:[^"\\]|\\.)*"|:/g)) {
    if (token === ':') fields--;
  }
  if (fields !== 0) throw new Error(`${label}: duplicate JSON field`);
  return record;
}

function hasDriftEvidence(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!/[\p{L}\p{N}]/u.test(text) || /^(?:<.*>|\{\{.*\}\})$/s.test(text)) return false;
  if (/^\[?(?:todo|fixme|tbd|placeholder)\b/i.test(text)) return false;
  if (/^\[?(?:unknown|none|null|n\/?a|empty|false|open|deferred)\]?[.!]?$/i.test(text)) return false;

  // Reject explicit statuses and failure counts, not mentions of failure paths in prose.
  if (
    /(?:^|[\s:=])(?<!\b(?:0|no)\s)\[?(?:fail(?:ed|ure)?|error|pending|unresolved|blocked|skipped)\]?(?:[.!]?$|:)/im.test(
      text,
    )
  )
    return false;
  if (/\bnot (?:yet )?(?:run|tested|checked|verified|executed|resolved)(?:[.!]?$|:)/im.test(text))
    return false;
  if (/\b(?:0|no) tests?(?: run| executed| found)?[.!]?$/im.test(text)) return false;
  if (/\b[1-9]\d*\s+(?:failures?|failed|errors?)(?:[.,;:]|$)/im.test(text)) return false;
  return !/\bexit(?:ed)?(?: with)?(?: code| status)?[:=]?\s*[1-9]\d*(?:[.,;:]|$)/im.test(text);
}

export function checkDelivery(change, { tasks }, phase, reviewDigest) {
  let index = 0;
  for (const line of readArtifact(change, 'tasks.md').split(/\r\n?|\n/)) {
    if (!/^(?:\s*>)*\s*(?:[-*+]|\d+[.)])?\s*\[[\sxX]?\]/.test(line)) continue;
    const match = /^- \[([ x])\] (.+)$/.exec(line);
    if (!match || match[2] !== tasks[index]) {
      throw new Error(`tasks.md checkbox ${index + 1} does not match the reviewed plan`);
    }
    if (phase === 'archive' && match[1] !== 'x') throw new Error(`Incomplete task: ${tasks[index]}`);
    index++;
  }
  if (index !== tasks.length) throw new Error('tasks.md is missing reviewed tasks');
  if (phase !== 'archive') return;

  const drift = parseRecord(readArtifact(change, 'drift.json'), 'drift.json');
  if (
    !drift ||
    drift.reviewDigest !== reviewDigest ||
    drift.isolated !== true ||
    drift.verdict !== 'pass' ||
    !hasDriftEvidence(drift.reviewer) ||
    !hasDriftEvidence(drift.evidence)
  ) {
    throw new Error(
      'drift.json requires a passing isolated review with evidence for the approved reviewDigest',
    );
  }
  const { checks } = drift;
  if (
    !checks ||
    typeof checks !== 'object' ||
    Array.isArray(checks) ||
    Object.keys(checks).length !== tasks.length
  ) {
    throw new Error('drift.json checks must match the reviewed task IDs');
  }
  for (const task of tasks) {
    const id = task.split(' ', 1)[0];
    if (!hasDriftEvidence(checks[id])) {
      throw new Error(`Missing or invalid drift.json verification evidence for task ${id}`);
    }
  }
}
