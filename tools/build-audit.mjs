/* ビルド生成の監査（2026/12/03 M-D 監査・PR #39 のレビュー対応）。
   2つの組み立て済みサイト（dist）で、生成されるビルドを全部同じ方法で数え、1件ずつ突き合わせる。
     node tools/build-audit.mjs --pre <修正前の dist> --post <修正後の dist> [--out docs/md-build-audit/reconcile.json]
   ・数え方（enumerate）：全ロスター（P＋MEGAP）× シングル/ダブル
       chooseSet(p,true,fmt)（修正前は形式を受け取らないので同じ型を2回数える）
       monGuide(p,{parts:true}).sets（形式は型の fmt）
       mvpSet(fmt,行)（PokéKit の行ごと）
   ・判定はどちらも「修正後の」検証器 bcReport（88-buildcheck.js）で行う（同じ物差しで比べるため）。
   ・突き合わせ：鍵＝出どころ|形式|姿|役（monGuide は役＋同じ役の何番目か、mvpSet は行の番号とメガストーン）。
     removed＝修正前だけにある、added＝修正後だけにある、changed＝両方にあり中身が違う、same＝同じ。
     removed には修正後に消えた理由を、修正後のサイトで調べて付ける（monGuide の表示前の確かめで外れた等）。 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null };
const PRE = arg('--pre'), POST = arg('--post') || 'dist', OUT = arg('--out'), SPEED = process.argv.includes('--speed'), BENCH = SPEED ? 'speed' : process.argv.includes('--bench');
/* --speed（--bench を含む）：比べる相手だけを抜ける最小まで素早さを下げる案を bcSpeedAlt で比べる（2026/12/03 P2）。
   --bench：修正前と修正後の型を、修正後のサイトの同じ相手（bcBench）で bcBenchmark にかけて比べる（型は変えない）。
   ダブルの味方を助ける技（DBL_UTIL）が修正前にあって修正後に無い型も数える */
