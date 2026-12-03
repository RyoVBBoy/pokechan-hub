/* M-D 監査（2026/12/03）：生成されるビルド全部の意味の検証。PR #39 のレビュー対応で次のように変えた（前のテストの意図は残す）。
   ・数え方は tools/build-audit.mjs の enumerate と同じ（全ロスター × シングル/ダブル。chooseSet は形式を渡す）。件数は2072件（docs/md-build-audit.md の突き合わせ）。
   ・判定は bcReport（88-buildcheck.js）の軸ごと：legal/semantic の s=2（エラー）が許可一覧を除いて0。
     前のテストがエラーとして0を求めていた「性格が使う技の能力を下げる」「使わない能力への能力ポイント」等は、いまは strategy の軸だが、
     生成元が直すべきものなので、これも0を求める（前の意図のまま）。
   ・優先して見る姿：ザングース（どくぼうそう＋どくどくだま＋からげんき）・シャリタツ（シングルはコマンダーにしない、ダブルはコマンダーのまま）・
     レジドラゴ（性格と能力ポイントが使う技と合う）・レジギガス（素早さの振り方は比べる相手との速さの比較に従う。前は「素早さに振らない」だったが、
     スロースタートでも6ターン目からはもとの速さなので、無駄とは決めない＝レビューの指摘 4） */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { enumerate, classify } from '../tools/build-audit.mjs';
const NEW = [326, 330, 335, 336, 352, 377, 378, 379, 380, 381, 474, 485, 486, 615, 638, 639, 640, 894, 895, 945, 973, 977, 978, 10258, 10259, 10116];
/* 直せない・直さないもの（理由つき）。メタモンは「へんしん」だけの型で、計算用の型は攻撃技しか持てないので技が空。
   2026/12/03：名前だけで全部の問題を許すのをやめ、問題のコードごとに許す（メタモンに別の問題〔ゲームにない持ち物等〕が出たら落ちる）。
   技が空なので「攻撃を上げる性格・攻撃への能力ポイントが使われない」も出る（へんしん後は相手の能力になるので、元の能力は使わない） */
