/* 改善案とトリックルーム（2026/12/03、real-data-audit の P04 の調査から）。
   固定の入力（tests/fixtures/trickroom-improve-cases.json）で、本物の計算を通して次を確かめる。データの更新に左右されない。
   ・はやてがえしの仕組み：相手がこのターンに先制技（変化技でない）を選んだときだけ成功する（Pokémon Showdown の upperhand.onTry。champions の mod に変更なし）。
     1対1の計算では相手の技選びを数えないので失敗として扱い、相手の先制技が分かっているとき（後出しのあとの返し技）だけ使える。
   ・候補の作り方：ローブシンの技の案で入れかえる技（いちばん使われない攻撃技）と候補の一覧。はやてがえしは理由つきで候補から外れる。
   ・外し方：通常時は良くなるがトリックルーム中に悪くなる案は、出さない案に「通常時 ／トリックルーム中」の両方の点と相手の名前つきで入り、画面にも出る。
     出す案は、どれもトリックルーム中に悪くならない。元の P04 の案（ばかぢから → はやてがえし）は出さない。
   ・2つの場面：同じ相手との対面を、通常時とトリックルーム中で別々に計算している（遅い方が先に動く）。
   DUMP=1 で、計算した値をそのまま出す（期待値を作り直すときだけ使う。作り直すときは理由を書く）。 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FX = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/trickroom-improve-cases.json'), 'utf8'));
const DUMP = !!process.env.DUMP;
const fails = [], ok = (c, m, d) => { if (!c) fails.push(m + (d === undefined ? '' : ' ' + JSON.stringify(d))) };
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
let n = 0;
try {
  for (const fmt of ['single', 'double']) {
    const pg = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' });
    const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.route(/^https?:/, r => r.abort());
    await pg.goto(pathToFileURL(path.join(root, 'dist/index.html')).href + '#/');
    await pg.waitForFunction(() => typeof dgImprove === 'function');
    const R = await pg.evaluate(({ FX, fmt }) => {
      FMT = fmt; META.rank = FX.opponents.map(o => ({ no: o.no })); TOPT.st = 'idle';
      for (const k of Object.keys(LIVE.csv)) delete LIVE.csv[k];
      const csv = o => {
        const L = ['category,name,percentage,stat_up,stat_down,hp_points,attack_points,defense_points,sp_atk_points,sp_def_points,speed_points'];
        /* 特性は書かない：使用データに特性があると「記録された特性」になり、相手の持てる特性を全部試す計算（いちばん不利な特性で見る）が止まる。
           元の P04 の場面は使用データなしの相手だったので、その計算のままにする */
        if (o.item) L.push(`held_item,${o.item},100`);
        o.moves.forEach(m => L.push(`move,${m},100`));
        const S = ['hp', 'attack', 'defense', 'sp.atk', 'sp.def', 'speed'];
        L.push(`stat_points,,100,,,${o.sp.join(',')}`); L.push(`stat_alignment,,100,${S[o.up]},${S[o.dn]}`);
        return L.join('\n') };
      FX.opponents.forEach(o => { LIVE.csv[o.no] = digest(csv(o)) });
      const mid = k => k === 'protect' ? 182 : MVKA[k];
      const mkTeam = () => FX.team.map(t => ({ no: t.no, set: { ab: { k: t.ab, n: ABN[t.ab] }, it: t.item ? { k: t.item, n: ITEMN[t.item] } : null, mv: t.moves.map(k => ({ id: mid(k), n: mName(mid(k)) })), sp: t.sp.slice(), up: t.up, dn: t.dn } }));
      const reset = () => { DG_CACHE.k = null; DG_SELC.clear(); TWX_K = null };
      team.length = 0; team.push(...mkTeam()); reset();
      const r = {};
      /* 入力が固定どおりか：相手の型（使用データの形から組み直したもの）が写したものと同じ */
      r.oppSets = FX.opponents.map(o => { const s = detSet(byNo[o.no]); const mv = s.moves.map(m => m.prot ? 'protect' : mkey(m));
        return { no: o.no, same: (s.item || null) === o.item && mv.join() === o.moves.join() && s.sp.join() === o.sp.join() && s.up === o.up && s.dn === o.dn, got: { ab: s.ab, item: s.item || null, moves: mv, sp: s.sp, up: s.up, dn: s.dn } } });
      /* はやてがえしの仕組み（手で組んだ対面） */
      const UH = MVKA.upperhand, uh = mvObj(UH), CK = byNo[534];
      r.uhData = { pow: uh.pow, acc: uh.acc, pri: uh.pri, t: uh.t, cls: uh.cls, learns: (lsOf(CK) || []).includes(UH), desc: MD[UH][1] };
      const ck = mkMon(CK, 'me', { ab: 'guts', item: null, moves: ['upperhand', 'superpower'].map(k => mvObj(MVKA[k])), sp: [32, 32, 0, 0, 2, 0], up: 1, dn: 5 });
      const sk = byNo[FX.opponents.find(o => o.moves.includes('extremespeed'))?.no || 149];
      const foe = mkMon(sk, 'op', detSet(sk));
      r.usable = {
        noCtx: moveUsable(uh).ok,
        unknownChoice: moveUsable(uh, { a: ck, d: foe }),
        targetPriority: moveUsable(uh, { a: ck, d: foe, targetPri: 2 }).ok,
        targetStatusPriority: moveUsable(uh, { a: ck, d: foe, targetPri: 1, targetStatus: true }).ok,
        targetNoPriority: moveUsable(uh, { a: ck, d: foe, targetPri: 0 }).ok,
      };
      const best = dgBest(ck, foe); r.bestMove = best && best.mv && mkey(best.mv);
      r.prioNoChoice = (dgPrio(ck, foe) || {}).mv ? mkey(dgPrio(ck, foe).mv) : null;
      const ps = dgPrio(ck, foe, { ourPri: 2, spd: -1, previousMove: null }); r.prioAfterTheirPriority = ps && ps.mv ? mkey(ps.mv) : null;
      const pn = dgPrio(ck, foe, { ourPri: 0, spd: -1, previousMove: null }); r.prioAfterTheirNormal = pn && pn.mv ? mkey(pn.mv) : null;
      /* パーティ全体：候補の作り方・外し方・2つの場面 */
      const I = dgImprove(team), T0 = I.T0, ci = team.findIndex(x => x.no === 534);
      r.trOn = !!(T0.tr && T0.tr.on);
      const problem = T0.rows.filter(z => z.lvl <= 2 || !z.res.some(q => q.swIn === 'win'));
      const MC = typeof impMoveCands === 'function' ? impWith(team, () => impMoveCands(T0, team, ci, problem, 1)) : { slot: null, cands: [], excluded: [], bestUse: {} };
      r.gen = { slot: MC.slot && mkey(MC.slot.m.id ? mvObj(MC.slot.m.id) : MC.slot.m), cands: MC.cands.map(c => mkey(c.m)), excludedUH: MC.excluded.some(e => e.id === UH && e.why === 'IMP_NOMV'), bestUse: Object.fromEntries(Object.entries(MC.bestUse).map(([k, v]) => [mkey(mvObj(+k)), v])) };
      /* 元の P04 の案を、改善案と同じ比べ方で計算する（ばかぢから → はやてがえし） */
      const base = impBase(team[ci]), sk2 = base.mv.findIndex(m => mkey(mvObj(m.id)) === 'superpower');
      const es = team.map((x, k) => k === ci ? { ...x, set: { ...base, mv: base.mv.map((m, j) => j === sk2 ? { id: UH, n: mName(UH) } : m), src: 'manual' } } : x);
      const J = impWith(es, () => impEvaluate(T0, impRecalc(es, T0)));
      r.original = { ok: J.ok, gain: J.gain, tr: J.tr ? { gain: J.tr.gain, loss: J.tr.loss } : null };
      r.list = I.list.map(o => ({ title: o.title, tr: o.J && o.J.tr ? { gain: o.J.tr.gain, loss: o.J.tr.loss } : null }));
      r.trDropped = I.dropped.filter(o => /トリックルーム中 [-+]?\d/.test(o.loss)).map(o => ({ title: o.title, loss: o.loss }));
      r.anyUH = [...I.list, ...I.dropped].filter(o => /はやてがえし/.test(o.title)).map(o => o.title);
      const box = document.createElement('div'); document.body.appendChild(box); impRender(box, I); r.panel = box.textContent; box.remove();
      /* 2つの場面：同じ対面を通常時とトリックルーム中で計算している */
      r.scen = T0.rows.map(z => { const a = z.res.find(q => q.i === ci), t = (z.resTR || []).find(q => q.i === ci);
        return { opp: z.q.n, normal: a ? { k: a.k, spd: a.spd, sw: a.swIn } : null, tr: t ? { k: t.k, spd: t.spd, sw: t.swIn } : null, lvl: z.lvl, lvlTR: z.lvlTR } });
      return r;
    }, { FX, fmt });
    if (DUMP) { console.log(fmt, JSON.stringify(R, (k, v) => k === 'panel' ? undefined : v, 1)); await pg.close(); continue }
    const E = FX.expect;
    const t = (c, m, d) => { n++; ok(c, `[${fmt}] ${m}`, d) };
    t(!errs.length, 'ページのエラー', errs);
    /* 入力 */
    t(R.oppSets.every(o => o.same), '相手の型が固定の入力どおり', R.oppSets.filter(o => !o.same));
    /* はやてがえしの仕組み */
    t(R.uhData.pow === 65 && R.uhData.acc === 100 && R.uhData.pri === 3 && R.uhData.cls === 0 && R.uhData.t === 'かくとう', 'はやてがえしの数値（威力65・命中100・優先度+3・物理・かくとう）', R.uhData);
    t(R.uhData.learns, 'ローブシンがはやてがえしを覚える（チャンピオンズの覚える技）');
    t(R.usable.noCtx === true, '相手のいない説明の場面では使える技として扱う');
    t(R.usable.unknownChoice.ok === false && R.usable.unknownChoice.why === 'needs-target-priority', '相手の技選びが分からない1対1では失敗として扱う', R.usable.unknownChoice);
    t(R.usable.targetPriority === true, '相手が先制技を選んだときは使える');
    t(R.usable.targetStatusPriority === false, '相手の先制技が変化技（いたずらごころ等）なら失敗');
    t(R.usable.targetNoPriority === false, '相手の技が先制技でなければ失敗');
    t(R.bestMove !== 'upperhand', '1対1のいちばん頼れる技にはやてがえしを選ばない', R.bestMove);
    t(R.prioNoChoice !== 'upperhand', '先制技のとどめにはやてがえしを数えない（相手の技が分からないとき）', R.prioNoChoice);
    t(R.prioAfterTheirPriority === 'upperhand', '相手が先制技を使うと分かっているときは、はやてがえしで返せる', R.prioAfterTheirPriority);
    t(R.prioAfterTheirNormal !== 'upperhand', '相手の技が先制技でないときは、はやてがえしで返せない', R.prioAfterTheirNormal);
    /* 候補の作り方 */
    t(R.trOn, 'トリックルーム構築として見ている');
    t(R.gen.slot === E.gen.slot, '入れかえる技（いちばん最善に選ばれない攻撃技）', R.gen);
    t(JSON.stringify(R.gen.cands) === JSON.stringify(E.gen[fmt].cands), '候補の一覧（上位7つ、固定）', R.gen.cands);
    t(!R.gen.cands.includes('upperhand') && R.gen.excludedUH, 'はやてがえしは理由（IMP_NOMV）つきで候補から外れる', R.gen);
    /* 外し方 */
    t(!R.anyUH.length, '元の P04 の案（ばかぢから → はやてがえし）を、出す案にも出さない案にも作らない', R.anyUH);
    t(!(R.original.ok && !(R.original.tr && R.original.tr.loss)), '元の案を同じ比べ方で計算しても、出す案の条件を満たさない', R.original);
    t(R.list.every(o => o.tr && o.tr.gain >= 0 && !o.tr.loss), '出す案はどれもトリックルーム中に悪くならない（両方の点を計算している）', R.list);
    for (const d of E.rejected[fmt]) {
      const got = R.trDropped.find(o => o.title === d.title);
      t(got && got.loss.includes(d.scores) && d.names.every(s => got.loss.includes(s)), 'トリックルーム中に悪くなる案は、両方の点と相手の名前つきで出さない案に入る：' + d.title, got || R.trDropped);
      t(!R.list.some(o => o.title === d.title), 'その案は出す案に入らない：' + d.title);
      t(got && R.panel.includes(got.loss), 'その理由が画面に出る：' + d.title);
    }
    t(R.trDropped.length === E.rejected[fmt].length, 'トリックルーム中に悪くなる案の数（固定）', R.trDropped.map(o => o.title));
    /* 2つの場面 */
    for (const s of E.scenarios[fmt]) {
      const got = R.scen.find(z => z.opp === s.opp);
      t(got && JSON.stringify(got.normal) === JSON.stringify(s.normal) && JSON.stringify(got.tr) === JSON.stringify(s.tr), `${s.opp} との対面：通常時とトリックルーム中を別々に計算`, got);
    }
    await pg.close();
  }
} finally { await b.close() }
if (DUMP) process.exit(0);
if (fails.length) { console.error(fails.join('\n')); console.error(`trickroom-improve: ${fails.length}/${n} 項目が失敗`); process.exit(1) }
console.log(`trickroom-improve: OK（${n}項目）`);
