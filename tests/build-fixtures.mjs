/* PR #39 のレビュー対応（2026/12/03）：ビルドの検証器と直し方を、生成元の出力とは別に、手で書いた型で確かめる。
   ・tests/fixtures/build-semantics-cases.json の check：bcCheck の問題コード・軸（legal/semantic/strategy/unverified）・エラーの数
   ・fix：bcFix の結果（持ち物は外すだけでなく決まりに合う持ち物へ・計算で比べた証拠・スロースタートの比べ方・返す型の確かめ直し）
   ・形式：chooseSet の形式（シングル/ダブル）が型に残る */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';
const CASES = JSON.parse(fs.readFileSync(new URL('./fixtures/build-semantics-cases.json', import.meta.url), 'utf8'));
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const page = await browser.newPage({ locale: 'ja-JP' });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + process.cwd() + '/dist/index.html#/p/335');
  await page.waitForFunction(() => typeof bcReport === 'function' && typeof bcFix === 'function');
  const R = await page.evaluate((C) => {
    const ID = {}; Object.keys(MD).forEach(i => ID[MD[i][3]] = +i);
    const mk = c => { const moves = c.moves.map(k => k === 'protect' ? 0 : ID[k]); return { form: c.no, no: c.no, ab: c.ab, item: c.item, moves, sp: c.sp || null, up: c.up, dn: c.dn, fmt: c.fmt || 'single', bad: c.moves.filter(k => k !== 'protect' && !ID[k]) } };
    const check = C.check.map(c => { const b = mk(c), r = bcReport(b); return { id: c.id, bad: b.bad, codes: r.all.map(x => [x.c, x.ax, x.s]), hard: r.hard, notLearned: r.all.filter(x => x.c === 'MOVE_NOT_LEARNED').map(x => x.m) } });
    const fix = C.fix.map(c => { const b = mk(c), before = bcReport(b), r = bcFix(b), again = bcReport(r.b);
      return { id: c.id, expect: c.expect, bad: b.bad, before: before.all.map(x => x.c), after: again.all.map(x => [x.c, x.ax, x.s]), hard: again.hard, strategy: again.strategy.map(x => x.c),
        reportMatches: JSON.stringify(r.report.all) === JSON.stringify(again.all), b: r.b, b0: b, fixes: r.fixes, evid: r.evid, trace: r.trace,
        itemLegal: !r.b.item || CH_ITEMS.has(r.b.item) && itemFor(c.no, r.b.item) } });
    /* 形式が型に残る */
    const fmt = ['single', 'double'].map(f => { const s = chooseSet(byNo[978], true, f); return { f, ab: s.ab, fmt: s.fmt, after: s.bcAfter ? s.bcAfter.hard : null } });
    /* 返す型の確かめ直し：chooseSet の型の bcAfter は、返した型をそのまま確かめた結果と同じ */
    const reval = [...P, ...MEGAP].slice(0, 80).map(p => { let s; try { s = chooseSet(p, true, 'single') } catch (e) { return null } if (!s || !s.bcAfter || !s.moves.length) return null;
      const m = mkMon(p, 'me', s), ph = m.p.s[1] >= m.p.s[3], ai = ph ? 1 : 3, d = [2, 0, 0, 0, 0, 0]; d[ai] = 32; d[5] = 32;
      const r = bcReport({ form: p.no, no: p.no, ab: s.ab, item: s.item || null, moves: s.moves.map(x => x.id), sp: s.sp || d, up: s.sp ? s.up : ai, dn: s.sp ? s.dn : (ph ? 3 : 1), fmt: 'single' });
      return { n: p.n, same: JSON.stringify(r.all.map(x => x.c)) === JSON.stringify(s.bcAfter.all.map(x => x.c)) } }).filter(Boolean);
    return { check, fix, fmt, reval };
  }, CASES);
  assert.equal(errs.length, 0, 'page errors: ' + errs.join(' | '));
  for (const c of CASES.check) {
    const r = R.check.find(x => x.id === c.id);
    assert.deepEqual(r.bad, [], `${c.id}: unknown move ids ${r.bad}`);
    assert.deepEqual(r.notLearned, [], `${c.id}: fixture uses moves the species does not learn: ${r.notLearned}`);
    const codes = r.codes.map(x => x[0]);
    for (const h of c.has || []) assert.ok(codes.includes(h), `${c.id}: expected ${h}, got ${codes}`);
    for (const n of c.not || []) assert.ok(!codes.includes(n), `${c.id}: did not expect ${n}, got ${codes}`);
    for (const [k, ax] of Object.entries(c.ax || {})) assert.equal(r.codes.find(x => x[0] === k)[1], ax, `${c.id}: axis of ${k}`);
    if (c.hard !== undefined) assert.equal(r.hard, c.hard, `${c.id}: hard errors ${JSON.stringify(r.codes)}`);
    /* strategy・unverified はエラー（s=2）にしない */
    assert.ok(r.codes.every(([, ax, s]) => (ax === 'strategy' ? s === 1 : ax === 'unverified' ? s === 0 : true)), `${c.id}: severity by axis ${JSON.stringify(r.codes)}`);
  }
  for (const f of R.fix) {
    assert.deepEqual(f.bad, [], `${f.id}: unknown move ids`);
    assert.ok(f.reportMatches, `${f.id}: bcFix report is not the revalidated final build`);
    assert.equal(f.hard, 0, `${f.id}: hard errors after fix ${JSON.stringify(f.after)}`);
    assert.ok(f.itemLegal, `${f.id}: item after fix is not legal: ${f.b.item}`);
    if (f.expect === 'item-replaced') {
      assert.ok(f.b.item && f.b.item !== f.b0.item, `${f.id}: item should be replaced by a legal alternative, got ${f.b.item}`);
      const ev = f.evid.find(e => e.k === 'item');
      assert.ok(ev && ev.c.length >= 2, `${f.id}: alternatives were not compared`);
      const scored = ev.c.filter(c => c.score != null);
      assert.ok(scored.length >= 1, `${f.id}: no alternative was evaluated`);
      const pick = ev.c.find(c => c.pick);
      assert.equal(pick.item, f.b.item);
      if (pick.score != null) assert.ok(scored.every(c => c.score <= pick.score + 1e-9), `${f.id}: picked item is not the best scored`);
      assert.ok(!f.strategy.includes('HP_HIGH_MOVE_SELF_DAMAGE'));
    }
    if (f.expect === 'ability-condition-met') assert.ok(!f.after.some(x => x[0] === 'COND_ABILITY_UNMET'), `${f.id}: ${JSON.stringify(f.after)} ${f.fixes}`);
    if (f.expect === 'evaluated-nature') {
      const ev = f.evid.find(e => e.k === 'nature');
      assert.ok(ev && ev.c.length >= 3, `${f.id}: coherent alternatives were not evaluated`);
      assert.ok(ev.c.some(c => /両方/.test(c.label)) && ev.c.some(c => /入れかえる/.test(c.label)), `${f.id}: mixed and move-swap alternatives must be compared`);
      const pick = ev.c.find(c => c.pick), sc = ev.c.filter(c => c.score != null);
      assert.ok(sc.every(c => c.score <= pick.score + 1e-9), `${f.id}: picked candidate is not the best scored`);
      /* 選んだ型は、特殊を上げる性格なら特攻に、物理を上げる性格なら攻撃に振っている（レジドラゴの「特攻を上げる性格なのに攻撃32・特攻0」が残らない） */
      const st = f.b.up === 3 ? 3 : f.b.up === 1 ? 1 : null; if (st) assert.ok(f.b.sp[st] >= 32, `${f.id}: nature raises stat ${st} but AP is ${f.b.sp}`);
      assert.deepEqual(f.strategy.filter(c => /NATURE|AP_ON/.test(c)), []);
    }
    if (f.expect === 'slow-start-benchmarked') {
      const ev = f.evid.find(e => e.k === 'slow-start');
      assert.ok(ev && ev.rows.length === 2 && ev.n >= 10, `${f.id}: speed benchmarks were not compared`);
      const [spe, hp] = ev.rows; const want = spe.outFull - hp.outFull >= 2 ? '素早さに振る' : 'HPに回す';
      assert.equal(ev.pick, want, `${f.id}: decision does not follow the benchmark rule`);
      assert.equal(f.b.sp[5] > 2, want === '素早さに振る', `${f.id}: final AP does not match the decision ${f.b.sp}`);
      assert.ok(f.after.some(x => x[0] === 'SLOW_START_UNMODELED' && x[1] === 'unverified'), `${f.id}: Slow Start must stay marked as unmodeled`);
    }
  }
  /* 形式 */
  const [s, d] = R.fmt;
  assert.equal(s.fmt, 'single'); assert.equal(d.fmt, 'double');
  assert.notEqual(s.ab, 'commander', 'singles Tatsugiri must not get Commander');
  assert.equal(d.ab, 'commander', 'doubles Tatsugiri keeps Commander (works with a Dondozo partner)');
  assert.equal(s.after, 0); assert.equal(d.after, 0);
  assert.ok(R.reval.length >= 50 && R.reval.every(x => x.same), 'bcAfter must be the check of the returned build: ' + R.reval.filter(x => !x.same).map(x => x.n));
  console.log(`build-fixtures: ${CASES.check.length} check cases, ${CASES.fix.length} fix cases, format and revalidation OK`);
} finally { await browser.close() }