const DBL_UTIL = new Set(['helpinghand', 'followme', 'ragepowder', 'fakeout', 'tailwind', 'trickroom', 'wideguard', 'quickguard', 'allyswitch', 'icywind', 'electroweb', 'snarl', 'spore', 'coaching', 'decorate', 'pollenpuff', 'lifedew', 'beatup', 'reflect', 'lightscreen', 'auroraveil', 'thunderwave', 'willowisp', 'taunt', 'encore', 'haze', 'perishsong', 'instruct', 'afteryou', 'quash', 'feint', 'protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'silktrap', 'burningbulwark', 'obstruct']);
export async function enumerate(browser, dist) {
  const page = await browser.newPage({ locale: 'ja-JP' });
  const errs = []; page.on('pageerror', e => errs.push(e.message));
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + path.resolve(dist, 'index.html') + '#/p/335');
  await page.waitForFunction(() => typeof chooseSet === 'function' && typeof mvpSet === 'function' && typeof monGuide === 'function');
  const res = await page.evaluate(() => {
    const out = [], mvK = id => id === 0 ? 'protect' : ((MD[id] || [])[3] || String(id));
    const dflt = p => { const ph = p.s[1] >= p.s[3], ai = ph ? 1 : 3, sp = [2, 0, 0, 0, 0, 0]; sp[ai] = 32; sp[5] = 32; return { sp, up: ai, dn: ph ? 3 : 1 } };
    const push = (key, src, fmt, form, b, extra) => out.push({ key, src, fmt, form, name: (byNo[form] || {}).n, b: { ab: b.ab || null, item: b.item || null, moves: (b.moves || []).map(mvK), ids: b.moves || [], sp: b.sp || null, up: b.up ?? null, dn: b.dn ?? null }, ...(extra || {}) });
    const takesFmt = chooseSet.length >= 3;
    for (const p of [...P, ...MEGAP]) {
      for (const fmt of ['single', 'double']) {
        let set = null; try { set = takesFmt ? chooseSet(p, true, fmt) : chooseSet(p, true) } catch (e) { }
        if (!set) continue; let m = null; try { m = mkMon(p, 'me', set) } catch (e) { }
        if (!m) continue; const d = dflt(m.p);
        push(`chooseSet|${fmt}|${m.p.no}`, 'chooseSet', fmt, m.p.no, { ab: m.ab, item: m.item, moves: set.moves.map(x => x.id), sp: set.sp || d.sp, up: set.up ?? d.up, dn: set.dn ?? d.dn }, { fixes: set.bcFixes || null });
      }
      let g = null; try { g = monGuide(p, { parts: true }) } catch (e) { out.push({ key: `monGuide|crash|${p.no}`, src: 'monGuide', crash: e.message }); continue }
      const seen = {};
      if (g && g.sets) for (const s of g.sets) { const k = (s.fmt || 'single') + '|' + (s.k || '?'); seen[k] = (seen[k] || 0) + 1;
        push(`monGuide|${s.fmt || 'single'}|${p.no}|${s.k || '?'}#${seen[k]}`, 'monGuide:' + (s.k || '?'), s.fmt || 'single', p.no, s, { fixes: s.bcFixes || null }) }
    }
    for (const fmt of ['single', 'double']) { const R = mvpRows(fmt); if (!R) continue;
      for (const r of R.rows) { const m = mvpSet(fmt, r.no, { stone: r.stone, anyLegal: true, anyMv: true });
        const key = `mvpSet|${fmt}|${r.no}|${r.stone || '-'}`;
        if (m.st !== 'ok') { out.push({ key, src: 'mvpSet', fmt, form: r.mega || r.no, skipped: m.st }); continue }
        push(key, 'mvpSet', fmt, r.mega || r.no, { ab: m.sv.ab.k, item: m.sv.it && m.sv.it.k, moves: m.sv.mv.map(x => x.id), sp: m.sv.sp, up: m.sv.up, dn: m.sv.dn }, { notes: m.notes || [] }) } }
    return out;
  });
  await page.close();
  if (errs.length) throw new Error('page errors in ' + dist + ': ' + errs.join(' | '));
  return res;
}
/* 修正後のサイトで、型をすべて同じ検証器で判定する */
export async function classify(browser, dist, rows, bench) {
  const page = await browser.newPage({ locale: 'ja-JP' });
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + path.resolve(dist, 'index.html') + '#/p/335');
  await page.waitForFunction(() => typeof bcReport === 'function');
  const out = await page.evaluate(([rows, bench]) => rows.map(r => {
    if (!r.b) return r;
    const fmt = r.fmt === 'double' ? 'double' : 'single';
    let rep; try { rep = bcReport({ form: r.form, no: r.form, ...r.b, moves: r.b.ids, fmt }) } catch (e) { rep = { crash: e.message } }
    let bm = null; if (bench) try { bm = bcBenchmark({ form: r.form, no: r.form, ...r.b, moves: r.b.ids, fmt }) } catch (e) { bm = { crash: e.message } }
    /* 2026/12/03 P2：比べる相手だけを抜ける最小まで素早さを下げる案（4以上浮く型）を、全体の素早さの関係と受けるダメージで比べる（型は変えない） */
    let sa = null; if (bench === 'speed' && bm && bm.spSpare >= 4 && typeof bcSpeedAlt === 'function') try { sa = bcSpeedAlt({ form: r.form, no: r.form, ...r.b, moves: r.b.ids, fmt }) } catch (e) { sa = { crash: e.message } }
    return { ...r, rep, bm, sa };
  }), [rows, bench === 'speed' ? 'speed' : !!bench]);
  await page.close();
  return out;
}
/* monGuide で修正前にあって修正後に無い型の理由：修正後のサイトで raw（表示前の確かめなし）と比べる */
async function whyRemoved(browser, dist, keys) {
  const page = await browser.newPage({ locale: 'ja-JP' });
  await page.route(/^https?:/, r => r.abort());
  await page.goto('file://' + path.resolve(dist, 'index.html') + '#/p/335');
  await page.waitForFunction(() => typeof monGuide === 'function');
  const r = await page.evaluate(keys => keys.map(k => {
    const [src, fmt, no, kk] = k.split('|');
    if (src === 'chooseSet') { let s = null, e = null; try { s = chooseSet(byNo[+no], true, fmt) } catch (x) { e = x.message } return { key: k, why: s ? 'present-but-different-form' : 'chooseSet returned ' + (e || 'null') } }
    if (src === 'mvpSet') { const m = mvpSet(fmt, +no, { anyLegal: true, anyMv: true }); return { key: k, why: 'mvpSet st=' + m.st } }
    if (src === 'monGuide') { const p = byNo[+no]; let raw = null; try { raw = monGuide(p, { parts: true, raw: true }) } catch (e) { }
      const role = kk.split('#')[0]; const rs = raw && raw.sets ? raw.sets.filter(s => (s.fmt || 'single') === fmt && (s.k || '?') === role) : [];
      return { key: k, why: rs.length ? 'raw に役はあるが表示前の確かめ（monGuide の validMoves・持ち物の確かめ）で外れた' : 'raw にもその役が無い（役の選び方が変わった）', raw: rs.map(s => ({ ab: s.ab, item: s.item, moves: s.moves })) } }
    return { key: k, why: 'unknown' } }), keys);
  await page.close(); return r;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function speedAltSummary(rows) {
  const S = rows.filter(r => r.sa); if (!S.length) return null;
  const by = k => { const o = {}; S.forEach(r => { const v = k(r); o[v] = (o[v] || 0) + 1 }); return o };
  const src = r => r.src.split(':')[0];
  const q = a => { a = a.slice().sort((x, y) => x - y); return a.length ? { min: a[0], med: a[a.length >> 1], max: a[a.length - 1] } : null };
  const ok = S.filter(r => !r.sa.crash && !r.sa.none);
  return { n: S.length, verdict: by(r => r.sa.crash ? 'crash' : r.sa.none ? 'none' : r.sa.verdict), role: by(r => r.sa.role || 'target'), bySrc: by(src),
    verdictBySrc: by(r => src(r) + ':' + (r.sa.verdict || 'x')), lostSpecies: q(ok.map(r => r.sa.lostSpecies)), takeBetter: q(ok.map(r => r.sa.takeBetter)), giveWorse: ok.filter(r => r.sa.giveWorse).length,
    lostConfirmed: q(ok.map(r => r.sa.lostOk || 0)), lostUnverified: q(ok.map(r => r.sa.lostUn || 0)),
    examplesByVerdict: Object.fromEntries(['mixed', 'not-comparable', 'dominated', 'dominates', 'error'].map(v => [v, ok.filter(r => r.sa.verdict === v).slice(0, 8).map(r => ({ key: r.key, name: r.name, ab: r.b.ab, item: r.b.item, takeBetter: r.sa.takeBetter, giveWorse: r.sa.giveWorse, comparable: r.sa.comparable, skip: r.sa.skip }))])),
    crash: S.filter(r => r.sa.crash).slice(0, 5).map(r => r.key + ':' + r.sa.crash) };
}
function benchSummary(A, Z, changed, ms) {
  const K = ['ko1', 'ko2', 'sv1', 'sv2', 'fast'];
  const ok = r => r && r.bm && !r.bm.crash && !r.bm.noAtk && !r.bm.formErr && r.bm.n;
  const diff = changed.filter(k => ok(A.get(k)) && ok(Z.get(k))).map(k => { const a = A.get(k).bm, z = Z.get(k).bm, d = {}; K.forEach(x => d[x] = z[x] - a[x]); return { key: k, name: Z.get(k).name, d, before: a, after: z } });
  const tot = {}; K.forEach(x => { tot[x] = { up: diff.filter(r => r.d[x] > 0).length, down: diff.filter(r => r.d[x] < 0).length, sum: diff.reduce((s, r) => s + r.d[x], 0) } });
  const post = [...Z.values()].filter(ok);
  const spare = post.filter(r => r.bm.spSpare != null && r.bm.spSpare >= 4);
  const util = changed.filter(k => (A.get(k).fmt === 'double')).map(k => { const a = A.get(k).b.moves.filter(m => DBL_UTIL.has(m)), z = new Set(Z.get(k).b.moves); return { key: k, name: Z.get(k).name, lost: a.filter(m => !z.has(m)) } }).filter(r => r.lost.length);
  const src = post.length ? post[0].bm.src : null;
  return { opponents: { single: [...Z.values()].find(r => r.fmt === 'single' && ok(r))?.bm.src || null, double: [...Z.values()].find(r => r.fmt === 'double' && ok(r))?.bm.src || null },
    classifyMs: ms, comparedChanged: diff.length, changedNotComparable: changed.length - diff.length, totals: tot,
    worse: diff.filter(r => K.some(x => r.d[x] < 0)).map(r => ({ key: r.key, name: r.name, d: r.d })),
    speedSpare4: { basis: 'bench（比べる相手24匹・相手の能力ポイントは仮定）', count: spare.length, of: post.length,
      rosterFree: (() => { const h = {}; spare.forEach(r => { const f = r.bm.spFree ?? 'null'; h[f] = (h[f] || 0) + 1 }); return h })(),
      rosterFreeAll: (() => { const h = {}; post.filter(r => r.bm.spFree != null && r.bm.spFree > 0).forEach(r => { h[r.bm.spFree] = (h[r.bm.spFree] || 0) + 1 }); return h })(),
      alt: speedAltSummary(spare),
      examples: spare.slice(0, 40).map(r => ({ key: r.key, name: r.name, spAp: r.bm.spAp, spNeed: r.bm.spNeed, spFloor: r.bm.spFloor, fast: r.bm.fast, alt: r.sa && { verdict: r.sa.verdict, lostSpecies: r.sa.lostSpecies, lostEx: r.sa.lostEx, takeBetter: r.sa.takeBetter, cases: r.sa.cases, role: r.sa.role } })) },
    doublesUtilityLost: util, notComparable: [...Z.values()].filter(r => r.bm && !ok(r)).map(r => r.key + ':' + (r.bm.crash ? 'crash ' + r.bm.crash : r.bm.noAtk ? 'noAtk' : r.bm.formErr ? 'formErr' : 'n0')).slice(0, 200) };
}
if (PRE) {
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    const pre0 = await enumerate(browser, PRE), post0 = await enumerate(browser, POST);
    const t0 = Date.now(); const pre = await classify(browser, POST, pre0, BENCH), post = await classify(browser, POST, post0, BENCH); const classifyMs = Date.now() - t0;
    const B = rs => new Map(rs.filter(r => r.b).map(r => [r.key, r]));
    const A = B(pre), Z = B(post);
    const removed = [...A.keys()].filter(k => !Z.has(k)), added = [...Z.keys()].filter(k => !A.has(k));
    const changed = [...A.keys()].filter(k => Z.has(k) && !same(A.get(k).b, Z.get(k).b));
    const sameN = [...A.keys()].filter(k => Z.has(k) && same(A.get(k).b, Z.get(k).b)).length;
    const why = await whyRemoved(browser, POST, removed);
    const cnt = rs => { const o = {}; rs.filter(r => r.b).forEach(r => { const s = r.src.split(':')[0]; o[s] = (o[s] || 0) + 1 }); return o };
    const codes = rs => { const o = {}; rs.filter(r => r.rep && !r.rep.crash).forEach(r => r.rep.all.filter(x => x.s > 0).forEach(x => { const k = x.ax + ':' + x.c; o[k] = (o[k] || 0) + 1 })); return o };
    const iss = r => r.rep && !r.rep.crash ? r.rep.all.filter(x => x.s > 0 || x.ax === 'unverified').map(x => `${x.ax}:${x.c}`) : null;
    const sev = r => r.rep && !r.rep.crash ? { legal: r.rep.legal.length, semantic: r.rep.semantic.length, strategy: r.rep.strategy.length } : null;
    const rep = {
      generated: new Date().toISOString().slice(0, 10),
      counts: { pre: pre.filter(r => r.b).length, post: post.filter(r => r.b).length, preBySrc: cnt(pre), postBySrc: cnt(post), same: sameN, changed: changed.length, removed: removed.length, added: added.length },
      /* エラー＝legal と semantic の s=2。semantic の s=1（コマンダーの味方が要る等）は別に数える */
      preWithErrors: pre.filter(r => r.rep && r.rep.hard).length,
      postWithErrors: post.filter(r => r.rep && r.rep.hard).length,
      preSemanticWarn: pre.filter(r => r.rep && r.rep.semantic.some(x => x.s < 2)).length,
      postSemanticWarn: post.filter(r => r.rep && r.rep.semantic.some(x => x.s < 2)).length,
      preStrategyFlags: pre.filter(r => r.rep && r.rep.strategy.length).length,
      preCodes: codes(pre), postCodes: codes(post),
      postStrategyFlags: post.filter(r => r.rep && r.rep.strategy.length).length,
      removed: removed.map((k, i) => ({ key: k, name: A.get(k).name, before: A.get(k).b, beforeIssues: sev(A.get(k)), ...why[i] })),
      added: added.map(k => ({ key: k, name: Z.get(k).name, after: Z.get(k).b, fixes: Z.get(k).fixes || null })),
      changed: changed.map(k => ({ key: k, name: A.get(k).name, before: A.get(k).b, after: Z.get(k).b, beforeIssues: iss(A.get(k)), afterIssues: iss(Z.get(k)), fixes: Z.get(k).fixes || Z.get(k).notes || null })),
      bench: BENCH ? benchSummary(A, Z, changed, classifyMs) : null,
      skipped: { pre: pre.filter(r => r.skipped).map(r => r.key + ':' + r.skipped), post: post.filter(r => r.skipped).map(r => r.key + ':' + r.skipped) },
    };
    const total = rep.counts.same + rep.counts.changed + rep.counts.removed;
    if (total !== rep.counts.pre || rep.counts.same + rep.counts.changed + rep.counts.added !== rep.counts.post) throw new Error('reconciliation does not balance');
    const s = JSON.stringify(rep.counts) + `\nbuilds with legal/semantic errors: pre ${rep.preWithErrors} → post ${rep.postWithErrors}; semantic warnings ${rep.preSemanticWarn} → ${rep.postSemanticWarn}; strategy flags ${rep.preStrategyFlags} → ${rep.postStrategyFlags}`;
    console.log(s);
    if (rep.bench) console.log('bench', JSON.stringify({ opponents: rep.bench.opponents && { s: rep.bench.opponents.single, d: rep.bench.opponents.double }, ms: rep.bench.classifyMs, compared: rep.bench.comparedChanged, totals: rep.bench.totals, worse: rep.bench.worse.length, speedSpare4: rep.bench.speedSpare4.count + '/' + rep.bench.speedSpare4.of, rosterFree: rep.bench.speedSpare4.rosterFree, rosterFreeAll: rep.bench.speedSpare4.rosterFreeAll, alt: rep.bench.speedSpare4.alt && { verdict: rep.bench.speedSpare4.alt.verdict, role: rep.bench.speedSpare4.alt.role, lost: rep.bench.speedSpare4.alt.lostSpecies, take: rep.bench.speedSpare4.alt.takeBetter, crash: rep.bench.speedSpare4.alt.crash }, utilLost: rep.bench.doublesUtilityLost.length }));
    if (OUT) { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(rep, null, 1)) }
  } finally { await browser.close() }
}
