/* 能力ポイントの正しさの穴とダブルの場面・ほかの案（2026/12/04 P3、88-buildcheck.js の bcSpdVec・bcDmg・bcScen・bcSpdTiers・bcApAlts・bcSpeedAlt）。
   固定の入力 tests/fixtures/doubles-ap-cases.json（手で計算した値）で、
   ①計算の失敗を0にしない（失敗したら比べず元のまま）②がむしゃら・ボディプレスは能力ポイントを変えると与えるダメージを計算し直す（がむしゃらは式で別に計算）
   ③素早さの基準は M-D で使えると確認できた姿と未確認の姿（図鑑・メガストーン）を分ける ④ダブルの場面（範囲技・てだすけ・フレンドガード・いかく・天気）の補正の大きさと、
   いかくに反応する特性・計算に入っていない自分の特性は比べない ⑤ほかの案は型を変えず、素早さの関係を失う案を「元より良い」としない・行動順は4つの場面
   ⑥図鑑のページの「能力ポイントのほかの案」を開いて計算できる を確かめる。最後に変異（直したところを1つずつ壊す）がどれも見つかることを確かめる */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FX = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/doubles-ap-cases.json'), 'utf8'));
const dist = path.join(root, 'dist/index.html');
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
async function run(file, ui) {
  const pg = await b.newPage({ locale: 'ja-JP', viewport: { width: 390, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route(/^https?:/, r => r.abort());
  await pg.goto(pathToFileURL(file).href + '#/p/335');
  await pg.waitForFunction(() => typeof bcApAlts === 'function' && typeof bcSpdVec === 'function');
  const R = await pg.evaluate((FX) => {
    const fails = [], ok = (c, m, d) => { if (!c) fails.push(m + (d === undefined ? '' : ' ' + JSON.stringify(d))) };
    const ID = {}; Object.keys(MD).forEach(i => ID[MD[i][3]] = +i);
    const mk = (c, sp) => ({ form: c.no, no: c.no, ab: c.ab, item: c.item || null, moves: c.moves.map(k => k === 'protect' ? 0 : ID[k]), sp: (sp || c.sp).slice(), up: c.up, dn: c.dn, fmt: c.fmt });
    const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i] || (x != null && b[i] != null && Math.abs(x - b[i]) < 1e-12));
    /* ①計算の失敗を0にしない */
    { const c = FX.alts, x = mk(c), f = byNo[c.no], B0 = window.bhits;
      const v0 = bcSpdVec(f, x); ok(v0.err === 0 && v0.take.some(t => t != null), '失敗のない計算', v0.err);
      window.bhits = function (a, mv, d, o) { if (mv && mv.id === ID.earthquake) throw new Error('test'); return B0.apply(this, arguments) };
      try {
        const v1 = bcSpdVec(f, x); ok(v1.err > 0, '失敗を数える', v1.err);
        ok(!bcSpdDom(v1, v0) && !bcSpdDom(v0, v1), '失敗のある計算とは比べない');
        const ev = [], y = bcFillAP({ ...x, sp: [2, 32, 0, 0, 0, 30] }, f, [], ev, { eval: true });
        ok(y.sp.join() === '2,32,0,0,0,30' && ev[0] && ev[0].keep && /失敗/.test(ev[0].t), '失敗したら使っていない能力ポイントも元のまま', [y.sp, ev[0] && ev[0].t]);
        const al = bcApAlts(x); ok(al && al.err > 0 && !al.alts.length, 'ほかの案も出さない', al && { err: al.err, n: al.alts.length });
        const sa = bcSpeedAlt(x); ok(sa && sa.verdict === 'error', '監査でも error', sa && sa.verdict);
      } finally { window.bhits = B0; BC_AP_MEMO.clear() } }
    /* ②がむしゃら（式で別に計算）・ボディプレス */
    { const c = FX.endeavor, f = byNo[c.no];
      ok(f.s[0] === c.baseHP, 'ルガルガン（たそがれ）のHPの種族値', f.s[0]);
      const x0 = mk(c, c.sp0), x1 = mk(c, c.sp1);
      ok(mkMon(f, 'me', bcToSet(x0)).max === c.hp0 && mkMon(f, 'me', bcToSet(x1)).max === c.hp1, 'HPの実数値', [c.hp0, c.hp1]);
      ok(bcGiveDependsBulk(x0), 'がむしゃらは HP で与えるダメージが変わる技');
      const v0 = bcSpdVec(f, x0), v1 = bcSpdVec(f, x1), reuse = bcSpdVec(f, x1, v0);
      let n = 0, mism = [];
      v0.labG.forEach((l, i) => { const o = bcBench('double').find(z => z.p.no === l.no); for (const [v, hp] of [[v0.give[i], c.hp0], [v1.give[i], c.hp1]]) { if (v == null) continue; n++;
        const ghost = o.p.t.includes('ゴースト'), want = ghost ? 0 : Math.max(0, o.max - hp) / o.max; if (Math.abs(v - want) > 1e-9) mism.push([l.s, o.p.n, v, want]) } });
      ok(n > 20 && !mism.length, 'がむしゃらの与えるダメージ＝相手のHP−自分のHP（ゴーストは0）', { n, mism: mism.slice(0, 3) });
      ok(v1.give.some((g, i) => g != null && v0.give[i] != null && g < v0.give[i]), 'HPに振るとがむしゃらは弱くなる');
      ok(eq(bcSpdVec(f, x1, bcGiveDependsBulk(x0) ? null : v0).give, v1.give), '使い回しは計算し直しと同じ（がむしゃら）');
      ok(!eq(reuse.give, v1.give), '使い回すと違う値になる（だから計算し直す）');
      const al = bcApAlts(x0); ok(al && !al.err, 'がむしゃらの型のほかの案', al && al.crash);
      const d = FX.bodypress, g = byNo[d.no], y0 = mk(d, d.sp0), y1 = mk(d, d.sp1);
      ok(bcGiveDependsBulk(y0), 'ボディプレスは防御で与えるダメージが変わる技');
      const w0 = bcSpdVec(g, y0), w1 = bcSpdVec(g, y1);
      ok(w1.give.some((v, i) => v != null && w0.give[i] != null && v > w0.give[i]) && eq(bcSpdVec(g, y1, bcGiveDependsBulk(y0) ? null : w0).give, w1.give), '防御に振るとボディプレスは強くなり、計算し直す') }
    /* 使い回し：全体の型で、使い回した与えるダメージと計算し直した値が同じ */
    { const rec = [], F0 = window.bcParetoPick;
      window.bcParetoPick = function (form, b, sps) { if (sps.length) rec.push({ form, b, sp: sps[0] }); return F0.apply(this, arguments) };
      try { const L = [...P, ...MEGAP]; for (const p of L.filter((q, i) => i % 5 === 0)) for (const fmt of ['single', 'double']) { try { chooseSet(p, true, fmt) } catch (e) { } } }
      finally { window.bcParetoPick = F0 }
      let n = 0, bad = [];
      BC_NOEVAL++;
      try { for (const r of rec.slice(0, 60)) { const v0 = bcSpdVec(r.form, r.b), g0 = bcGiveDependsBulk(r.b) ? null : v0, a = bcSpdVec(r.form, { ...r.b, sp: r.sp }, g0), z = bcSpdVec(r.form, { ...r.b, sp: r.sp }); n++;
        if (!eq(a.give, z.give) || !eq(a.take, z.take)) bad.push(r.form.n) } } finally { BC_NOEVAL-- }
      ok(n >= 10 && !bad.length, '全体の型：使い回しと計算し直しが同じ', { n, bad: bad.slice(0, 5) }) }
    /* ③素早さの基準：確認済みと未確認 */
    { const T = bcSpdTiers(), t = FX.tiers, has = (no, v, okv) => (T.ex.get(v) || []).some(e => e.no === no && e.ok === okv);
      ok(has(t.ok.no, t.ok.v, true), 'ガブリアス最速は確認済み');
      ok(byNo[t.unverifiedDex.no].s[5] === t.unverifiedDex.base && has(t.unverifiedDex.no, t.unverifiedDex.v, false), '図鑑で未確認の姿は未確認', T.ex.get(t.unverifiedDex.v));
      ok(byNo[t.unverifiedStone.no].s[5] === t.unverifiedStone.base && has(t.unverifiedStone.no, t.unverifiedStone.v, false), 'メガストーンが未確認のメガは未確認');
      ok(byNo[t.okStone.no].s[5] === t.okStone.base && has(t.okStone.no, t.okStone.v, true), 'メガストーンが確認済みのメガは確認済み');
      ok(T.nOk > 0 && T.nUn > 0, '両方ある', [T.nOk, T.nUn]);
      const L = [{ v: 1, self: 1, ex: [{ no: 1, ok: true }, { no: 2, ok: false }] }, { v: 2, self: 1.5, ex: [{ no: 1, ok: true }, { no: 3, ok: false }] }], s = bcSpdLostSp(L);
      ok(s.ok === 1 && s.un === 2, '関係の変わる種類を確認済み・未確認で数える', s);
      ok(/未確認/.test(bcSpdLostTxt([{ v: t.unverifiedDex.v, self: 1, ex: [{ no: t.unverifiedDex.no, lb: '最速', m: 1, ok: false }] }])[0]), '文に未確認と書く') }
    /* ④ダブルの場面 */
    { const c = FX.alts, x = mk(c), a = mkMon(byNo[c.no], 'me', bcToSet(x)), S = bcScen(x), by = lb => S.find(s => s.lb === lb);
      ok(['ダブル・単体技', 'ダブル・範囲技', 'ダブル・相手のてだすけ', 'ダブル・味方のてだすけ', 'ダブル・味方のフレンドガード', 'ダブル・味方のいかく', 'ダブル・相手のいかく'].every(by), '場面がそろう', S.map(s => s.lb));
      ok(!S.some(s => /このゆび|いかりのこな|まもる|ねこだまし/.test(s.lb)) && BC_SPD_DBL.unverified.some(t => /このゆびとまれ/.test(t)) && BC_SPD_DBL.unverified.some(t => /ねこだまし/.test(t)), '計算しない場面は場面に入れず、書く');
      ok(bcScen({ ...x, fmt: 'single' }).length === 1, 'シングルは1対1だけ');
      const spr = z => z.moves.find(m => m && m !== PROT && MV[m.id] && m.cls === 0 && m.tg && !m.pri);
      const o = bcBench('double').find(z => spr(z) && !bcUnsup(z) && !BC_INTIM_REACT.has(z.ab)), mv = o && spr(o);
      if (!mv) { ok(false, '比べる相手に範囲の物理技'); return { fails } }
      const D = s => bcDmg(o, mv, a, by(s), 'take'), sg = D('ダブル・単体技'), sp = D('ダブル・範囲技'), hh = D('ダブル・相手のてだすけ'), fg = D('ダブル・味方のフレンドガード'), it = D('ダブル・味方のいかく');
      ok(sp / sg > 0.72 && sp / sg < 0.78, '範囲技は約0.75倍', sp / sg);
      ok(hh / sp > 1.45 && hh / sp < 1.55, 'てだすけは約1.5倍', hh / sp);
      ok(fg / sp > 0.72 && fg / sp < 0.78, 'フレンドガードは約0.75倍', fg / sp);
      ok(it / sp > 0.62 && it / sp < 0.72, 'いかくは攻撃−1段階（約2/3）', it / sp);
      const k = bcBench('double').find(z => z.p.no === FX.intimReact.opp); ok(k.ab === FX.intimReact.ab, 'まけんきの相手');
      const km = k.moves.find(m => m && m !== PROT && MV[m.id] && m.cls === 0);
      ok(km && bcDmg(k, km, a, by('ダブル・味方のいかく'), 'take') === null && bcDmg(k, km, a, by('ダブル・範囲技'), 'take') != null, 'いかくに反応する特性は いかくの場面で計算しない');
      for (const [no, ab] of FX.weather.yes) ok(bcScen({ ...x, form: no, no, ab, fmt: 'double' }).some(s => s.wx), `天気の場面（${byNo[no].n}・${ab}）`);
      for (const [no, ab] of FX.weather.no) ok(!bcScen({ ...x, form: no, no, ab, fmt: 'double' }).some(s => s.wx), '天気の特性でなければ天気の場面はない');
      const wx = B.weather; bcScen({ ...x, ab: 'drizzle' }).filter(s => s.wx).forEach(s => bcDmg(o, mv, a, s, 'take')); ok(B.weather === wx, '天気は元に戻す');
      const u = FX.unsupportedOwn, us = chooseSet(byNo[u.no], true, 'double'), uv = bcSpdVec(byNo[u.no], { form: u.no, no: u.no, ab: u.ab, item: us.item || null, moves: us.moves.map(m => m.id), sp: us.sp, up: us.up, dn: us.dn, fmt: 'double' });
      ok(us.ab === u.ab && uv.take.every(t => t == null) && uv.give.every(t => t == null) && uv.skip > 0, '計算に入っていない自分の特性は比べない', { ab: us.ab, skip: uv.skip });
      ok(us.sp.reduce((t, v) => t + v, 0) < 66, '比べられないので使っていない能力ポイントも埋めない', us.sp);
      /* 比べられない型は「案がない」と書かない（2026/12/04 RC で見つけた表示の誤り） */
      const ua = bcApAlts({ form: u.no, no: u.no, ab: u.ab, item: us.item || null, moves: us.moves.map(m => m.id), sp: us.sp, up: us.up, dn: us.dn, fmt: 'double' }), uh = bcApAltsHTML(ua);
      ok(ua && ua.uncomparable && ua.why.some(t => /てんきや/.test(t)) && !ua.alts.length, '比べられない型は uncomparable と理由', ua);
      ok(/比べられません/.test(uh) && /てんきや/.test(uh) && !/ありませんでした/.test(uh), '比べられない型の画面の文', uh.replace(/<[^>]+>/g, '').slice(0, 120)) }
    /* ⑤ほかの案 */
    { const c = FX.alts, x = mk(c), before = JSON.stringify(x), s0 = JSON.stringify(chooseSet(byNo[c.no], true, 'double'));
      const r = bcApAlts(x);
      ok(JSON.stringify(x) === before && JSON.stringify(chooseSet(byNo[c.no], true, 'double')) === s0, 'ほかの案は型を変えない');
      ok(r && !r.err && r.alts.length >= 1, 'ほかの案がある', r && r.alts.length);
      const rs = bcApAlts({ ...x, fmt: 'single' }); ok(rs && !rs.err && rs.alts.length && !rs.doubles, 'シングルのほかの案（ダブルの場面なし）', rs && rs.alts.length);
      for (const a of [...r.alts, ...rs.alts]) { ok(!(a.lostOk + a.lostUn > 0 && a.verdict === 'better'), `素早さの関係を失う案を「元より良い」にしない（${a.label}）`, a);
        ok(['better', 'tradeoff'].includes(a.verdict), `良い案と交換の案だけ（${a.label}）`, a.verdict);
        ok(a.sp.every(v => v >= 0 && v <= 32) && a.sp.reduce((t, v) => t + v, 0) <= 66 && a.sp[1] === x.sp[1] && a.sp[3] === x.sp[3], `能力ポイントの上限と攻撃・特攻（${a.label}）`, a.sp);
        ok(a.lostOk + a.lostUn === 0 || a.spe[1] < a.spe[0], `素早さを下げた案だけ関係を失う（${a.label}）`) }
      const z = r.alts.find(a => a.kind === 'speed0'); ok(z && z.order.length && z.order.some(o => o.lb === 'トリックルーム' && o.to > o.from) && z.order.some(o => o.lb === '通常' && o.to < o.from), '素早さ0の案はダブルの行動順が変わる（通常で減りトリックルームで増える）', z && z.order);
      ok(bcDblOrder(byNo[c.no], x).map(o => o.lb).join() === '通常,自分側おいかぜ,相手側おいかぜ,トリックルーム', '行動順は4つの場面');
      const h = bcApAltsHTML(r); ok(/良くなる/.test(h) && /悪くなる/.test(h) && /M-D で使えると確認できた/.test(h) && /入れていない場面/.test(h) && !/点数：|総合点/.test(h), '画面の文', h.slice(0, 200)) }
    return { fails };
  }, FX);
  if (ui) {
    await pg.evaluate(() => { location.hash = '#/p/445' }); await pg.waitForTimeout(1200);
    await pg.evaluate(() => { const x = [...document.querySelectorAll('#seg [data-i]')].find(y => y.dataset.i === '4'); x && x.click() }); await pg.waitForTimeout(600);
    await pg.evaluate(() => { const x = document.querySelector('[data-dpf="double"]'); x && x.click() }); await pg.waitForTimeout(300);
    const n = await pg.locator('details[data-apalt]').count(); if (!n) R.fails.push('図鑑のページに「能力ポイントのほかの案」がない');
    else { await pg.evaluate(() => { document.querySelector('details[data-apalt]').open = true });
      try { await pg.waitForFunction(() => /交換|元より良い|ありませんでした/.test(document.querySelector('details[data-apalt] .apalt-b').textContent), null, { timeout: 30000 }) } catch (e) { R.fails.push('ほかの案を開いても計算が出ない') }
      const ov = await pg.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (ov) R.fails.push('幅390で横にはみ出す') }
  }
  await pg.close();
  if (errs.length) R.fails.push('page errors: ' + errs.join(' | '));
  return R;
}
const R = await run(dist, true);
let failed = R.fails.length;
R.fails.forEach(f => console.error('NG', f));
const MUT = [
  ['計算の失敗を0にする', 'try{v=bcDmg(x,mv,d,s,side)}catch(e){err++;continue}', 'try{v=bcDmg(x,mv,d,s,side)}catch(e){v=0}'],
  ['がむしゃらを計算し直さない', "'eruption','waterspout','dragonenergy','flail','reversal','counter','mirrorcoat','metalburst','comeuppance','bide']);\nconst bcGiveDependsBulk", "'eruption','waterspout','dragonenergy','flail','reversal','counter','mirrorcoat','metalburst','comeuppance','bide'].filter(k=>k!=='endeavor'));\nconst bcGiveDependsBulk"],
  ['ボディプレスを計算し直さない', "const BC_BULK_OUT=new Set(['bodypress',", "const BC_BULK_OUT=new Set(['x',"],
  ['未確認の姿も確認済みにする', 'const B=p.s[5],ok=bcSpdOk(p);', 'const B=p.s[5],ok=true;'],
  ['メガストーンの確認を見ない', "return!p.mega||typeof mvpStoneSt==='function'&&mvpStoneSt(p.stone,base.no)==='ok'}", 'return true}'],
  ['いかくに反応する特性も計算する', 'if(s.atkStg&&mv.cls===0&&BC_INTIM_REACT.has(x.ab))return null;', ''],
  ['相手のてだすけを入れない', "{lb:'ダブル・相手のてだすけ',o:{...D,spread:true,helpingHand:true},side:'take'}", "{lb:'ダブル・相手のてだすけ',o:{...D,spread:true},side:'take'}"],
  ['天気の場面を作らない', 'if(wk)S.push({lb:', 'if(0)S.push({lb:'],
  ['素早さの関係を失っても良い案にする', 'worse=Object.keys(tw).length||Object.keys(gw).length||lost.length||', 'worse=Object.keys(tw).length||Object.keys(gw).length||'],
  ['計算に入っていない自分の特性も比べる', "if(bcUnsup(x)||bcUnsup(d))return null;", ''],
  ['比べられない型を「案がない」と書く', 'if(!v0.take.some(x=>x!=null)&&!v0.give.some(x=>x!=null)){', 'if(0){'],
  ['天気を元に戻さない', 'finally{d.disg=dg;B.weather=wx}', 'finally{d.disg=dg}'],
];
const html = fs.readFileSync(dist, 'utf8'), appRef = html.match(/src="(assets\/app\.[0-9a-f]+\.js)"/)[1];
const js = fs.readFileSync(path.join(root, 'dist', appRef), 'utf8');
let caught = 0, k = 0;
if (failed) { console.error('NG 元の版が落ちているので変異は確かめない'); await b.close(); process.exit(1) }
for (const [name, from, to] of MUT) {
  const cnt = js.split(from).length - 1;
  if (cnt !== 1) { console.error(`NG 変異「${name}」の元の文が ${cnt} か所（1か所のはず）`); failed++; continue }
  const tag = `_mut_dap_${k++}_${process.pid}`, jf = path.join(root, 'dist/assets', tag + '.js'), hf = path.join(root, 'dist', tag + '.html');
  fs.writeFileSync(jf, js.replace(from, to)); fs.writeFileSync(hf, html.replace(appRef, `assets/${tag}.js`));
  try { let M; try { M = await run(hf, false) } catch (e) { M = { fails: ['crash: ' + e.message.split('\n')[0]] } } if (M.fails.length) { caught++; if (process.env.DUMP) console.log('変異', name, '→', M.fails[0]) } else { console.error(`NG 変異「${name}」を見つけられない`); failed++ } }
  finally { fs.rmSync(jf, { force: true }); fs.rmSync(hf, { force: true }) }
}
await b.close();
console.log(`doubles-ap: ${failed ? 'NG' : 'OK'}（確かめ ${R.fails.length}件失敗・変異 ${caught}/${MUT.length} を検出）`);
process.exit(failed ? 1 : 0);
