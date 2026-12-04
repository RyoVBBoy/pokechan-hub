/* 素早さの能力ポイントと使っていない能力ポイント（2026/12/03 P2、88-buildcheck.js の bcFixSpeed・bcFillAP・bcSpdFloor・bcSpeedAlt）。
   固定の入力 tests/fixtures/speed-ap-cases.json（手で計算した値）で、
   ①基準の素早さ（全体の最速・準速・無振り・最遅と1.5倍・2倍）②比べる相手24匹だけでは素早さを削らない（spNeed と spFloor）③基準を減らした場合（BC_SPD_T を差しかえ）に
   下げる量がテストの中で別に計算した値と同じ・浮いた分は HP・防御・特防だけ・受けるダメージ（dgMove で別に計算）がどれも増えず1つ以上減る
   ④トリックルーム・素早さで威力の変わる技・集計の型は変えない ⑤実際の型の全体（chooseSet）で、この2つの直しの前後に素早さの関係・攻撃と特攻・合計の上限が変わらない
   ⑥使っていない能力ポイントを埋める ⑦比べる相手の振り方（攻撃最大・特攻最大）の計算 を確かめる。最後に変異（直したところを1つずつ壊す）がどれも見つかることを確かめる */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FX = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/speed-ap-cases.json'), 'utf8'));
