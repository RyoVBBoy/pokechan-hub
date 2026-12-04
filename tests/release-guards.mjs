import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = filename => readFileSync(new URL('../src/js/' + filename, import.meta.url), 'utf8');
const calc = source('21-calc.js');
const probability = calc.match(/^const pctTxt=.*$/m)?.[0];
assert.ok(probability, 'The calculator probability formatter is available');
const pctTxt = vm.runInNewContext(probability + '\npctTxt');
assert.equal(pctTxt(0), '0%');
assert.equal(pctTxt(0.0005), '0.1%未満');
assert.equal(pctTxt(0.5), '50%');
assert.equal(pctTxt(1), '100%');

const mvp = source('76-mvp.js');
const compareFunction = mvp.slice(mvp.indexOf('function mvpCompare('), mvp.indexOf('/* 入れかえ案。'));
const compare = vm.runInNewContext(compareFunction + '\nmvpCompare', {WX_GAIN: {sun: ['chlorophyll'], rain: ['swift-swim']}});
const weather = w => ({k: 'weather', w, sc: true});
const scenario = (no, roles, abilities, weak = []) => ({
  mem: [{no}, {no: 3}, {no: 6}],
  roles,
  abs: abilities,
  scen: [{key: 'none', u: -1, weak, rows: []}]
});
const sun = scenario(324, [[weather('sun')], [], []], ['drought', 'chlorophyll', 'blaze'], [{key: 'fixed', crit: true}]);
const rain = scenario(279, [[weather('rain')], [], []], ['drizzle', 'chlorophyll', 'blaze']);
const lostSun = compare(sun, rain, 324, 279);
assert.equal(lostSun.roles.lost[0].w, 'sun');
assert.equal(lostSun.roles.added[0].w, 'rain');
assert.equal(lostSun.roleLoss, true);
assert.equal(lostSun.verdict, 'tradeoff');
const preserved = compare(sun, {...rain, roles: [rain.roles[0], [], [weather('sun')]]}, 324, 279);
assert.equal(preserved.roles.lost.length, 0);
assert.equal(preserved.verdict, 'better');
const unused = compare(sun, {...rain, abs: ['drizzle', 'overgrow', 'blaze']}, 324, 279);
assert.equal(unused.roleLoss, false);
console.log('Calculator probability and weather role releases: 11 checks passed');

const imports = source('18-import.js');
const conversion = imports.slice(imports.indexOf('function savedToCalc('), imports.indexOf('const mySetFor'));
const estimatedMoves = [{id: 89}];
let generated = 0;
const savedToCalc = vm.runInNewContext(conversion + '\nsavedToCalc', {
  byNo: {445: {no: 445}},
  chooseSet() {
    generated++;
    return {ab: 'sand-veil', moves: estimatedMoves};
  },
  PROT_IDS: new Set([182, 197]),
  protMv: sid => ({id: 0, sid, prot: true}),
  MV: {89: true},
  MVU: {},
  mvObj: id => ({id}),
  mName: id => id === 68 ? 'カウンター' : '',
  ITEMN: {focussash: 'きあいのタスキ'}
});
const registered = {
  mv: [{id: 197}, {id: 89}, {id: 68}],
  ab: {k: 'rough-skin'},
  it: {k: 'focussash'},
  sp: [2, 32, 0, 0, 0, 32],
  up: 5,
  dn: 3
};
const converted = savedToCalc(445, registered);
assert.equal(generated, 0, 'Fully specified moves and ability need no generated set');
assert.equal(converted.ab, 'rough-skin');
assert.equal(converted.item, 'focussash');
assert.equal(converted.moves.map(m => m.sid || m.id).join(','), '197,89');
assert.equal(converted.uncalc.join(','), 'カウンター');
assert.equal(converted.estMv, false);
assert.deepEqual([converted.sp, converted.up, converted.dn], [registered.sp, registered.up, registered.dn]);
const partial = savedToCalc(445, {mv: [{id: 68}]});
assert.equal(generated, 1, 'Legacy save with no ability still uses its fallback');
assert.equal(partial.ab, 'sand-veil');
assert.equal(partial.moves.length, 0);
assert.equal(partial.estMv, false);
const empty = savedToCalc(445, {mv: [{id: 0}]});
assert.equal(generated, 2, 'Missing moves and ability share one fallback set');
assert.equal(empty.moves, estimatedMoves);
assert.equal(empty.estMv, true);
console.log('Saved build conversion: 14 checks passed');
