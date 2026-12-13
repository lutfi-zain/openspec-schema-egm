import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { checkDelivery, checkScope, parseRecord } from './scope.js';

const lenses = {
  full: [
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
  ],
  lite: ['focused'],
};
const utf8 = new TextDecoder('utf-8', { fatal: true });
const hash = (data) => createHash('sha256').update(data).digest('hex');

function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

function fields(value, names, label) {
  const keys = names.split(' ');
  requireThat(
    value &&
      typeof value === 'object' &&
      !Array.isArray(value) &&
      Object.keys(value).length === keys.length &&
      keys.every((key) => Object.hasOwn(value, key)),
    `${label}: expected exactly ${names}`,
  );
}

function text(value, label) {
  const content = typeof value === 'string' && value.trim();
  requireThat(
    content &&
      !/^\[?(?:todo|fixme|tbd|placeholder)(?:\]|:|$)/i.test(content) &&
      !/^(?:[-_.?…]+|<.*>|\{\{.*\}\}|\[?(?:unknown|none|null|n\/?a|pending|open|unresolved|deferred|not resolved)\]?)$/i.test(
        content,
      ),
    `${label}: missing or placeholder text`,
  );
}

// Track other code fences too: an example inside a longer fence isn't a record.
function block(source, tag) {
  let fence, start, body;
  for (const match of source.matchAll(/^ {0,3}(`{3,}|~{3,})([^\r\n]*)$/gm)) {
    const [line, marker, info] = match;
    if (fence) {
      if (!marker.startsWith(fence) || info.trim()) continue;
      if (start !== undefined) body = source.slice(start, match.index);
      fence = start = undefined;
    } else {
      fence = marker;
      if (info.trim() !== tag) continue;
      requireThat(
        marker === '```' && body === undefined,
        `Expected exactly one triple-backtick ${tag} block`,
      );
      start = match.index + line.length;
    }
  }
  requireThat(body?.trim(), `Missing or incomplete ${tag} JSON block`);
  return parseRecord(body, tag);
}

function modeFor(source, hasSpecs) {
  const meta = parse(source, { maxAliasCount: 0 });
  requireThat(
    meta &&
      typeof meta === 'object' &&
      !Array.isArray(meta) &&
      Object.hasOwn(meta, 'schema') !== Object.hasOwn(meta, 'preset') &&
      (meta.schema === 'egm' || ['egm', 'egm-lite'].includes(meta.preset)),
    '.openspec.yaml: specify only schema: egm, preset: egm or preset: egm-lite',
  );
  const mode = meta.preset === 'egm-lite' ? 'lite' : 'full';
  requireThat(
    hasSpecs
      ? meta.skip_specs === undefined || meta.skip_specs === false
      : mode === 'lite' && meta.skip_specs === true,
    'Expected specs/<path>/spec.md; skip_specs: true is only for Lite without specs',
  );
  return mode;
}

