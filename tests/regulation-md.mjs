import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const roster = [326, 330, 335, 336, 352, 377, 378, 379, 380, 381, 474, 485, 486, 615, 638, 639, 640, 894, 895, 945, 973, 977, 978, 10258, 10259, 10116];
const mega = [
  [380, 'latiasite', 10062, 'levitate'],
  [381, 'latiosite', 10063, 'levitate'],
  [485, 'heatranite', 10311, 'water-compaction'],
  [978, 'tatsugirinite', 10322, 'special-order'],
  [10258, 'tatsugirinite', 10323, 'special-order'],
  [10259, 'tatsugirinite', 10324, 'special-order'],
  [10116, 'greninjite', 10294, 'protean'],
];
const data = await readFile(new URL('../worker/src/species.txt', import.meta.url), 'utf8');
for (const id of roster) {
  const rows = data.split('\n').filter(row => row.startsWith(id + ','));
  assert.equal(rows.length, 1, 'unique Worker record for ' + id);
  assert.equal(rows[0].split(',')[10], '1', 'Worker roster eligibility for ' + id);
}
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route(/^https?:/, route => route.abort());
  const url = new URL('../dist/index.html', import.meta.url).href;
  await page.goto(url + '#/p/485');
  await page.getByText('ヒードラン', { exact: true }).first().waitFor();
  const checks = await page.evaluate(({ roster, mega }) => {
    const results = [];
    for (const id of roster) {
      const pokemon = byNo[id];
      results.push([id + ' in Pokédex and training', P.includes(pokemon) && !!ABD[id]?.length && lsOf(id).length > 0]);
      results.push([id + ' official M-D eligibility', mvpLegal(id).st === 'ok']);
      results.push([id + ' move metadata', lsOf(id).every(move => MD[move] && MVU[move])]);
      results.push([id + ' with estimated set', !!chooseSet(pokemon, true)?.moves.length]);
    }
    for (const [base, stone, form, ability] of mega) {
      const resolved = resolveForm(base, stone);
      results.push([base + ' Mega item mapping', resolved.ok && resolved.base.no === base && resolved.form.no === form && resolved.form.ab === ability && !!ITEMN[stone]]);
      results.push([base + ' eligibility with Mega Stone', mvpStoneSt(stone,base) === 'ok']);
      results.push([base + ' Mega in selection', megasOf(base).some(entry => entry.no === form)]);
    }
    results.push(['Battle Bond fixed on its own form', JSON.stringify(ABD[10116]) === '[["battle-bond",0]]' && !ABD[658].some(([key]) => key === 'battle-bond')]);
    results.push(['signature moves usable in training', [[380,296],[381,295],[485,463],[486,462],[894,819],[895,820],[945,867],[977,856]].every(([id, move]) => canLearn(id, move))]);
    results.push(['official moves learned after the patch', [[65,244],[500,303],[15,355],[635,355],[587,366],[197,472],[197,583]].every(([id, move]) => canLearn(id, move))]);
    results.push(['Rock Slide uses the updated data', mvObj(157).acc === 95 && MVE[157].f === 20]);
    results.push(['Dragon Energy damage varies by HP', (() => {
      const a = mkMon(byNo[895], 'me', { ab: 'dragons-maw', moves: [mvObj(820)] });
      const d = mkMon(byNo[485], 'op', { item: 'heatranite', moves: [mvObj(463)] });
      const full = bcalc(a, a.moves[0], d, { r: 100 }).dmg;
      a.hp = Math.floor(a.max / 2);
      const half = bcalc(a, a.moves[0], d, { r: 100 }).dmg;
      return full > half && half > 0 && d.p.no === 10311;
    })()]);
    const setup = (no, ability, item) => mkMon(byNo[no], 'me', { ab: ability, item, moves: [] });
    const heatran = setup(485, 'flash-fire', 'heatranite');
    const dondozo = setup(977, 'oblivious');
    const fireMove = mvObj(463);
    const plainFire = bcalc(heatran, fireMove, dondozo, { r: 100 }).dmg;
    heatran.flashFire = true;
    results.push(['activated Flash Fire carries over to Mega Heatran',
      heatran.ab === 'water-compaction' && bcalc(heatran, fireMove, dondozo, { r: 100 }).dmg > plainFire]);
    results.push(['Mega Heatran takes water damage and its Defense rises after the first hit', (() => {
      const move = mvObj(453);
      const result = bhits(dondozo, move, heatran, { r: 100, nHits: 2 });
      return result.hits.length === 2 && result.hits[0].dmg > result.hits[1].dmg &&
        result.state.stg.def === 4 &&
        bhits({ ...dondozo, ab: 'mold-breaker' }, move, heatran, { r: 100 }).state.stg.def === 2;
    })()]);
    const zangoose = setup(335, 'toxic-boost');
    const tackle = mvObj(33);
    const ordinary = bcalc(zangoose, tackle, dondozo, { r: 100 }).dmg;
    zangoose.status = 'psn';
    const boosted = bcalc(zangoose, tackle, dondozo, { r: 100 }).dmg;
    results.push(['Champions Toxic Boost doubles physical base power',
      boosted > ordinary && boosted === bcalc({ ...zangoose, status: null, ab: null }, { ...tackle, pow: tackle.pow * 2 }, dondozo, { r: 100 }).dmg]);
    const tatsugiri = setup(978, 'commander', 'tatsugirinite');
    enter(tatsugiri, () => {});
    results.push(['Special Order raises Special Attack on entry', tatsugiri.stg.spa === 1]);
    return results;
  }, { roster, mega });
  for (const [name, result] of checks) assert.ok(result, name);
  assert.deepEqual(errors, []);
  console.log(`Regulation M-D: ${checks.length + roster.length * 2} checks passed`);
} finally {
  await browser.close();
}
