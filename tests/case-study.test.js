import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

// Minimal first-match DELETE router, not a benchmark of any framework or workflow.
test('a numeric ID constraint keeps DELETE /todos/batch out of the item handler', () => {
  function route(path, itemPattern) {
    const match = itemPattern.exec(path);
    if (match) return `delete item ${match[1]}`;
    if (path === '/todos/batch') return 'delete batch';
    return 'not found';
  }

  assert.equal(route('/todos/batch', /^\/todos\/([^/]+)$/), 'delete item batch');
  const numeric = /^\/todos\/(\d+)$/;
  assert.equal(route('/todos/batch', numeric), 'delete batch');
  assert.equal(route('/todos/42', numeric), 'delete item 42');
  assert.equal(route('/todos/42x', numeric), 'not found');
});

test('SQLite WAL permits reads during a write, but a second writer still needs a retry', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'egm-sqlite-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'todos.db');
  const writer = new DatabaseSync(path);
  const other = new DatabaseSync(path);
  try {
    const busy = { code: 'ERR_SQLITE_ERROR', errcode: 5 }; // SQLITE_BUSY
    writer.exec('PRAGMA journal_mode=DELETE; CREATE TABLE todos (id INTEGER PRIMARY KEY)');
    other.exec('PRAGMA busy_timeout=0');
    const count = () => other.prepare('SELECT count(*) AS n FROM todos').get().n;
    const insert = () => other.exec('INSERT INTO todos VALUES (2)');
    const start = () => writer.exec('BEGIN EXCLUSIVE; INSERT INTO todos VALUES (1)');

    start();
    assert.throws(count, busy);
    assert.throws(insert, busy);
    writer.exec('ROLLBACK');

    writer.exec('PRAGMA journal_mode=WAL');
    other.exec('PRAGMA busy_timeout=5');
    start();
    assert.equal(count(), 0); // Last committed snapshot, not the pending row.
    assert.throws(insert, busy);
    // Release explicitly before retrying. No race against a timer or another thread.
    writer.exec('COMMIT');
    insert();
    assert.equal(count(), 2);
  } finally {
    other.close();
    writer.close();
  }
});
