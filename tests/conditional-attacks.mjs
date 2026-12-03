/* 成功に条件がある攻撃技と型の検証（2026/12/03）。固定の入力 tests/fixtures/conditional-attacks-cases.json（Pokémon Showdown dd7a835 の決まりから手で書いた期待値）で、
   ①mvCond／moveUsable の状態（met・unmet・unknown・unsupported）②対戦の計算（runTurn）で実際に失敗するか ③1対1の診断（dgMatch）・1対1（duel）・改善案の候補（impMoveCands）が
   条件つきの技を確実な技として数えないこと ④覚えるポケモン（参照の learnsets とサイトの覚える技が合う）⑤型の検証（だまと特性・種類だけの持ち物・性格）を確かめる。
   最後に、直したところを1つずつ元に戻した版（変異）を作り、どれもこのテストで見つかる（落ちる）ことを確かめる。DUMP=1 で計算した値を出す。 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FX = JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/conditional-attacks-cases.json'), 'utf8'));
const DUMP = !!process.env.DUMP;
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});

async function run(file) {
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route(/^https?:/, r => r.abort());
  await pg.goto(pathToFileURL(file).href + '#/');
  await pg.waitForFunction(() => typeof mvCond === 'function' && typeof dgMatch0 === 'function');
  const R = await pg.evaluate(FX => {
    const fails = [], ok = (c, m, d) => { if (!c) fails.push(m + (d === undefined ? '' : ' ' + JSON.stringify(d))) };
    const id = k => k === 'protect' ? 182 : +Object.keys(MD).find(i => MD[i][3] === k);
    /* 変化技はサイトの計算用の技の表（MV）に無いので、対戦の計算では「変化技」として形だけ作る（優先度は参照の data/moves.ts：つぶらなひとみ +1） */
    const STAT_PRI = { swordsdance: 0, babydolleyes: 1, hypnosis: 0 };
    const mv = k => { if (k === 'protect') return { ...PROT, sid: 182 }; if (k in STAT_PRI) return { id: id(k), n: MD[id(k)][0], t: 'ノーマル', pow: 0, acc: 0, cls: 2, pri: STAT_PRI[k], tg: 0, minH: 1, maxH: 1, drain: 0, e: {} }; return mvObj(id(k)) };
    const out = { cond: [], battle: [], val: [] };
    /* ④覚えるポケモン：参照の learnsets で覚えるポケモンが、サイトでも覚える。かみなりのはどうはサイトの技の表に無い（覚えるポケモンが0匹） */
    for (const [k, nos] of Object.entries(FX.learners)) { if (k[0] === '_') continue;
      for (const no of nos) ok((lsOf(byNo[no]) || []).includes(id(k)), `覚える技：${byNo[no] && byNo[no].n} は ${k} を覚える（参照の learnsets）`) }
    ok(!Object.values(MDK).some(v => v.split('|')[0] === 'thunderclap'), 'かみなりのはどうはサイトの技の表に無い');
    ok(FX.learners._counts_in_champions_learnsets.thunderclap === 0, '参照でもかみなりのはどうを覚えるポケモンはいない');
    /* ①状態 */
    const base = byNo[143];
    for (const c of FX.cond) {
      const x = { ...c.ctx };
      if (x.d) x.d = mkMon(base, 'op', { ab: 'thick-fat', item: x.d.item !== undefined ? x.d.item : 'leftovers', moves: [mv('bodyslam')] });
      if (x.a) x.a = { ab: x.a.ab || null, status: x.a.status || null, p: { t: x.a.t || ['ノーマル'] }, hp: 1, max: 1 };
      const m = mv(c.m), cd = mvCond(m, Object.keys(c.ctx).length ? x : undefined), u = moveUsable(m, Object.keys(c.ctx).length ? x : undefined);
      out.cond.push({ m: c.m, ctx: c.ctx, state: cd.state, assume: cd.assume, ok: u.ok });
      ok(cd.state === c.state, `状態 ${c.m} ${JSON.stringify(c.ctx)}`, cd);
      if (c.assume) ok(cd.assume === c.assume, `見こみ ${c.m}`, cd);
      ok(u.ok === c.ok, `使えるか ${c.m} ${JSON.stringify(c.ctx)}`, u);
      /* unsupported と unmet を分ける（前の MFAIL は両方を「needs-condition」にしていた） */
      if (cd.state !== 'none') ok(['met', 'unmet', 'unknown', 'unsupported'].includes(cd.state) && cd.mechanics === 'main-series-assumed', '状態の形 ' + c.m, cd);
    }
    /* ②対戦の計算：相手は決めた技を選ぶ。乱数は固定（0.5＝命中・急所なし） */
    const sim = (t) => {
      const sr = Math.random, sa = aiChoose, sv = { me: B.me, op: B.op, plan: B.plan, weather: B.weather, turn: B.turn, se: B.se, hit: B.hit, log: B.log };
      const A = mkMon(byNo[t.atk.no], 'me', { ab: t.atk.ab || null, item: null, moves: t.atk.moves.map(mv), sp: [32, 32, 0, 0, 2, 0], up: 1, dn: 3 });
      const D = mkMon(byNo[t.def.no], 'op', { ab: 'thick-fat', item: t.def.item === undefined ? 'leftovers' : t.def.item, moves: t.def.moves.map(mv), sp: [32, 0, 32, 0, 2, 0], up: 2, dn: 3 });
      A.inTurn = 1; D.inTurn = 1;
      const res = [];
      try {
        Math.random = () => 0.5; aiChoose = (bb) => ({ b: bb, mv: D.moves[0], tg: A });
        B.me = { mons: [A], act: [0] }; B.op = { mons: [D], act: [0] }; B.weather = null; B.turn = 0; B.se = { me: 0, op: 0 };
        for (let i = 0; i < (t.turns || 1); i++) {
          A.prot = false; D.prot = false; A.lastProt = false; D.lastProt = false; D.hp = D.max; A.hp = A.max; D.fainted = false; A.fainted = false; A.flinch = false; D.flinch = false;
          B.plan = [{ b: A, mv: A.moves[0], tg: D }];
          if (t.def.idle) D.recharge = true;
          const lg = runTurn(); const L = (Array.isArray(lg) ? lg : B.log || []).join('\n');
          const mine = L.split('\n'); const at = mine.findIndex(l => l.includes(A.moves[0].n));
          const ia = mine.findIndex(l => l.includes(`<b>${A.moves[0].n}</b>`)), id2 = mine.findIndex(l => l.includes(`<b>${D.moves[0].n}</b>`) || l.includes('まもりの かまえ'));
          res.push({ fail: at >= 0 && /うまく 決まらなかった/.test(mine[at + 1] || ''), hit: D.hp < D.max, spent: !!(A.spent && Object.keys(A.spent).length), first: ia < 0 ? 'def' : id2 < 0 || ia < id2 ? 'atk' : 'def', log: L.slice(0, 300) });
        }
      } finally { Math.random = sr; aiChoose = sa; Object.assign(B, sv) }
      return res };
    for (const t of FX.battle) {
      const r = sim(t), exp = Array.isArray(t.fail) ? t.fail : [t.fail];
      out.battle.push({ id: t.id, fail: r.map(x => x.fail), log: r.map(x => x.log) });
      ok(r.length === exp.length && r.every((x, i) => x.fail === exp[i]), '対戦の計算 ' + t.id, r.map(x => ({ fail: x.fail, log: x.log })));
      /* もえつきる：当たったときだけタイプを失う（まもられたら次も出せる）。2026/12/04 */
      if (t.spent !== undefined) ok(r[r.length - 1].spent === t.spent, '対戦の計算：もえつきるでタイプを失う印 ' + t.id, r.map(x => ({ spent: x.spent, log: x.log })));
    }
    /* ⑥ 2026/12/04 P0：行動の順は実際の優先度（はやてのつばさ）。はやてがえしの成否と同じ effPri を使う */
    {
      const E = FX.est.order, a0 = { ...E.atk };
      const o1 = sim({ atk: a0, def: E.def })[0], o2 = sim({ atk: { ...a0, ab: null }, def: E.def })[0];
      out.order = { gale: o1.first, none: o2.first };
      ok(o1.first === E.first && o2.first === E.noAbFirst, '行動の順：はやてのつばさ（HP満タン）のブレイブバードは遅くても先、特性なしなら速い相手が先', out.order);
    }
    /* ⑦ estHit：1回だけ成功する技のくり返し（2回目からはくり返し使える技・もえつきるのあとはタイプ一致を失う） */
    {
      const E = FX.est.burnup, A = mkMon(byNo[E.atk], 'me', { ab: 'blaze', item: null, moves: E.moves.map(mv), sp: [2, 0, 0, 32, 0, 32], up: 3, dn: 1 });
      const D = mkMon(byNo[E.def], 'op', { ab: 'immunity', item: 'leftovers', moves: [mv('bodyslam')], sp: [32, 0, 32, 0, 2, 0], up: 2, dn: 3 });
      const h = estHit(A, D), ft = A.moves.find(m => mkey(m) === 'flamethrower');
      const withStab = bhits(A, ft, D, {}).total / D.max * 100;
      out.est = { mv: h.mv && mkey(h.mv), once: !!h.once, next: h.next && mkey(h.next.mv), seq: h.seq && h.seq.slice(0, 2).map(v => +v.toFixed(2)), withStab: +withStab.toFixed(2), name: estMvName(h), two: +estTwo(h).toFixed(2) };
      ok(mkey(h.mv) === 'burnup' && h.once && h.next && mkey(h.next.mv) === 'flamethrower', 'estHit：もえつきるは1回目だけ、2回目からはかえんほうしゃ', out.est);
      ok(h.seq && h.seq[0] === h.pct && withStab / h.seq[1] >= E.stabRatio[0] && withStab / h.seq[1] <= E.stabRatio[1], 'estHit：もえつきるのあとはほのおタイプがなく、かえんほうしゃのタイプ一致1.5倍が消える', out.est);
      ok(A.p.t.includes('ほのお'), 'estHit のあと、ポケモンのタイプは元のまま（一時的に変えて戻す）', A.p.t);
      ok(!!h.seq && Math.abs(estTwo(h) - (h.seq[0] + h.seq[1])) < 1e-9 && estTwo({ pct: 30, mv: ft }) === 60, 'estTwo：2回の合計', out.est);
      ok(/^もえつきる（1回目だけ。2回目からはかえんほうしゃ 最大\d+%）$/.test(estMvName(h)), '画面の技の名前は数えた技どおり', out.est.name);
      /* 倒すまでの回数は seq で数える（1回目もえつきる・2回目からかえんほうしゃ） */
      let s = 0, n = 0; const sq = h.seq || [h.pct, h.pct]; while (n < 9 && s < 100) { s += n === 0 ? sq[0] : sq[1]; n++ }
      ok(duTurns(h.pct, h, A, D) === n, '1対1の回数：もえつきるを何回も使える数にしない', [duTurns(h.pct, h, A, D), n]);
      const F = FX.est.fakeOnly, A2 = mkMon(byNo[F.atk], 'me', { ab: 'thick-fat', item: null, moves: [mv('fakeout')], sp: [32, 32, 0, 0, 2, 0], up: 1, dn: 3 });
      const D2 = mkMon(byNo[F.def], 'op', { ab: 'cursed-body', item: null, moves: [mv('shadowball')], sp: [2, 0, 0, 32, 0, 32], up: 3, dn: 1 });
      /* ねこだましはゴーストに効かない → 使える技なし。ノーマルの相手で確かめる */
      const D3 = mkMon(byNo[143], 'op', { ab: 'immunity', item: null, moves: [mv('bodyslam')], sp: [32, 0, 32, 0, 2, 0], up: 2, dn: 3 });
      const h2 = estHit(A2, D3);
      out.fake = { once: !!h2.once, seq: h2.seq, name: estMvName(h2), ghost: estHit(A2, D2).mv };
      ok(h2.once && !!h2.seq && h2.seq[1] === 0 && /くり返し使える攻撃技がない/.test(estMvName(h2)) && duTurns(h2.pct, h2, A2, D3) === 9, 'ねこだましだけの型は、2回目から削れない', out.fake);
    }
    /* ⑧ 先に動く手段として数えるか（パーティのチェック・構築の診断・戦術メモ・崩し方） */
    for (const [k, ab, want] of FX.est.prioKind) { const got = prioAtkKind(id(k), ab); ok(got === want, `先制技の種類 ${k} ${ab || ''}`, got) }
    {
      const K = P.find(p => p.n === 'ドドゲザン');
      const bd = bdMon({ no: K.no, set: { ab: { k: 'defiant', n: '' }, it: null, mv: [id('suckerpunch'), id('ironhead')].map(i => ({ id: i, n: mName(i) })) } });
      out.bd = { prio: bd.prio, prioC: bd.prioC };
      ok(bd.prio === false && bd.prioC.length === 1 && /ふいうち（相手が攻撃技を選んだときだけ成功）/.test(bd.prioC[0]), '構築の診断：ふいうちだけでは「先制技がある」に数えず、条件を書く', out.bd);
    }
    /* ③-1 1対1の診断：ふいうちだけで勝てる相手には、ふつうの判定では勝ちに数えず、条件つきの説明を付ける。
       ドドゲザン（ふいうち・アイアンヘッド）対 ゲンガー（シャドーボール）：ゲンガーが速い。ふいうちが決まれば先に倒せる */
    {
      const K = P.find(p => p.n === 'ドドゲザン'), G = byNo[94];
      const a = mkMon(K, 'me', { ab: 'defiant', item: null, moves: [mv('suckerpunch'), mv('ironhead')], sp: [2, 32, 0, 0, 0, 32], up: 1, dn: 3 });
      const o = mkMon(G, 'op', { ab: 'cursed-body', item: null, moves: [mv('shadowball')], sp: [2, 0, 0, 32, 0, 32], up: 3, dn: 1 });
      const r = dgMatch0(a, o);
      const o2 = mkMon(G, 'op', { ab: 'cursed-body', item: null, moves: [mv('hypnosis')], sp: [2, 0, 0, 32, 0, 32], up: 3, dn: 1 });
      const r2 = dgMatch0(a, o2);
      out.dg = { k: r.k, condAlt: r.condAlt || null, why0: r.why[0], me: r.me && r.me.mvn, pr: r.pr && r.pr.mvn, k2: r2.k, me2: r2.me && r2.me.mvn, pr2: r2.pr && r2.pr.mvn };
      ok(!(r.me && /ふいうち/.test(r.me.mvn)) && !(r.pr && /ふいうち/.test(r.pr.mvn)), 'ふつうの判定でふいうちを頼れる技に選ばない', out.dg);
      ok(r.condAlt && /ふいうち/.test(r.condAlt.mvn) && DG_K[r.condAlt.k].r > r.r, 'ふいうちで良くなる結果は条件つきの説明に入る', out.dg);
      ok(/まもる・変化技・交代/.test(r.why[0]), '理由に「失敗する場合」を書く', r.why[0]);
      ok(!r2.condAlt, '相手が攻撃技を持たない（変化技だけ）なら、ふいうちの条件つきの説明も出さない', out.dg);
      /* 相手のふいうちは、こちらが攻撃するなら成功する（相手の側は今までどおり数える） */
      const r3 = dgMatch0(o, a);
      out.dg.opp = { opMv: r3.op && r3.op.mvn, opPrio: !!(r3.op && /ふいうち/.test(r3.op.mvn)) };
      ok(r3.op && /ふいうち|アイアンヘッド/.test(r3.op.mvn), '相手のいちばん頼れる技は計算される', out.dg.opp);
      /* ③-2 1対1（duel）の先制技のとどめ：相手が変化技だけなら、ふいうちを先制技として数えない */
      ok(duPrio(a, o2, { none: true }) === 0, 'duel：相手が攻撃しないなら、ふいうちは先制技のとどめにならない');
      ok(duPrio(a, o, { mv: o.moves[0], pri: 0, status: false, first: 1 }) > 0, 'duel：相手が攻撃するなら、ふいうちは先制技のとどめになる');
    }
    /* ③-3 改善案の候補：先制技の +40 は、いつでも成功する先制技だけ。条件がサイトで扱えない技は理由つきで外す */
    {
      const K = P.find(p => p.n === 'ドドゲザン'), use = impUsePct(K.no, null), all = (lsOf(K) || []);
      /* 入れかえる技の枠：使用データで使われていない攻撃技（使われている技は入れかえ先にしない決まり＝IMP_USED） */
      const filler = all.find(i => MV[i] && mvObj(i).pow > 0 && !(mvObj(i).pri > 0) && !(use[i] > 0) && !IMP_KEEP.has(MD[i][3]) && !MCOND_ATK[MD[i][3]]);
      const entries = [{ no: K.no, set: { ab: { k: 'defiant', n: ABN['defiant'] }, it: null, mv: [filler, id('swordsdance'), 182].map(i => ({ id: i, n: mName(i) })), sp: [2, 32, 0, 0, 0, 32], up: 1, dn: 3 } }];
      const MC = impMoveCands({ rows: [] }, entries, 0, [], 1);
      out.imp = { filler: MD[filler][3], slot: MC.slot && MD[MC.slot.m.id][3], cands: MC.cands.map(c => [MD[c.id][3], Math.round(c.v), c.cond]), ex: MC.excluded.map(e => [MD[e.id][3], e.why, e.state || '']) };
      ok(!!MC.slot && MC.cands.length > 0, '改善案の技の候補が作られる', out.imp);
      /* 点の式（62-improve.js）：威力×命中×タイプ一致×物理/特殊×（弱点の数）＋ いつでも成功する先制技だけ +40 */
      const want = c => { const m = c.m, stab = K.t.includes(m.t) ? 1.5 : 1, cl = m.cls === 0 ? 1 : .45; return m.pow * Math.min(100, m.acc || 100) / 100 * stab * cl + (m.pri > 0 && !MCOND_ATK[MD[c.id][3]] ? 40 : 0) };
      MC.cands.forEach(c => ok(Math.abs(c.v - want(c)) < 1e-9, '候補の点（条件つきの先制技に +40 を付けない） ' + MD[c.id][3], [c.v, want(c)]));
      ok(MC.cands.some(c => c.cond === 'tgt-attack'), 'ふいうちは候補に残る（条件つきとして）', out.imp);
      ok(MC.cands.every(c => !c.cond || c.cond === mvCond(c.m, { a: { p: K } }).cond), '候補の条件の種類', out.imp);
    }
    /* ⑤型の検証 */
    for (const v of FX.validator) {
      const r = bcCheck({ no: v.no, form: v.no, ab: v.ab, item: v.item, moves: v.moves.map(id), sp: v.nosp ? undefined : [2, 32, 0, 0, 0, 32], up: v.up, dn: v.dn, fmt: 'single' });
      const codes = r.map(x => x.c);
      out.val.push({ id: v.id, codes });
      for (const c of v.has) ok(codes.includes(c), `型の検証 ${v.id} に ${c}`, codes);
      for (const c of v.not || []) ok(!codes.includes(c), `型の検証 ${v.id} に ${c} が出ない`, codes);
    }
    ok(byNo[25].n === 'ピカチュウ' && byNo[26].n === 'ライチュウ', 'でんきだまの判定に使う名前');
    return { fails, out } }, FX);
  await pg.close();
  if (errs.length) R.fails.push('pageerror: ' + errs.slice(0, 3).join(' | '));
  return R;
}