function specPaths(root, dir, paths) {
  for (const entry of readdirSync(`${root}/${dir}`, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`;
    requireThat(!entry.isSymbolicLink(), `Symlink not allowed: ${path}`);
    if (entry.isDirectory()) specPaths(root, path, paths);
    else {
      requireThat(entry.name === 'spec.md', `Unexpected file in specs: ${path}`);
      requireThat(dir !== 'specs', 'Each spec.md needs a capability directory');
      paths.push(path);
    }
  }
}

function inputs(change) {
  const root = `openspec/changes/${change}`;
  for (const dir of ['openspec', 'openspec/changes', root]) {
    requireThat(lstatSync(dir).isDirectory(), `Expected directory, not symlink: ${dir}`);
  }
  const paths = [];
  const specs = lstatSync(`${root}/specs`, { throwIfNoEntry: false });
  if (specs) {
    requireThat(specs.isDirectory(), 'Expected specs directory, not symlink');
    specPaths(root, 'specs', paths);
  }
  const hasSpecs = paths.length > 0;
  paths.push('.openspec.yaml', 'proposal.md', 'design.md');
  let mode, plan;
  const files = paths.sort().map((path) => {
    const file = `${root}/${path}`;
    requireThat(lstatSync(file).isFile(), `Expected regular file, not symlink: ${file}`);
    const bytes = readFileSync(file);
    const source = utf8.decode(bytes);
    text(source, file);
    if (path === '.openspec.yaml') mode = modeFor(source, hasSpecs);
    if (path === 'design.md') plan = block(source, 'egm-plan');
    return [path, hash(bytes)];
  });
  return { mode, plan, digest: hash(JSON.stringify({ change, files })) };
}

function checkPath(path) {
  requireThat(typeof path === 'string', 'Expected a literal plan file path');
  const parts = path.split('/');
  requireThat(
    !/[\p{Cc}\\:*?\[\]{}<>]|[!+@]\(/u.test(path) &&
      parts.every((part) => part && part === part.trim() && !/^(?:\.{1,2}|\.git|openspec)$/i.test(part)),
    `Unsafe or nonliteral plan path: ${path}`,
  );
  let current = '';
  for (const part of parts) {
    current = current ? `${current}/${part}` : part;
    const stat = lstatSync(current, { throwIfNoEntry: false });
    if (!stat) break;
    requireThat(
      current === path ? stat.isFile() : stat.isDirectory(),
      `Expected regular file path without symlinks: ${path}`,
    );
  }
}

function checkPlan(plan) {
  fields(plan, 'base files tasks', 'egm-plan');
  requireThat(
    typeof plan.base === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(plan.base),
    'Plan base must be a full lowercase Git commit ID',
  );
  requireThat(
    Array.isArray(plan.files) && plan.files.length && new Set(plan.files).size === plan.files.length,
    'Plan needs a nonempty, unique file allowlist',
  );
  for (const path of plan.files) checkPath(path);
  requireThat(Array.isArray(plan.tasks) && plan.tasks.length, 'Plan needs tasks');
  const ids = new Set();
  for (const task of plan.tasks) {
    const match =
      typeof task === 'string' && /^((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)) (.+?); verify: (.+)$/.exec(task);
    requireThat(
      match && !ids.has(match[1]),
      'Expected unique plan tasks: X.Y description; verify: criterion',
    );
    ids.add(match[1]);
    text(match[2], 'Task description');
    text(match[3], 'Task verification criterion');
  }
}

function checkReviewers(reviewers, roster, label) {
  const missing = new Set(roster);
  requireThat(Array.isArray(reviewers), `${label}: reviewers required`);
  for (const reviewer of reviewers) {
    fields(reviewer, 'lens status isolated attempt evidence', `${label} reviewer`);
    requireThat(missing.delete(reviewer.lens), `${label}: duplicate or unknown reviewer lens`);
    requireThat(
      reviewer.status === 'completed' && reviewer.isolated === true && [1, 2].includes(reviewer.attempt),
      `${label}: ${reviewer.lens} must record completed isolated review in one or two attempts`,
    );
    text(reviewer.evidence, `${label} ${reviewer.lens} evidence`);
  }
  requireThat(!missing.size, `${label}: missing reviewers: ${[...missing].join(', ')}`);
}

function checkRounds(rounds, mode, digest) {
  requireThat(Array.isArray(rounds) && rounds.length && rounds.length <= 5, 'Expected 1–5 review rounds');
  const ids = new Set();
  const seen = new Set();
  let clean = 0;
  for (const [index, round] of rounds.entries()) {
    const label = `Round ${index + 1}`;
    fields(round, 'round digest reviewers findings', label);
    requireThat(
      round.round === index + 1 && typeof round.digest === 'string' && /^[a-f0-9]{64}$/.test(round.digest),
      `${label}: invalid round sequence or digest`,
    );
    requireThat(
      !seen.has(round.digest) || round.digest === rounds[index - 1].digest,
      `${label}: input churn; escalate to a human and restart review`,
    );
    seen.add(round.digest);
    checkReviewers(round.reviewers, lenses[mode], label);
    requireThat(Array.isArray(round.findings), `${label}: findings array required`);
    let serious = false;
    for (const finding of round.findings) {
      fields(finding, 'id lens severity evidence disposition resolution', `${label} finding`);
      const { id, lens, severity, disposition } = finding;
      text(id, 'Finding ID');
      requireThat(
        !/\s/.test(id) && !ids.has(id) && lenses[mode].includes(lens),
        `${label}: invalid finding ID or lens`,
      );
      ids.add(id);
      requireThat(
        ['blocker', 'major', 'nit'].includes(severity) &&
          (['PROPOSE FIX', 'CONTEST', 'ESCALATE'].includes(disposition) ||
            (severity === 'nit' && disposition === 'DECLINE')),
        `${id}: invalid severity or disposition`,
      );
      text(finding.evidence, `${id} evidence`);
      text(finding.resolution, `${id} resolution`);
      requireThat(
        !/^(?:pending|open|unresolved|deferred|awaiting|not resolved)\b/i.test(finding.resolution.trim()),
        `${id}: unresolved finding`,
      );
      if (severity !== 'nit') serious = true;
    }
    clean = !serious && round.digest === digest ? clean + 1 : 0;
  }
  requireThat(
    clean >= (mode === 'full' ? 2 : 1),
    rounds.length === 5
      ? 'Review cap reached without convergence; escalate to a human and restart review'
      : 'Missing consecutive clean final rounds on the current input digest',
  );
}

function checkApproval(approval, digest) {
  fields(approval, 'decision by at reference reviewDigest', 'Human approval');
  requireThat(
    approval.decision === 'approved' && approval.reviewDigest === digest,
    'Expected approval bound to the current reviewDigest',
  );
  text(approval.by, 'Approver');
  text(approval.reference, 'Approval reference');
  const { at } = approval;
  requireThat(
    typeof at === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(at) &&
      Number.isFinite(Date.parse(at)) &&
      new Date(at).toISOString().slice(0, 19) === at.slice(0, 19),
    'Approval needs a valid ISO UTC timestamp',
  );
}

export function run(command, change, phase = 'apply') {
  requireThat(['fingerprint', 'verify'].includes(command), 'Unknown command');
  requireThat(['review', 'apply', 'archive'].includes(phase), 'Unknown verification phase');
  requireThat(
    typeof change === 'string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(change) && change !== 'archive',
    'Expected an active kebab-case change name',
  );
  const { mode, plan, digest } = inputs(change);
  checkPlan(plan);
  const result = { ok: true, change, mode, digest };
  const path = `openspec/changes/${change}/review.md`;
  const review = lstatSync(path, { throwIfNoEntry: false });
  if (!review && command === 'fingerprint') return result;
  requireThat(review?.isFile(), 'Expected regular review.md, not symlink');
  const record = block(utf8.decode(readFileSync(path)), 'egm-review');
  requireThat(record && typeof record === 'object' && !Array.isArray(record), 'Expected egm-review object');
  const { approval, ...report } = record;
  fields(report, 'version change mode rounds', 'egm-review');
  requireThat(
    report.version === 1 && report.change === change && report.mode === mode,
    'Review version, change or mode mismatch',
  );
  result.reviewDigest = hash(JSON.stringify(report));
  if (command === 'fingerprint') return result;
  checkRounds(report.rounds, mode, digest);
  checkApproval(approval, result.reviewDigest);
  if (phase !== 'review') {
    checkDelivery(change, plan, phase, result.reviewDigest);
    checkScope(change, plan);
  }
  return { ...result, phase };
}