const dist = path.join(root, 'dist/index.html');
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
async function run(file, quick) {
  const pg = await b.newPage({ locale: 'ja-JP' });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route(/^https?:/, r => r.abort());
  await pg.goto(pathToFileURL(file).href + '#/p/335');
  await pg.waitForFunction(() => typeof bcFixSpeed === 'function' && typeof bcFillAP === 'function');
  const R = await pg.evaluate(([FX, quick]) => {
    const fails = [], ok = (c, m, d) => { if (!c) fails.push(m + (d === undefined ? '' : ' ' + JSON.stringify(d))) };
    const ID = {}; Object.keys(MD).forEach(i => ID[MD[i][3]] = +i);
    const mk = c => ({ form: c.no, no: c.no, ab: c.ab, item: c.item || null, moves: c.moves.map(k => k === 'protect' ? 0 : ID[k]), sp: c.sp.slice(), up: c.up, dn: c.dn, fmt: c.fmt });
    const spe = (no, sp, up, dn) => calcStats(byNo[no], sp, up, dn)[5];
    /* テストの中の別の計算：素早さ s0→s1 で、基準 T と自分×1・1.5・2の関係（速い・同速・遅い）が変わるか */
    const sg = x => x > 0 ? 1 : x < 0 ? -1 : 0;
    const same = (s0, s1, T) => [1, 1.5, 2].every(m => T.every(t => sg(Math.floor(m * s0) - t) === sg(Math.floor(m * s1) - t)));
    const benchT = fmt => bcBench(fmt).map(o => o.st[5]);
    /* ①基準の素早さ */
    const T = bcSpdTiers();
    for (const c of FX.tiers) { ok(byNo[c.no].s[5] === c.base, `${c.name} の素早さの種族値`, byNo[c.no].s[5]);
      for (const v of c.has) ok(T.vals.includes(v), `基準に ${c.name} の ${v} がある`) }
    /* ②比べる相手24匹だけでは削らない */
    { const c = FX.benchOnly, x = mk(c), bm = bcBenchmark(x);
      ok(spe(c.no, c.sp, c.up, c.dn) === c.spe, 'ガブリアス準速', spe(c.no, c.sp, c.up, c.dn));
      ok(bm.spNeed < c.spNeedBelow && bm.spBasis === 'bench', '比べる相手だけなら下げられる（spNeed）', bm.spNeed);
      ok(bm.spFloor === c.spFloor && bm.spFree === 0, '全体では下げられない（spFloor）', [bm.spFloor, bm.spFree]);
      const fx = bcFix(x); ok(fx.b.sp[5] === 32, 'bcFix は素早さを残す', fx.b.sp);
      const ev = fx.evid.find(e => e.k === 'speed'); ok(ev && ev.keep && /元のまま（M-D で使えると確認できた\d+種・未確認\d+種）：.+（準速/.test(ev.t) && ev.lostOk + ev.lostUn > 0, '残した理由（関係の変わる相手・確認済みと未確認を分ける）', ev);
      const al = bcSpeedAlt(x); ok(al && al.verdict === 'tradeoff' && al.lostSpecies > 0 && al.gain > 0 && al.giveWorse === 0, '下げる案は「関係を失う代わりに受けるダメージが減る」', al) }
    /* ③基準を比べる相手の型の素早さだけにした場合（下げられるときの動き） */
    const T0 = BC_SPD_T;
    try {
      BC_SPD_T = { vals: [], ex: new Map() };
      for (const c of FX.sparse) {
        const x = mk(c), s0 = spe(c.no, c.sp, c.up, c.dn), bt = benchT(c.fmt);
        if (c.spe) ok(s0 === c.spe, `${c.id} の素早さ`, s0);
        let k = c.sp[5]; for (let y = c.sp[5] - 1; y >= 0; y--) { const sp = c.sp.slice(); sp[5] = y; if (same(s0, spe(c.no, sp, c.up, c.dn), bt)) k = y; else break }
        if (c.floor != null) { ok(k === c.floor, `${c.id}：テストの計算で下げられる最小`, k); ok(bt.includes(c.blocker), `${c.id}：止める相手の素早さ`, c.blocker) }
        const fx = bcFix(x), nb = fx.b;
        ok(nb.sp[5] === k, `${c.id}：素早さの能力ポイント`, [nb.sp[5], k]);
        ok(nb.sp[1] === c.sp[1] && nb.sp[3] === c.sp[3], `${c.id}：攻撃・特攻は変えない`, nb.sp);
        ok(nb.sp.reduce((t, v) => t + v, 0) === c.sp.reduce((t, v) => t + v, 0) && nb.sp.every(v => v >= 0 && v <= 32), `${c.id}：合計と上限`, nb.sp);
        ok([0, 2, 4].reduce((t, i) => t + nb.sp[i] - c.sp[i], 0) === c.sp[5] - k && [0, 2, 4].every(i => nb.sp[i] >= c.sp[i]), `${c.id}：浮いた分は HP・防御・特防へ`, nb.sp);
        ok(same(s0, spe(c.no, nb.sp, c.up, c.dn), bt), `${c.id}：素早さの関係は変わらない`);
        const ev = fx.evid.find(e => e.k === 'speed'); ok(ev && !ev.keep && ev.front && ev.front.length >= 1 && /パレート/.test(ev.t), `${c.id}：証拠`, ev);
        if (c.fmt === 'double') ok(ev && ev.doubles && ev.doubles.supported.length && ev.doubles.unverified.length, `${c.id}：ダブルの確かめた場面と確かめていない場面`, ev && ev.doubles);
        /* 受けるダメージ：dgMove で別に計算（比べる相手の型のまま・1対1） */
        const a0 = mkMon(byNo[c.no], 'me', bcToSet(x)), a1 = mkMon(byNo[c.no], 'me', bcToSet(nb));
        let worse = 0, better = 0;
        for (const o of bcBench(c.fmt)) for (const mv of o.moves) { if (!mv || mv === PROT || !MV[mv.id]) continue;
          const d0 = dgMove(o, mv, a0).fmax, d1 = dgMove(o, mv, a1).fmax; if (d1 > d0 + 1e-9) worse++; if (d1 < d0 - 1e-9) better++ }
        ok(worse === 0 && better > 0, `${c.id}：受けるダメージは増えず減る`, { worse, better });
      }
      /* ④役わりで変えない（基準が少なくても） */
      const base = mk(FX.sparse[0]);
      const cases = [['トリックルームの技', { ...base, moves: [...base.moves.slice(0, 3), ID.trickroom] }, 'trick-room'], ['素早さを下げる性格', { ...base, up: 1, dn: 5 }, 'trick-room'],
        ['ジャイロボール', { ...base, moves: [...base.moves.slice(0, 3), ID.gyroball] }, 'speed-power-move'], ['エレキボール', { ...base, moves: [...base.moves.slice(0, 3), ID.electroball] }, 'speed-power-move'],
        ['スロースタート', { ...base, ab: 'slow-start' }, 'slow-start'], ['素早さ0', { ...base, sp: [2, 32, 0, 0, 32, 0] }, 'no-speed-ap']];
      for (const [n, x, why] of cases) { ok(bcSpdRole(x, {}) === why, `役わり：${n}`, bcSpdRole(x, {})); ok(bcFixSpeed(x, byNo[x.no], [], [], { eval: true }) === x, `役わり：${n} は変えない`) }
      ok(bcSpdRole(base, { keepNature: true }) === 'observed' && bcFixSpeed(base, byNo[base.no], [], [], { eval: true, keepNature: true }) === base, '集計の型（keepNature）は変えない');
      ok(bcFixSpeed(base, byNo[base.no], [], [], { eval: false }) === base, '比べられないとき（eval なし）は変えない');
    } finally { BC_SPD_T = T0 }
    /* ⑤実際の型の全体：2つの直しの入口と出口を記録し、全体の基準で関係・攻撃と特攻・上限を確かめる */
    { const rec = [], wrap = n => { const f = window[n]; window[n] = function (x, form, fixes, evid, o) { const y = f.apply(this, arguments); if (y !== x) rec.push({ n, x, y, o: { ...o } }); return y } };
      const F0 = { s: window.bcFixSpeed, f: window.bcFillAP }; wrap('bcFixSpeed'); wrap('bcFillAP');
      let n = 0;
      try { const L = [...P, ...MEGAP]; for (const p of quick ? L.filter((q, i) => i % 9 === 0) : L) for (const fmt of ['single', 'double']) { try { chooseSet(p, true, fmt); n++ } catch (e) { } } }
      finally { window.bcFixSpeed = F0.s; window.bcFillAP = F0.f }
      const TV = T.vals;
      for (const r of rec) { const x = r.x, y = r.y, fm = byNo[x.form || x.no], s0 = calcStats(fm, x.sp, x.up ?? -1, x.dn ?? -1)[5], s1 = calcStats(fm, y.sp, y.up ?? -1, y.dn ?? -1)[5];
        ok(same(s0, s1, TV.concat(benchT(x.fmt))), `全体：素早さの関係（${fm.n}・${r.n}）`, [x.sp, y.sp]);
        ok(y.sp[1] === x.sp[1] && y.sp[3] === x.sp[3] && y.sp[5] <= x.sp[5], `全体：攻撃・特攻・素早さを上げない（${fm.n}）`, [x.sp, y.sp]);
        ok(y.sp.every(v => v >= 0 && v <= 32) && y.sp.reduce((t, v) => t + v, 0) <= 66, `全体：能力ポイントの上限（${fm.n}）`, y.sp);
        ok(!(bcHas(x.moves, 'trickroom') || x.dn === 5) || y.sp[5] === x.sp[5], `全体：トリックルームの型の素早さ（${fm.n}）`);
        ok(!r.o.keepNature && !r.o.keepMoves, `全体：集計の型は変えない（${fm.n}）`) }
      ok(n > (quick ? 60 : 600), '全体の型を作れた', n);
      ok(rec.some(r => r.n === 'bcFillAP'), '全体：使っていない能力ポイントを埋めた型がある', rec.length) }
    /* ⑥使っていない能力ポイント */
    { const s = chooseSet(byNo[FX.fill.no], true, 'single');
      ok(s.sp.reduce((t, v) => t + v, 0) === 66 && (s.bcFixes || []).some(t => /使っていない能力ポイント2/.test(t)), 'カメックスの型の合計は66', [s.sp, s.bcFixes]);
      const x = { form: 9, no: 9, ab: s.ab, item: s.item || null, moves: s.moves.map(m => m.id), sp: FX.fill.sp.slice(), up: s.up, dn: s.dn, fmt: 'double' };
      const ev = [], y = bcFillAP(x, byNo[9], [], ev, { eval: true });
      ok(y !== x && y.sp.reduce((t, v) => t + v, 0) === 66 && [1, 3, 5].every(i => y.sp[i] === x.sp[i]), '使っていない2を HP・防御・特防へ（ダブル）', y.sp);
      ok(ev[0] && ev[0].k === 'ap-fill' && ev[0].doubles && ev[0].doubles.unverified.length, '使っていない能力ポイントの証拠（ダブルの確かめていない場面）', ev[0]);
      ok(bcFillAP(x, byNo[9], [], [], { eval: true, keepNature: true }) === x, '集計の型（keepNature）は埋めない');
      const m = mvpSet(FX.observed.fmt, FX.observed.no, { anyLegal: true, anyMv: true });
      ok(m.st === 'ok' && JSON.stringify(m.sv.sp) === JSON.stringify(FX.observed.sp), '集計の型の能力ポイントはそのまま', m.st === 'ok' ? m.sv.sp : m.st) }
    /* ⑦比べる相手の振り方 */
    { const o = bcBench('single')[0], v = bcOppVars(o), A = o.p.s[1], C = o.p.s[3];
      ok(v.length === 4 && v[1].st[1] === Math.floor((A + 52) * 1.1) && v[1].st[3] === Math.floor((C + 52) * 0.9) && v[2].st[3] === Math.floor((C + 52) * 1.1) && v[3].st[1] === A + 20 && v[3].st[0] === o.st[0], '相手の振り方3通り', v.map(z => z.st)) }
    return { fails };
  }, [FX, !!quick]);
  await pg.close();
  if (errs.length) R.fails.push('page errors: ' + errs.join(' | '));
  return R;
}
const R = await run(dist, false);
let failed = R.fails.length;
R.fails.forEach(f => console.error('NG', f));
const MUT = [
  ['自分の1.5倍・2倍を見ない', 'const BC_SPD_SELF=[1,1.5,2];', 'const BC_SPD_SELF=[1];'],
  ['最遅を基準に入れない', "['無振り',0,1],['最遅',0,0.9]]", "['無振り',0,1]]"],
  ['比べる相手の型の素早さを基準に入れない', '(extra||[]).forEach(x=>', '([]).forEach(x=>'],
  ['トリックルームの型も下げる', "if(bcHas(b.moves,'trickroom')||b.dn===5)return'trick-room';", ''],
  ['役わりを見ない', 'const why=bcSpdRole(b,o);if(why)return b;', 'const why=null;'],
  ['集計の型も埋める', 'if(!o.eval||BC_NOEVAL||!b.sp||o.keepNature||o.keepMoves)return b;', 'if(!o.eval||BC_NOEVAL||!b.sp)return b;'],
  ['素早さの直しをしない', "  step('speed',x=>bcFixSpeed(x,form,fixes,evid,o));\n", ''],
  ['使っていない能力ポイントを埋めない', "  step('ap-fill',x=>bcFillAP(x,form,fixes,evid,o));\n", ''],
  ['spFloor を比べる相手だけの値にする', 'spFloor=bcSpdFloor(form,b,bcSpdBenchT(fmt)).k', 'spFloor=spNeed'],
  ['相手の攻撃最大に上がる性格を付けない', "v([2,32,0,32,0,0],1,3,'攻撃最大（上がる性格）')", "v([2,32,0,32,0,0],-1,-1,'攻撃最大（上がる性格）')"],
  ['受けるダメージが増える候補も採る', 'if(x.take[i]>y.take[i]+1e-12)return false;if(x.take[i]<y.take[i]-1e-12)better++', 'if(x.take[i]<y.take[i]-1e-12)better++;if(x.take[i]>y.take[i]+1e-12)better--'],
  ['能力ポイントの上限（1つ32）を見ない', 'const room=[0,2,4].map(i=>32-base[i])', 'const room=[0,2,4].map(i=>40-base[i])'],
];
const html = fs.readFileSync(dist, 'utf8'), appRef = html.match(/src="(assets\/app\.[0-9a-f]+\.js)"/)[1];
const js = fs.readFileSync(path.join(root, 'dist', appRef), 'utf8');
let caught = 0, k = 0;
if (failed) { console.error('NG 元の版が落ちているので変異は確かめない'); await b.close(); process.exit(1) }
for (const [name, from, to] of MUT) {
  const cnt = js.split(from).length - 1;
  if (cnt !== 1) { console.error(`NG 変異「${name}」の元の文が ${cnt} か所（1か所のはず）`); failed++; continue }
  const tag = `_mut_sp_${k++}_${process.pid}`, jf = path.join(root, 'dist/assets', tag + '.js'), hf = path.join(root, 'dist', tag + '.html');
  fs.writeFileSync(jf, js.replace(from, to)); fs.writeFileSync(hf, html.replace(appRef, `assets/${tag}.js`));
  try { let M; try { M = await run(hf, true) } catch (e) { M = { fails: ['crash: ' + e.message.split('\n')[0]] } } if (M.fails.length) { caught++; if (process.env.DUMP) console.log('変異', name, '→', M.fails[0]) } else { console.error(`NG 変異「${name}」を見つけられない`); failed++ } }
  finally { fs.rmSync(jf, { force: true }); fs.rmSync(hf, { force: true }) }
}
await b.close();
console.log(`speed-ap: ${failed ? 'NG' : 'OK'}（確かめ ${R.fails.length}件失敗・変異 ${caught}/${MUT.length} を検出）`);
process.exit(failed ? 1 : 0);
