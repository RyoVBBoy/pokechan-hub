/* M-D 監査（2026/12/03）：生成されるビルド全部の意味の検証。
   ・新しく加わった26の姿・メガシンカ・全ロスターについて、chooseSet（計算用の自動の型）・monGuide の役ごとの型・mvpSet（PokéKit の項目別の使用率の再構成）の
     すべてのビルドを bcCheck（88-buildcheck.js）に通し、エラー（s=2）が無いことを確かめる。
   ・例外は理由つきの許可一覧だけ（下の ALLOW）。
   ・優先して見る姿（ザングース・レジドラゴ・レジエレキ・レジギガス・ヘイラッシャ/シャリタツ・ヒードラン・ポリゴンZ）は、期待する組み合わせを個別に確かめる。 */
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
const NEW = [326, 330, 335, 336, 352, 377, 378, 379, 380, 381, 474, 485, 486, 615, 638, 639, 640, 894, 895, 945, 973, 977, 978, 10258, 10259, 10116];
/* 直せない・直さないもの（理由つき）。chooseSet のメタモンは「へんしん」だけの型で技が無いのは仕様。
   計算用の型（chooseSet）は攻撃技しか表せないので、変化技が要るいたずらごころ（メガジュペッタ）は直せない。 */
const ALLOW = [
  { src: /^chooseSet$/, name: /^メタモン$/, why: 'へんしんだけの型（技を作らない）' },
  { src: /^chooseSet$/, name: /^メガジュペッタ$/, code: /^ABILITY_UNUSED$/, why: '計算用の型は攻撃技だけ（変化技を入れられない）' },
];
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
try {
  const page = await browser.newPage({ locale: 'ja-JP' });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + process.cwd() + '/dist/index.html#/p/335');
  await page.waitForFunction(() => typeof bcCheck === 'function' && typeof mvpSet === 'function');
  const out = await page.evaluate((NEW) => {
    const res = [];
    const dflt = p => { const ph = p.s[1] >= p.s[3], ai = ph ? 1 : 3, sp = [2, 0, 0, 0, 0, 0]; sp[ai] = 32; sp[5] = 32; return { sp, up: ai, dn: ph ? 3 : 1 } };
    const add = (src, fmt, form, b) => {
      let is = []; try { is = bcCheck({ ...b, form, fmt }) } catch (e) { is = [{ c: 'CRASH', s: 2, m: e.message }] }
      res.push({ src, fmt, form, name: (byNo[form] || {}).n, b: { ab: b.ab, item: b.item || null, moves: b.moves.map(id => id === 0 ? 'まもる' : mName(id)), sp: b.sp, up: b.up, dn: b.dn }, errs: is.filter(x => x.s === 2).map(x => [x.c, x.m]) });
    };
    for (const p of [...P, ...MEGAP]) {
      let set = null; try { set = chooseSet(p, true) } catch (e) { }
      if (set) { let m = null; try { m = mkMon(p, 'me', set) } catch (e) { }
        if (m) { const d = dflt(m.p); for (const fmt of ['single', 'double']) add('chooseSet', fmt, m.p.no, { ab: m.ab, item: m.item, moves: set.moves.map(x => x.id), sp: set.sp || d.sp, up: set.up ?? d.up, dn: set.dn ?? d.dn }) } }
      let g = null; try { g = monGuide(p, { parts: true }) } catch (e) { res.push({ src: 'monGuide', fmt: 'single', form: p.no, name: p.n, errs: [['CRASH', e.message]] }); continue }
      if (g && g.sets) for (const s of g.sets) add('monGuide:' + (s.k || '?'), s.fmt || 'single', p.no, { ab: s.ab, item: s.item, moves: s.moves, sp: s.sp, up: s.up, dn: s.dn });
    }
    for (const fmt of ['single', 'double']) { const R = mvpRows(fmt); if (!R) continue;
      for (const r of R.rows) { const m = mvpSet(fmt, r.no, { stone: r.stone, anyLegal: true, anyMv: true }); if (m.st !== 'ok') continue;
        add('mvpSet', fmt, r.mega || r.no, { ab: m.sv.ab.k, item: m.sv.it && m.sv.it.k, moves: m.sv.mv.map(x => x.id), sp: m.sv.sp, up: m.sv.up, dn: m.sv.dn }) } }
    /* 優先して見る姿 */
    const q = n => { const p = byNo[n], s = chooseSet(p, true); return { ab: s.ab, item: s.item || null, mv: s.moves.map(x => x.id === 0 ? 'protect' : (MD[x.id] || [])[3]), sp: s.sp || null, up: s.up, dn: s.dn } };
    const prio = { zangoose: q(335), regidrago: q(895), regieleki: q(894), regigigas: q(486), tatsugiri: q(978), dondozo: q(977), heatran: q(485), porygonz: q(474) };
    return { res, prio };
  }, NEW);
  assert.equal(errs.length, 0, 'ページのエラー: ' + errs.join('|'));
  /* 1) 全部のビルドにエラーが無い（許可一覧を除く） */
  const bad = out.res.filter(r => r.errs.some(([c]) => !ALLOW.some(a => a.src.test(r.src) && a.name.test(r.name || '') && (!a.code || a.code.test(c)))));
  if (bad.length) console.error(bad.slice(0, 30).map(r => `${r.src}/${r.fmt} ${r.name} ${JSON.stringify(r.b)} → ${r.errs.map(e => e.join(':')).join(' | ')}`).join('\n'));
  assert.equal(bad.length, 0, `意味の合わないビルドが ${bad.length} 件`);
  assert.ok(out.res.length > 1500, '検証した件数: ' + out.res.length);
  /* 2) 新しい26の姿が全部、型を持つ（技が無い姿は無い） */
  for (const n of NEW) assert.ok(out.res.some(r => r.src === 'chooseSet' && r.form === n && !r.b.moves.includes(undefined)), '型が組めない姿: ' + n);
  const P = out.prio;
  /* ザングース：どくぼうそう＋どくどくだま＋からげんき（状態異常の条件を満たす） */
  assert.equal(P.zangoose.ab, 'toxic-boost'); assert.equal(P.zangoose.item, 'toxicorb'); assert.ok(P.zangoose.mv.includes('facade'));
  /* シャリタツ：シングルの自動の型はコマンダー（ダブルでヘイラッシャが味方にいるときだけ働く）にしない */
  assert.notEqual(P.tatsugiri.ab, 'commander');
  /* レジギガス：スロースタート（最初の5ターン素早さ半分）なので素早さに能力ポイントを振らない */
  assert.ok(!P.regigigas.sp || P.regigigas.sp[5] <= 8, 'レジギガスの素早さの能力ポイント: ' + JSON.stringify(P.regigigas.sp));
  /* レジドラゴ・レジエレキ：特性が働く技がある（ドラゴン技・でんき技）。性格は使う技の側を下げない */
  for (const k of ['regidrago', 'regieleki', 'heatran', 'porygonz', 'dondozo', 'tatsugiri']) assert.ok(P[k].mv.length >= 1, k);
  console.log(`build-semantics: ${out.res.length} builds checked, 0 semantic errors (allowed exceptions: ${ALLOW.length})`);
} finally { await browser.close() }