const dist = path.join(root, 'dist/index.html');
const R = await run(dist);
if (DUMP) console.log(JSON.stringify(R.out, null, 1));
let failed = R.fails.length;
R.fails.forEach(f => console.error('NG', f));
const n0 = FX.cond.length + FX.battle.length + FX.validator.length;

/* 変異：直したところを1つずつ元に戻すと、このテストが落ちる */
const MUT = [
  ['ふいうちの条件（相手が変化技なら失敗）', "if(t.none||t.status)return r('unmet',wy);", "if(false)return r('unmet',wy);"],
  ['相手が先に動いたら失敗', "acted=t.pri>mp?true:t.pri<mp?false:t.first>0?true:t.first<0?false:null", "acted=false"],
  ['対戦の計算：はやてがえしは変化技の先制技では失敗', "status:!!ta.mv.prot||ta.mv.cls===2,acted:!!ta.done", "status:!!ta.mv.prot,acted:!!ta.done"],
  ['ポルターガイスト：持ち物が無いと分かっていても成功にする', "if(d&&x.itemKnown)return r('unmet','needs-target-item');", ""],
  ['きあいパンチを「いつも失敗」に戻す', "if(c==='not-hit'){if(x.hit!=null)return x.hit?r('unmet','lost-focus'):r('met');", "if(c==='not-hit'){"],
  ['もえつきるの2回目', "if(didHit&&a.ownType)(b.spent=b.spent||{})[a.ownType]=1;", ""],
  ['もえつきる：外れても・まもられてもタイプを失う', "if(didHit&&a.ownType)", "if(a.ownType)"],
  ['行動の順を技の優先度の数字に戻す', "a.pri=a.mv?effPri(a.b,a.mv):0", "a.pri=a.mv?a.mv.pri:0"],
  ['estHit：1回だけの技を何回も使える数にする', "if(best.mv&&MONCE.has(mkey(best.mv))){", "if(false){"],
  ['estHit：もえつきるのあともタイプ一致のまま', "if(own&&a.p&&a.p.t&&a.p.t.includes(own)){", "if(false){"],
  ['estTwo を1回のダメージの2倍に戻す', "h.once&&h.seq?h.seq[0]+h.seq[1]:h.pct*2", "h.pct*2"],
  ['技の名前に2回目からの技を書かない', "if(h.once)s+=`（1回目だけ。", "if(false)s+=`（1回目だけ。"],
  ['条件つきの先制技を、いつでも成功する先制技にする', "if(i.pri>0)return MCOND_ATK[k]?'cond':'sure';", "if(i.pri>0)return 'sure';"],
  ['はやてのつばさを先制技に数えない', "return ab==='gale-wings'&&i.t==='ひこう'?'cond':null};", "return null};"],
  ['構築の診断：条件つきの先制技も「先制技がある」に数える', "prio:info.some(z=>prioAtkKind(z.id,ab)==='sure')", "prio:info.some(z=>!!prioAtkKind(z.id,ab))"],
  ['診断でふいうちを確実な技にする', "const meS=dgBest(a,o,{sure:true})", "const meS=dgBest(a,o,{})"],
  ['duel で相手の技選びを見ない', "!moveUsable(mv,{a,d,turn:'first',target:t}).ok", "!moveUsable(mv,{a,d,turn:'first'}).ok"],
  ['改善案の +40 を条件つきの技にも付ける', "(m.pri>0&&cd.state==='none'?40:0)", "(m.pri>0?40:0)"],
  ['だまと特性の組み合わせを前の広い一覧に戻す', "flameorb:['flare-boost','guts','quick-feet','marvel-scale']}", "flameorb:['flare-boost','guts','quick-feet','marvel-scale','magic-guard','toxic-chain']}"],
  ['だまの効かない特性を見ない', "if(blk&&!BC_ORB_BLOCK", "if(false&&!BC_ORB_BLOCK"],
  ['どくぼうそうにかえんだまを許す', "if(kind==='psn')return works('toxicorb')?'toxicorb':null;", "if(kind==='psn')return it?it:null;"],
  ['種類だけの持ち物を見ない', "const bcItemUserOk=(it,base)=>", "const bcItemUserOk=(it,base)=>true||"],
  ['性格を前のゆるい確かめに戻す', "const natOk=v=>Number.isInteger(v)&&", "const natOk=v=>v<=5&&v!==0||"],
  ['能力ポイントが無い型の性格を見ない', "if(!natOk(up)||!natOk(dn)", "if(sp&&!natOk(up)||sp&&!natOk(dn)"],
];
/* サイトの計算は dist/assets/app.<番号>.js にある。変異は別の名前の js と、それを読む別の html に書く（元のファイルは変えない） */
const html = fs.readFileSync(dist, 'utf8'), appRef = html.match(/src="(assets\/app\.[0-9a-f]+\.js)"/)[1];
const js = fs.readFileSync(path.join(root, 'dist', appRef), 'utf8');
let mutCaught = 0, k = 0;
for (const [name, from, to] of MUT) {
  const cnt = js.split(from).length - 1;
  if (cnt !== 1) { console.error(`NG 変異「${name}」の元の文が ${cnt} か所（1か所のはず）`); failed++; continue }
  const tag = `_mut_${k++}_${process.pid}`, jf = path.join(root, 'dist/assets', tag + '.js'), hf = path.join(root, 'dist', tag + '.html');
  fs.writeFileSync(jf, js.replace(from, to)); fs.writeFileSync(hf, html.replace(appRef, `assets/${tag}.js`));
  try { let M; try { M = await run(hf) } catch (e) { M = { fails: ['crash: ' + e.message.split('\n')[0]] } } if (M.fails.length) mutCaught++; else { console.error(`NG 変異「${name}」を見つけられない`); failed++ } }
  finally { fs.rmSync(jf, { force: true }); fs.rmSync(hf, { force: true }) }
}
await b.close();
console.log(`conditional-attacks: ${failed ? 'NG' : 'OK'}（固定の場面 ${n0}件・確かめ ${R.fails.length}件失敗・変異 ${mutCaught}/${MUT.length} を検出）`);
process.exit(failed ? 1 : 0);
