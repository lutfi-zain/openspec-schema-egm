import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const source = path.resolve(import.meta.dirname, '../schemas/egm');

function dataHome() {
  if (process.env.XDG_DATA_HOME) return process.env.XDG_DATA_HOME;
  if (process.platform === 'win32')
    return process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local');
  return path.join(os.homedir(), '.local', 'share');
}

function directoryExists(dir) {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isDirectory()) throw new Error(`Refusing symlink or non-directory: ${dir}`);
  return true;
}

// Check each ancestor before creating anything below it, even with --force.
function ensureDirectory(dir) {
  const parent = path.dirname(dir);
  if (parent !== dir) ensureDirectory(parent);
  if (!directoryExists(dir)) fs.mkdirSync(dir);
}

function inventory(root) {
  const entries = new Map();
  function visit(dir) {
    for (const item of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const name = path.join(dir, item.name);
      if (!item.isDirectory() && !item.isFile())
        throw new Error(`Refusing symlink or special file: ${path.join(root, name)}`);
      entries.set(name, item.isFile());
      if (item.isDirectory()) visit(name);
    }
  }
  visit('');
  return entries;
}

function identical(target, incoming) {
  const current = inventory(target);
  if (current.size !== incoming.size) return false;
  for (const [name, file] of incoming) {
    if (current.get(name) !== file) return false;
    if (file && !fs.readFileSync(path.join(source, name)).equals(fs.readFileSync(path.join(target, name))))
      return false;
  }
  return true;
}

function validate(cwd) {
  const options = {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      XDG_DATA_HOME: path.join(cwd, 'data'),
      XDG_CONFIG_HOME: path.join(cwd, 'config'),
      OPENSPEC_TELEMETRY: '0',
      CI: '1',
    },
  };
  // On Windows npm exposes openspec through a .cmd shim, not an executable.
  const windows = process.platform === 'win32';
  if (windows && spawnSync('where.exe', ['openspec'], options).status === 1) return false;
  const result = windows
    ? spawnSync('openspec schema validate egm', { ...options, shell: true })
    : spawnSync('openspec', ['schema', 'validate', 'egm'], options);
  if (!windows && result.error?.code === 'ENOENT') {
    // A broken interpreter in the CLI's shebang also produces ENOENT.
    const dirs = (process.env.PATH ?? '/usr/bin:/bin').split(path.delimiter);
    if (!dirs.some((dir) => fs.existsSync(path.resolve(cwd, dir, 'openspec')))) return false;
  }
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const detail = [result.stdout, result.stderr].join('\n').trim();
    throw new Error(
      `OpenSpec schema validation failed (${result.signal ?? result.status})${detail ? `:\n${detail}` : ''}`,
    );
  }
  return true;
}

export function install({ global, force }) {
  const base = global ? dataHome() : process.cwd();
  if (!path.isAbsolute(base)) throw new Error(`Expected an absolute install base: ${base}`);
  const parent = path.join(base, 'openspec', 'schemas');
  const target = path.join(parent, 'egm');
  if (!directoryExists(source)) throw new Error(`Missing schema directory: ${source}`);
  const incoming = inventory(source);
  if (!incoming.get('schema.yaml') || incoming.get('templates') !== false)
    throw new Error(`Incomplete schema: ${source}`);
  ensureDirectory(parent);

  // Stay on the destination filesystem for renames. Validate as a local project
  // even for a global install, so an existing project schema cannot shadow it.
  const stage = fs.mkdtempSync(path.join(parent, '.egm-'));
  const staged = path.join(stage, 'openspec', 'schemas', 'egm');
  const backup = path.join(stage, 'previous');
  try {
    fs.cpSync(source, staged, { recursive: true });
    const verified = validate(stage);
    const exists = directoryExists(target);
    const unchanged = exists && identical(target, incoming);
    if (!unchanged) {
      if (exists && !force)
        throw new Error(`${target} differs from this package. Back up edits and use --force to replace it.`);
      if (exists) fs.renameSync(target, backup);
      try {
        fs.renameSync(staged, target);
      } catch (error) {
        if (exists) fs.renameSync(backup, target);
        throw error;
      }
      if (exists) fs.rmSync(backup, { recursive: true });
    }
    console.log(`${unchanged ? 'Already installed' : 'Installed'}: ${target}`);
    if (verified) console.log('OpenSpec schema validation passed.');
    else console.warn('Unverified: OpenSpec CLI not found on PATH; schema validation skipped.');
  } finally {
    // If rollback itself fails, leave the original tree available for recovery.
    if (!fs.existsSync(backup)) fs.rmSync(stage, { recursive: true, force: true });
  }
}