const ALLOW = [
  { src: /^chooseSet$/, name: /^メタモン$/, codes: new Set(['NO_MOVES', 'NATURE_BOOSTS_UNUSED_STAT', 'AP_ON_UNUSED_STAT']), why: 'へんしんだけの型（計算用の型は攻撃技しか持てない）' },
];
const STRAT_ZERO = /^(NATURE_DROPS_USED_STAT|NATURE_BOOSTS_UNUSED_STAT|AP_ON_UNUSED_STAT|SPEED_NATURE_AP_CONFLICT|BODYPRESS_NO_DEF|TR_SETTER_SPEED|HP_HIGH_MOVE_SELF_DAMAGE)$/;
const exempt = (r, x) => ALLOW.some(a => a.src.test(r.src) && a.name.test(r.name || '') && a.codes.has(x.c));
const hardOf = r => r.rep.all.filter(x => x.s === 2 && !exempt(r, x));
/* 許可一覧がコードごとに効くこと（名前が合っても、ほかのコードは許さない・コードが合っても、ほかのポケモンは許さない） */
{ const ditto = { src: 'chooseSet', name: 'メタモン' }, other = { src: 'chooseSet', name: 'ピカチュウ' };
  assert.equal(exempt(ditto, { c: 'NO_MOVES' }), true); assert.equal(exempt(ditto, { c: 'ITEM_ILLEGAL' }), false);
  assert.equal(exempt(ditto, { c: 'MOVE_NOT_LEARNED' }), false); assert.equal(exempt(other, { c: 'NO_MOVES' }), false);
  assert.equal(exempt({ src: 'mvpSet', name: 'メタモン' }, { c: 'NO_MOVES' }), false) }
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const rows = await classify(browser, 'dist', await enumerate(browser, 'dist'));
  const builds = rows.filter(r => r.b);
  assert.equal(builds.length, 2072, '検証した件数（docs/md-build-audit.md の突き合わせと同じ）: ' + builds.length);
  assert.ok(builds.every(r => r.rep && !r.rep.crash), 'crash: ' + builds.filter(r => !r.rep || r.rep.crash).map(r => r.key).slice(0, 5));
  /* 1) legal/semantic のエラーが無い（許可一覧を除く） */
  const bad = builds.filter(r => hardOf(r).length);
  if (bad.length) console.error(bad.slice(0, 30).map(r => `${r.key} ${r.name} ${JSON.stringify(r.b.moves)} → ${r.rep.all.filter(x => x.s === 2).map(x => x.c + ':' + x.m).join(' | ')}`).join('\n'));
  assert.equal(bad.length, 0, `意味の合わないビルドが ${bad.length} 件`);
  /* 2) 生成元が直すべき strategy の問題も残さない（前のテストの意図） */
  const strat = builds.filter(r => r.rep.strategy.some(x => STRAT_ZERO.test(x.c) && !exempt(r, x)));
  /* 許可した例外が実際に使われている（使われなくなったら一覧から消す） */
  for (const a of ALLOW) for (const c of a.codes) assert.ok(builds.some(r => a.src.test(r.src) && a.name.test(r.name || '') && r.rep.all.some(x => x.c === c)), '使われていない例外: ' + c);
  if (strat.length) console.error(strat.slice(0, 30).map(r => `${r.key} ${r.name} ${JSON.stringify(r.b)} → ${r.rep.strategy.map(x => x.c).join(',')}`).join('\n'));
  assert.equal(strat.length, 0, `性格・能力ポイント・持ち物の食い違いが残るビルドが ${strat.length} 件`);
  /* 3) 計算に入っていない特性・持ち物は unverified のまま（「確かめた」にしない） */
  for (const r of builds) for (const x of r.rep.all) if (/^ENGINE_UNMODELED|^SLOW_START_UNMODELED/.test(x.c)) assert.equal(x.ax, 'unverified', r.key);
  /* 4) 新しい26の姿が全部、型を持つ */
  for (const n of NEW) assert.ok(builds.some(r => r.src === 'chooseSet' && r.form === n && r.b.moves.length), '型が組めない姿: ' + n);
  const C = (n, fmt) => builds.find(r => r.key === `chooseSet|${fmt}|${n}`).b;
  /* ザングース：どくぼうそう＋どくどくだま＋からげんき */
  const z = C(335, 'single'); assert.equal(z.ab, 'toxic-boost'); assert.equal(z.item, 'toxicorb'); assert.ok(z.moves.includes('facade'));
  /* シャリタツ：シングルはコマンダーにしない／ダブルはコマンダー（ヘイラッシャが味方にいれば働く）のまま */
  assert.notEqual(C(978, 'single').ab, 'commander'); assert.equal(C(978, 'double').ab, 'commander');
  /* レジドラゴ：性格で上げる能力に能力ポイントを振っている（特攻を上げる性格なのに攻撃32・特攻0、は残さない） */
  for (const fmt of ['single', 'double']) { const r = C(895, fmt); if (r.up === 1 || r.up === 3) assert.ok(r.sp[r.up] >= 32, 'レジドラゴ ' + JSON.stringify(r)) }
  /* レジギガス：素早さの能力ポイントは、比べる相手との速さの比較（bcSlowStart）の結果どおり */
  const g = await (async () => { const page = await browser.newPage({ locale: 'ja-JP' }); await page.route(/^https?:/, r => r.abort());
    await page.goto('file://' + process.cwd() + '/dist/index.html#/p/486'); await page.waitForFunction(() => typeof chooseSet === 'function');
    const v = await page.evaluate(() => { const s = chooseSet(byNo[486], true, 'single'); return { sp: s.sp || null, ev: (s.bcEvid || []).find(e => e.k === 'slow-start') || null } }); await page.close(); return v })();
  assert.ok(g.ev, 'レジギガスの素早さの比べ方が残っていない');
  const finalSp = g.sp || g.ev.rows.find(x => x.label === g.ev.pick).sp;
  assert.equal(finalSp[5] > 2, g.ev.pick === '素早さに振る', 'レジギガス ' + JSON.stringify(g));
  const sum = {}; builds.forEach(r => r.rep.all.filter(x => x.s > 0).forEach(x => { const k = x.ax; sum[k] = (sum[k] || 0) + 1 }));
  console.log(`build-semantics: ${builds.length} builds checked, 0 legal/semantic errors, 0 nature/AP/item strategy conflicts (allowed exceptions: ${ALLOW.length}); remaining flags by axis ${JSON.stringify(sum)}`);
} finally { await browser.close() }
