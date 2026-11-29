import fs from 'node:fs';
import assert from 'node:assert/strict';
// Compare shared records only: legacy-only and current-only IDs intentionally differ.
function parseMoves(source, name) {
  const prefix = 'const ' + name + '=';
  const rows = source.split('\n').filter(line => line.startsWith(prefix));
  if (rows.length !== 1) throw new Error('Missing or duplicate move table: ' + name);
  const table = JSON.parse(rows[0].slice(prefix.length).replace(/;\s*$/, ''));
  if (!table || typeof table !== 'object' || Array.isArray(table)) throw new Error('Invalid move table: ' + name);
  return table;
}
function auditMoves(legacy, current) {
  const shared = Object.keys(current).filter(id => Object.hasOwn(legacy, id));
  if (!shared.length) throw new Error('No shared move records');
  const differences = shared.filter(id => JSON.stringify(legacy[id]) !== JSON.stringify(current[id]));
  if (differences.length) throw new Error('Shared move metadata differs: ' + differences.join(', '));
  return shared.length;
}

const legacy = parseMoves(fs.readFileSync(new URL('../src/js/02-data.js', import.meta.url), 'utf8'), 'MVX');
const current = parseMoves(fs.readFileSync(new URL('../src/js/14-rules-engine.js', import.meta.url), 'utf8'), 'MV');
assert.throws(() => auditMoves({'902':[80,0]},{'902':[80,1]}), /902/);
assert.throws(() => auditMoves({'912':[0]},{'912':[null]}), /912/);
assert.throws(() => auditMoves({}, {'912':[null]}), /No shared/);
console.log('move-data-consistency: OK (' + auditMoves(legacy,current) + ' shared moves, 3 negative checks)');
