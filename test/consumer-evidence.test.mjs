import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const evidence = fs.readFileSync(path.join(root, 'docs/CONSUMER_EVIDENCE.md'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');

test('consumer evidence lists exactly the nine products with merged shared-storage integration', () => {
  const rows = evidence.split(/\r?\n/).filter((line) => /^\| Brightdesk /.test(line));
  const consumers = rows.map((line) => line.split('|')[1].trim().replace(/^Brightdesk /, ''));
  assert.deepEqual(consumers, ['Pages', 'Sheets', 'Decks', 'Notes', 'Database', 'Forms', 'Planner', 'To Do', 'Workspace']);
  assert.match(readme, /used by nine Brightdesk products/);
  assert.match(evidence, /nine product repositories/i);
});

test('all nine consumers record the same pinned local vendor provenance', () => {
  const rows = evidence.split(/\r?\n/).filter((line) => /^\| Brightdesk /.test(line));
  for (const row of rows) {
    assert.ok(row.includes('src/vendor/brightdesk-common-libs/UPSTREAM.json'), row);
  }
  assert.ok(evidence.includes('5adecbc4d1e4236a1587bd295addeb706f1aab86'));
  assert.ok(evidence.includes('c32eed522d283bcf24aeda25729c79f655b37497'));
  assert.match(readme, /remaining product \(Lists\) is not yet claimed/);
});
