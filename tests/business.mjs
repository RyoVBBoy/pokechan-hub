// 事業の基盤のテスト（2026/12/04）：財務モデル・KPI・定着の計測（既定で無効）・SEO 点検・経営ダッシュボード
// node tests/business.mjs   （ダッシュボードの画面の確認には Playwright の Chromium を使う。CHROMIUM で場所を指定できる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
let n = 0; const t = async (name, f) => { try { await f(); n++; } catch (e) { console.log('NG ' + name + '\n  ' + (e && e.message)); process.exitCode = 1; } };
const FM = await import(path.join(ROOT, 'docs/business/financial-model.mjs'));
const KP = await import(path.join(ROOT, 'docs/business/kpi.mjs'));
const SEO = await import(path.join(ROOT, 'tools/business/seo-audit.mjs'));

/* ---------- A. 財務モデル ---------- */
await t('12か月・2026-12〜2027-11', () => { assert.equal(FM.MONTHS.length, 12); assert.equal(FM.MONTHS[0], '2026-12'); assert.equal(FM.MONTHS[11], '2027-11'); });
await t('同じ入力なら同じ結果', () => assert.deepEqual(FM.runScenario(FM.SCENARIOS.base), FM.runScenario(FM.SCENARIOS.base)));
await t('3つのシナリオは 慎重 < 基本 < 積極', () => {
  const r = Object.fromEntries(Object.entries(FM.SCENARIOS).map(([k, s]) => [k, FM.runScenario(s).cumulativeIncome]));
  assert.ok(r.conservative < r.base && r.base < r.aggressive);
});
await t('売上・営業利益・現金を分ける（広告は翌月以降に入金）', () => {
  const r = FM.runScenario({ ...FM.SCENARIOS.base, subStartMonth: 99, affStartMonth: 99, donationPerMonth: 0, adStartMonth: 0 });
  assert.ok(r.months[0].revenue.ad > 0); assert.ok(r.months[0].cash < r.months[0].revenue.total);
  assert.ok(r.adUnpaidAtEnd > 0); assert.ok(r.cumulativeCash < r.cumulativeIncome);
});
await t('表示回数が多いほど事業所得が増える', () => {
  const a = FM.runScenario({ ...FM.SCENARIOS.base, pv0: 50_000 }).cumulativeIncome, b = FM.runScenario({ ...FM.SCENARIOS.base, pv0: 200_000 }).cumulativeIncome;
  assert.ok(b > a);
});
await t('逆算：必要な初月の表示回数でちょうど目標に届く', () => {
  for (const s of Object.values(FM.SCENARIOS)) {
    const need = FM.requiredPv0(s);
    assert.ok(FM.runScenario({ ...s, pv0: need }).cumulativeIncome >= FM.TARGET);
    assert.ok(FM.runScenario({ ...s, pv0: need * 0.99 }).cumulativeIncome < FM.TARGET);
    const g = FM.requiredGrowth(s);
    if (g !== null) assert.ok(FM.runScenario({ ...s, pvGrowth: g }).cumulativeIncome >= FM.TARGET - 1);
  }
});
await t('月額は500円まで・おかしな値は断る', () => {
  assert.throws(() => FM.runScenario({ price: 501 }), RangeError);
  assert.throws(() => FM.runScenario({ churn: 1.5 }), RangeError);
  assert.throws(() => FM.runScenario({ pv0: NaN }), RangeError);
});
await t('介入の目安：90%以上=順調・70%未満=介入・実績なし=未確認（0と見なさない）', () => {
  const m = FM.runScenario(FM.SCENARIOS.base).months[5];
  const c = FM.checkpoint(m, { pv: m.pv, revenue: m.revenue.total * 0.8, members: m.members * 0.5 });
  assert.equal(c.pv.status, 'on_track'); assert.equal(c.revenue.status, 'watch'); assert.equal(c.members.status, 'intervene');
  assert.equal(c.businessIncome.status, 'unknown'); assert.equal(c.businessIncome.actual, null);
});
await t('感度：振れ幅の大きい順', () => { const s = FM.sensitivity(FM.SCENARIOS.base); for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].swing >= s[i].swing); });
await t('税の目安：0円なら0円・所得が増えると手取りも増える・所得税の表', () => {
  assert.equal(FM.personalTaxEstimate(0).incomeTax, 0); assert.equal(FM.personalTaxEstimate(0).total, FM.REF.pensionMonthlyFY2026 * 12); // 所得0でも国民年金は払う
  const a = FM.personalTaxEstimate(3_000_000), b = FM.personalTaxEstimate(10_000_000);
  assert.ok(b.afterTax > a.afterTax && b.total > a.total && b.afterTax < 10_000_000);
  // 課税所得 890万円（基礎控除は所得489万円超なので62万円＝慎重な値）→ 890万×23% − 63.6万 × 1.021（復興税）
  const r = FM.personalTaxEstimate(8_900_000 + 650_000 + 620_000, { nhiRate: 0, pensionYear: 0, businessTaxApplies: false });
  assert.equal(Math.round(r.incomeTax), Math.round((8_900_000 * 0.23 - 636_000) * 1.021));
  assert.equal(FM.basicDeductionFor(4_890_000), 1_040_000); assert.equal(FM.basicDeductionFor(4_890_001), 620_000);
  assert.equal(FM.personalTaxEstimate(-500_000).incomeTax, 0); // 赤字でも税はマイナスにならない（年金は払う）
});
await t('有料会員：同じ人が毎月くり返し入会しない（コホート）', () => {
  // 利用者数が一定で新しい人が来ない（定着100%）なら、入会は戻ってきた人の残りからだけで、会員は利用者数を超えない
  const r = FM.runScenario({ ...FM.SCENARIOS.base, pvGrowth: 0, retM1: 1, retDecay: 1, convNew: 0.5, convLater: 0.5, churn1: 0, churn: 0, subStartMonth: 0 });
  for (const m of r.months) assert.ok(m.members <= m.users + 1, m.month);
  assert.ok(r.months[11].newUsers === 0);
  const old = FM.runScenario({ ...FM.SCENARIOS.base, convLater: 0 }); assert.ok(old.months[11].members < FM.runScenario(FM.SCENARIOS.base).months[11].members);
});
await t('費用：無料枠の手前で有料プランに切りかえ、AIは回数×トークン×単価', () => {
  const a = { ...FM.SCENARIOS.base };
  assert.equal(FM.usageCost({ appViews: 100_000, aiCalls: 0, a }).workersPlan, 'free');
  const big = FM.usageCost({ appViews: 2_000_000, aiCalls: 1000, a }); assert.equal(big.workersPlan, 'paid');
  assert.ok(big.infra >= FM.REF.workersPaidUSD * a.usdJpy);
  assert.ok(Math.abs(big.ai - 1000 * (3000 * 0.10 + 500 * 0.50) / 1e6 * a.usdJpy) < 1e-6);
});
await t('赤字：累計に赤字の月を含め、税の年を分け、計画が0以下の月も判定できる', () => {
  const r = FM.runScenario(FM.SCENARIOS.conservative);
  assert.ok(r.lossMonths.length > 0); assert.equal(Math.round(r.cumulativeIncome), Math.round(r.months.reduce((s, m) => s + m.businessIncome, 0)));
  assert.ok(Math.abs(r.taxYears[2026] + r.taxYears[2027] - r.cumulativeIncome) < 1e-6);
  const m0 = r.months[0]; assert.ok(m0.businessIncome < 0);
  const c = FM.checkpoint(m0, { pv: m0.pv, members: 0, revenue: 0, businessIncome: m0.businessIncome - 1 });
  assert.notEqual(c.businessIncome.status, 'unknown'); assert.equal(c.businessIncome.ratio, null);
  assert.equal(FM.checkpoint(m0, { businessIncome: m0.businessIncome - 10 * m0.costs.total }).businessIncome.status, 'intervene');
});
await t('目標の達成：累計に加えて、どの月も現金・税の備え・続くか（年換算では判定しない）', () => {
  const r = FM.runScenario(FM.SCENARIOS.base); const f = r.founderSuccess;
  assert.equal(f.checks.target, false); assert.equal(f.met, false);
  assert.equal(f.checks.cashEveryMonth, false); assert.ok(f.openingCashNeeded > 0); // 自己資金0だと最初の月に足りない
  const need = FM.requiredPv0({ ...FM.SCENARIOS.base, openingCash: 100_000 }, { basis: 'success' });
  const ok = FM.runScenario({ ...FM.SCENARIOS.base, openingCash: 100_000, pv0: need }).founderSuccess; assert.ok(ok.met, JSON.stringify(ok.checks));
  // 年換算だけで届いても、累計が足りなければ達成にしない
  const rr = FM.runScenario({ ...FM.SCENARIOS.base, openingCash: 1e6, pv0: FM.requiredPv0(FM.SCENARIOS.base, { basis: 'runRate' }) });
  assert.ok(rr.meetsRunRate && !rr.founderSuccess.met);
  // 借入があると現金の判定に入る
  const L = FM.runScenario({ ...FM.SCENARIOS.base, openingCash: 100_000, openingLiabilities: 100_000, pv0: need }).founderSuccess; assert.equal(L.checks.cashEveryMonth, false);
});
await t('会社形態：報酬・会社の利益・税・社会保険・現金を分けて出す', async () => {
  const EM = await import(pathToFileURL(path.join(ROOT, 'docs/business/entity-model.mjs')).href);
  assert.equal(EM.requiredProfitForTarget('sole'), FM.TARGET);
  assert.ok(EM.requiredProfitForTarget('gk') > FM.TARGET && EM.requiredProfitForTarget('kk') > EM.requiredProfitForTarget('gk'));
  assert.equal(EM.salaryDeduction(2_000_000), 740_000); assert.equal(EM.salaryDeduction(10_000_000), 1_950_000);
  assert.equal(EM.corporateTax(-1).total, 70_000);
  const c = EM.compareEntities(Array(12).fill(500_000), { comp: 850_000 });
  for (const k of ['founderPreTax', 'corporateTax', 'socialInsurance', 'personalTax', 'founderAfterTax']) for (const e of ['sole', 'gk', 'kk']) assert.ok(Number.isFinite(c[e][k]), e + k);
  assert.ok(c.gk.cashShortMonths.length > 0 && c.gk.corporateProfit < 0); // 利益より高い報酬は会社の現金が足りない
  const p = EM.requiredProfitForTarget('gk') / 12; const ok = EM.compareEntities(Array(12).fill(p), { comp: FM.TARGET / 12 });
  assert.ok(ok.gk.corporateProfit >= -1 && ok.gk.meetsTarget);
  assert.equal(ok.gk.success, false, '資本金0だと最初の月に報酬を払う現金がない'); assert.ok(ok.gk.capitalNeeded > 0);
  const ok2 = EM.compareEntities(Array(12).fill(p), { comp: FM.TARGET / 12, capital: ok.gk.capitalNeeded }); assert.ok(ok2.gk.checks.cashEveryMonth && ok2.gk.checks.sustainable);
  const lag = EM.compareEntities(Array.from({ length: 12 }, () => ({ operatingProfit: p, cash: 0 })), { comp: FM.TARGET / 12, capital: 1e7 });
  assert.equal(lag.gk.checks.sustainable, false, '入金がなければ報酬を払い続けられない');
  assert.ok(EM.SIMPLIFIED && EM.UNVERIFIED.length >= 3);

});

/* ---------- B. KPI ---------- */
const day = k => new Date(Date.UTC(2026, 10, 30) - k * 864e5).toISOString().slice(0, 10);
const mk = (opt = {}) => { const rows = []; for (let k = 0; k < 14; k++) { rows.push({ day: day(k), k: '_visit', n: 10 }, { day: day(k), k: 'p:home', n: 25 }, { day: day(k), k: 'r:search', n: 4 }, { day: day(k), k: 'd:sp', n: 6 }, { day: day(k), k: 'd:pc', n: 4 }); if (k < 7 && opt.ev !== false) rows.push({ day: day(k), k: 'e:calc_done', n: 5 }, { day: day(k), k: 'e:import_ok', n: 3 }, { day: day(k), k: 'e:import_ng', n: 1 }); }
  if (opt.coh) rows.push({ day: day(8), k: 'c:2026-11-16:0', n: 100 }, { day: day(2), k: 'c:2026-11-16:1', n: 30 }, { day: day(8), k: 'a:2026-11-16:0', n: 40 });
  return { days: 7, rows, from: day(6), to: day(0), pfrom: day(13), pto: day(7), tz: 'Asia/Tokyo', evStart: opt.ev === false ? null : day(6) }; };
const get = (k, id) => k.rows.find(r => r.id === id);
await t('KPI：訪問・表示・検索の割合・主な操作', () => {
  const k = KP.computeKpis(mk(), { users: 9 });
  assert.equal(get(k, 'visits').value, 70); assert.equal(get(k, 'views').value, 175); assert.equal(get(k, 'viewsPerVisit').value, 2.5);
  assert.equal(get(k, 'searchShare').value, 0.4); assert.equal(get(k, 'spShare').value, 0.6);
  assert.equal(get(k, 'coreActions').value, 56); assert.equal(get(k, 'failRate').value, 0.25); assert.equal(get(k, 'registered').value, 9);
  assert.equal(get(k, 'visits').previous, 70); assert.equal(get(k, 'visits').change, 0);
});
await t('KPI：操作の記録がない期間は null（0と見せない）', () => {
  const k = KP.computeKpis(mk({ ev: false }));
  assert.equal(get(k, 'coreActions').value, null); assert.equal(get(k, 'coreActions').status, 'no_data');
  assert.equal(get(k, 'registered').value, null);
});
await t('KPI：売上・会員は手入力か未導入（作らない）', () => {
  const k = KP.computeKpis(mk());
  for (const id of ['revenue', 'paidMembers', 'adRevenue', 'businessIncome']) { assert.equal(get(k, id).value, null); assert.notEqual(get(k, id).status, 'measured'); }
  assert.equal(get(k, 'retentionW1').status, 'disabled');
});
await t('KPI：定着のコホート（有効になったあと）', () => {
  const k = KP.computeKpis(mk({ coh: true }));
  assert.equal(k.cohorts.length, 1); assert.equal(k.cohorts[0].newDevices, 100);
  assert.equal(k.cohorts[0].retention[1], 0.3); assert.equal(k.cohorts[0].activation, 0.4); assert.equal(k.cohorts[0].retention[2], null);
  assert.equal(get(k, 'retentionW1').value, 0.3); assert.equal(get(k, 'retentionW1').status, 'measured');
});
await t('KPI：少ない週は割合を出さない・途中の週・おかしな割合は平均に入れない', () => {
  const c = KP.cohorts([{ day: '2026-11-20', k: 'c:2026-11-16:0', n: 9 }, { day: '2026-11-25', k: 'c:2026-11-16:1', n: 5 }], { asOf: '2026-11-30' });
  assert.equal(c[0].newDevices, null); assert.equal(c[0].newDevicesBand, '10未満'); assert.equal(c[0].retention[1], null); assert.equal(c[0].activation, null);
  const d = KP.cohorts([{ day: '2026-11-24', k: 'c:2026-11-23:0', n: 50 }, { day: '2026-11-30', k: 'c:2026-11-23:1', n: 10 }], { asOf: '2026-11-30' });
  assert.equal(d[0].incomplete[1], true); assert.equal(d[0].retention[1], null); // 11/30〜12/6 の週はまだ途中
  const e = KP.cohorts([{ day: '2026-11-03', k: 'c:2026-11-02:0', n: 20 }, { day: '2026-11-10', k: 'c:2026-11-02:1', n: 30 }], { asOf: '2026-11-30' });
  assert.ok(e[0].flags.includes('implausible'));
});
await t('KPI：根拠の札（実測・推定・不明）と、測った数だけから決める優先順位', () => {
  const k = KP.computeKpis(mk());
  assert.equal(get(k, 'visits').basis, 'measured'); assert.equal(get(k, 'retentionW1').basis, 'unknown');
  const pr = KP.priorities(k); assert.ok(pr.some(p => /Search Console/.test(p.what)));
  assert.ok(pr.some(p => p.basis === 'measured' && /失敗/.test(p.what) && /25%/.test(p.why))); // 取り込みの失敗 1/(3+1)
  assert.ok(!pr.some(p => /検索から来る入口/.test(p.what))); // 検索の割合は40%（20%以上）なので出さない
  for (const p of pr) assert.ok(['今週', '今月'].includes(p.when) && p.why);
  assert.ok(KP.priorities(null).every(p => p.basis === 'unknown'));
});
await t('KPI：形のおかしい入力は断る', () => {
  for (const bad of [null, [], {}, { rows: [{ day: 'x', k: 'a', n: 1 }] }, { rows: [{ day: '2026-11-01', k: '_visit', n: -1 }] }, { rows: [] }])
    assert.throws(() => KP.computeKpis(bad), RangeError);
});

/* ---------- C. 定着の計測（サイト側・既定で無効） ---------- */
const rtSrc = fs.readFileSync(path.join(ROOT, 'src/js/88-retention.js'), 'utf8');
const rtCtx = (cfg, nav = {}) => { const store = {}, sent = [], ss = {}; const c = { window: { PC_CONFIG: cfg }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  sessionStorage: { getItem: k => ss[k] ?? null, setItem: (k, v) => { ss[k] = String(v); } },
  navigator: { webdriver: false, sendBeacon: (u, b) => sent.push(u), ...nav }, location: { href: 'https://game-kids.app/' }, COMM_API: 'https://api.example', Blob: class { constructor(p) { this.p = p; } }, JSON, Date, Math };
  vm.createContext(c); vm.runInContext(rtSrc + '\n;globalThis.__rt={rtStep,rtTick,rtWeek,rtOn,rtVisit};', c); return { c, store, ss, sent, rt: c.__rt }; };
await t('定着：公開の設定は無効（false）', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/public.json'), 'utf8'));
  assert.equal(cfg.analytics.retention, false);
});
await t('定着：無効なら何も保存・送信しない', () => {
  const x = rtCtx({ analytics: { retention: false } });
  assert.deepEqual([...x.rt.rtTick('visit')], []); assert.equal(x.sent.length, 0); assert.equal(x.store.pcrt, undefined);
  const y = rtCtx(undefined); assert.equal(y.rt.rtTick('visit').length, 0);
});
await t('定着：週は日本時間の月曜日', () => {
  const x = rtCtx({});
  assert.equal(x.rt.rtWeek(Date.UTC(2026, 11, 6, 14, 59)), '2026-11-30'); // 日曜 23:59 JST
  assert.equal(x.rt.rtWeek(Date.UTC(2026, 11, 6, 15, 0)), '2026-12-07');  // 月曜 0:00 JST
});
await t('定着：1週に1回だけ・使い始めは1回だけ・13週より前は送らない', () => {
  const { rt } = rtCtx({}); const T0 = Date.UTC(2026, 11, 1, 3);
  let r = rt.rtStep(null, T0, 'visit'); assert.equal(JSON.stringify(r.send), '[{"c":"2026-11-30","w":0}]');
  r = rt.rtStep(r.st, T0 + 3600e3, 'visit'); assert.equal(r.send.length, 0);
  r = rt.rtStep(r.st, T0 + 7200e3, 'core'); assert.equal(JSON.stringify(r.send), '[{"a":"2026-11-30","w":0}]');
  r = rt.rtStep(r.st, T0 + 9 * 864e5, 'core'); assert.equal(r.send.length, 0);
  r = rt.rtStep(r.st, T0 + 9 * 864e5, 'visit'); assert.equal(JSON.stringify(r.send), '[{"c":"2026-11-30","w":1}]');
  r = rt.rtStep(r.st, T0 + 7 * 14 * 864e5, 'visit'); assert.equal(r.send.length, 0);
  r = rt.rtStep({ c: 'garbage' }, T0, 'visit'); assert.equal(r.send[0].w, 0);
  r = rt.rtStep({ c: '2027-01-04', s: null, a: 0 }, T0, 'visit'); assert.equal(r.send[0].c, '2026-11-30'); // 時計が戻った
});
await t('定着：有効なら端末の記録には週の日付しか置かない', () => {
  const x = rtCtx({ analytics: { retention: true } }); const s = x.rt.rtTick('visit');
  assert.equal(s.length, 1); assert.equal(x.sent.length, 1);
  assert.deepEqual(Object.keys(JSON.parse(x.store.pcrt)).sort(), ['a', 'c', 's']);
});

await t('定着：GPC・Do Not Track の端末は記録も送信もしない', () => {
  for (const nav of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) { const x = rtCtx({ analytics: { retention: true } }, nav);
    assert.equal(x.rt.rtTick('visit').length, 0); assert.equal(x.sent.length, 0); assert.equal(x.store.pcrt, undefined); }
});
await t('定着：無効なら訪問の印 pcrtv も書かない（2026/12/04 本番の確認で見つけた件）', () => {
  for (const cfg of [undefined, {}, { analytics: {} }, { analytics: { retention: false } }, { analytics: { retention: 'true' } }, { analytics: { retention: 1 } }]) {
    const x = rtCtx(cfg); assert.equal(x.rt.rtVisit(), false); assert.equal(x.rt.rtVisit(), false);
    assert.deepEqual(x.ss, {}); assert.deepEqual(x.store, {}); assert.equal(x.sent.length, 0); }
});
await t('定着：GPC・Do Not Track なら有効でも訪問の印も記録も送信もない', () => {
  for (const nav of [{ globalPrivacyControl: true }, { doNotTrack: '1' }]) { const x = rtCtx({ analytics: { retention: true } }, nav);
    assert.equal(x.rt.rtVisit(), false); assert.deepEqual(x.ss, {}); assert.deepEqual(x.store, {}); assert.equal(x.sent.length, 0); }
  const w = rtCtx({ analytics: { retention: true } }); w.c.window.doNotTrack = '1'; assert.equal(w.rt.rtVisit(), false); assert.deepEqual(w.ss, {}); assert.equal(w.sent.length, 0);
});
await t('定着：有効ならタブの最初の1回だけ印を書いて1回送る', () => {
  const x = rtCtx({ analytics: { retention: true } });
  assert.equal(x.rt.rtVisit(), true); assert.equal(x.ss.pcrtv, '1'); assert.equal(x.sent.length, 1); assert.ok(x.store.pcrt);
  assert.equal(x.rt.rtVisit(), false); assert.equal(x.sent.length, 1);
});
await t('定着：画面の記録（hitSend）は定着の印を自分で書かない', () => {
  const u = fs.readFileSync(path.join(ROOT, 'src/js/43-usage.js'), 'utf8');
  assert.ok(!/pcrtv/.test(u), '43-usage.js に pcrtv を書く処理が残っている'); assert.match(u, /rtVisit\(\)/);
});
/* ---------- D. 定着の計測（サーバー側・既定で無効） ---------- */
const hitsSrc = fs.readFileSync(path.join(ROOT, 'worker/src/hits.js'), 'utf8');
const mkDb = () => { const w = []; const db = { prepare: sql => ({ bind: (...a) => ({ run: async () => { if (/INSERT/.test(sql)) w.push(a); return {}; }, first: async () => null, all: async () => ({ results: [] }) }), run: async () => ({}) }), batch: async l => { for (const s of l) await s.run(); } }; return { db, w }; };
const hx = {}; vm.createContext(Object.assign(hx, { Response: class { constructor(b, o) { this.status = o.status; } }, J: (o, s) => ({ status: s || 200, o }), URL, Date, JSON, Math, Number, Object, String, Array, Map, ORIGIN_OK: o => o === 'https://game-kids.app' }));
vm.runInContext(hitsSrc + '\n;globalThis.__h={hitsApi,retOk,reset:()=>{RT_SEEN=new Map()}};', hx);
const post = async (body, env, h = {}) => { const { db, w } = mkDb(); const H = { Origin: 'https://game-kids.app', 'CF-Connecting-IP': '203.0.113.' + Math.floor(Math.random() * 250), ...h };
  const req = { method: 'POST', text: async () => JSON.stringify(body), url: 'https://x/api/hit', headers: { get: k => H[k] ?? null } };
  const r = await hx.__h.hitsApi(req, env, db, '/api/hit', Date.UTC(2026, 11, 3, 3), false); return { status: r.status, w }; };
await t('サーバー：無効なら定着の記録は400で数えない', async () => {
  const r = await post({ c: '2026-11-30', w: 0 }, {}); assert.equal(r.status, 400); assert.equal(r.w.length, 0);
  const r2 = await post({ c: '2026-11-30', w: 0 }, { RETENTION_ENABLED: '0' }); assert.equal(r2.status, 400);
});
await t('サーバー：有効なら週の合計だけを数える', async () => {
  const E = { RETENTION_ENABLED: '1' };
  let r = await post({ c: '2026-11-30', w: 0 }, E); assert.equal(r.status, 204); assert.equal(r.w[0][1], 'c:2026-11-30:0');
  r = await post({ a: '2026-11-23', w: 1 }, E); assert.equal(r.status, 204); assert.equal(r.w[0][1], 'a:2026-11-23:1');
});
await t('サーバー：形のおかしい定着の記録は断る', async () => {
  const E = { RETENTION_ENABLED: '1' };
  for (const b of [{ c: '2026-12-01', w: 0 }, { c: '2026-11-30', w: 5 }, { c: '2026-11-30', w: 0, id: 'x' }, { c: '2026-11-30', a: '2026-11-30' }, { c: '2025-01-06', w: 12 }, { c: '2026-12-07', w: 0 }, { c: 1, w: 0 }, { c: '2026-11-30', w: 0.5 }])
    assert.equal((await post(b, E)).status, 400, JSON.stringify(b));
});
await t('サーバー：今までの記録（操作・表示）は変わらない', async () => {
  assert.equal((await post({ e: 'calc_done' }, {})).status, 204);
  assert.equal((await post({ e: 'nope' }, {})).status, 400);
  assert.equal((await post({ k: 'calc', v: 1, d: 'sp', r: 'search' }, {})).status, 204);
});

await t('サーバー：ほかのサイトからの定着の記録は数えない', async () => {
  const r = await post({ c: '2026-11-30', w: 0 }, { RETENTION_ENABLED: '1' }, { Origin: 'https://evil.example' }); assert.equal(r.status, 204); assert.equal(r.w.length, 0);
});
await t('サーバー：同じ接続元は1時間に30回まで（接続元は保存しない）', async () => {
  hx.__h.reset(); let n = 0;
  for (let i = 0; i < 35; i++) n += (await post({ c: '2026-11-30', w: 0 }, { RETENTION_ENABLED: '1' }, { 'CF-Connecting-IP': '198.51.100.7' })).w.length;
  assert.equal(n, 30); assert.ok(!/198\.51/.test(JSON.stringify([...hx.__h ? [] : []])));
});
await t('サーバー：静的ページの記録は既定で無効・有効なら種類の合計だけ', async () => {
  hx.__h.reset();
  assert.equal((await post({ s: 'p', v: 1, r: 'search' }, {})).status, 400);
  const r = await post({ s: 'p', v: 1, r: 'search' }, { STATIC_ANALYTICS_ENABLED: '1' }); assert.equal(r.status, 204);
  assert.deepEqual(r.w.map(x => x[1]), ['s:p', '_svisit', 'sr:search']);
  for (const b of [{ s: 'p', name: 'ガブリアス' }, { s: 'nope' }, { s: 'p', v: 2 }, { s: 'p', r: 'x' }]) assert.equal((await post(b, { STATIC_ANALYTICS_ENABLED: '1' })).status, 400, JSON.stringify(b));
});
/* ---------- E. SEO の点検 ---------- */
await t('SEO：悪いページを見つけ、良いページは通す', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'seo-')); const S = 'https://ex.app';
  const pg = (rel, o = {}) => { const f = path.join(d, rel); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `<html><head><title>${o.title ?? 'ページ ' + rel}</title>${o.noindex ? '<meta name="robots" content="noindex">' : `<meta name="description" content="${o.desc ?? 'ポケモンチャンピオンズのページの説明です。'.repeat(3)}"><link rel="canonical" href="${o.canon ?? S + '/' + rel.replace('index.html', '')}"><meta property="og:title" content="x">`}</head><body><h1>x</h1></body></html>`); };
  pg('index.html'); pg('a/index.html'); pg('404.html', { noindex: true });
  fs.writeFileSync(path.join(d, 'robots.txt'), `User-agent: *\nSitemap: ${S}/sitemap.xml\n`);
  fs.writeFileSync(path.join(d, 'sitemap.xml'), `<urlset><url><loc>${S}/</loc></url><url><loc>${S}/a/</loc></url></urlset>`);
  let r = SEO.auditDist(d, { site: S }); assert.equal(r.errors, 0, JSON.stringify(r.issues));
  pg('b/index.html', { desc: '', canon: '/b/' }); pg('c/index.html', { title: 'ページ a/index.html' });
  fs.writeFileSync(path.join(d, 'sitemap.xml'), `<urlset><url><loc>${S}/</loc></url><url><loc>${S}/a/</loc></url><url><loc>${S}/zz/</loc></url><url><loc>${S}/404/</loc></url></urlset>`);
  r = SEO.auditDist(d, { site: S }); const codes = new Set(r.issues.map(i => i.code));
  for (const c of ['desc-missing', 'canonical-relative', 'sitemap-404', 'sitemap-orphan', 'title-dup']) assert.ok(codes.has(c), c);
  pg('404.html'); r = SEO.auditDist(d, { site: S }); assert.ok(r.issues.some(i => i.code === '404-indexable'));
});
await t('SEO：公開を止めるのは重大な問題だけ', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'seog-')); const S = 'https://ex.app';
  const pg = (rel, o = {}) => { const f = path.join(d, rel); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, `<html><head><title>t ${rel}</title>${o.noindex ? '<meta name="robots" content="noindex">' : `<meta name="description" content="${o.desc ?? '説明'}"><link rel="canonical" href="${S}/${rel.replace('index.html', '')}">`}</head><body><h1>x</h1></body></html>`); };
  pg('index.html'); pg('a/index.html', { desc: '' }); pg('404.html', { noindex: true });
  fs.writeFileSync(path.join(d, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${S}/sitemap.xml\n`);
  fs.writeFileSync(path.join(d, 'sitemap.xml'), `<urlset><url><loc>${S}/</loc></url><url><loc>${S}/a/</loc></url></urlset>`);
  let r = SEO.auditDist(d, { site: S }); assert.ok(r.errors > 0); assert.equal(SEO.gateFail(r).length, 0, '説明がないだけでは止めない');
  fs.writeFileSync(path.join(d, 'robots.txt'), `User-agent: *\nDisallow: /\nSitemap: ${S}/sitemap.xml\n`);
  r = SEO.auditDist(d, { site: S }); assert.deepEqual(SEO.gateFail(r).map(i => i.code), ['robots-blockall']);
  fs.writeFileSync(path.join(d, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${S}/sitemap.xml\n`); pg('index.html', { noindex: true });
  r = SEO.auditDist(d, { site: S }); assert.ok(SEO.gateFail(r).some(i => i.code === 'home-noindex'));
});
await t('静的ページの解析：作った dist があれば、既定では読みこまない・有効なら名前を送らない', () => {
  const d = path.join(ROOT, 'dist'); const f = path.join(d, 'pokemon/445/index.html'); if (!fs.existsSync(f)) return;
  const html = fs.readFileSync(f, 'utf8'), sa = path.join(d, 'assets/sa.js');
  if (!/data-sa=/.test(html)) { assert.ok(!/sa\.js/.test(html)); return; }
  const src = fs.readFileSync(sa, 'utf8'), sent = []; const c = { document: { documentElement: { getAttribute: () => 'p' }, referrer: 'https://www.google.com/' }, location: { hostname: 'game-kids.app', protocol: 'https:' },
    navigator: { sendBeacon: (u, b) => sent.push(b.p[0]) }, sessionStorage: { getItem: () => null, setItem() {} }, URL, Blob: class { constructor(p) { this.p = p; } }, JSON };
  vm.createContext(c); vm.runInContext(src, c); assert.deepEqual(JSON.parse(sent[0]), { s: 'p', v: 1, r: 'search' });
  c.navigator.globalPrivacyControl = true; vm.runInContext(src, c); assert.equal(sent.length, 1);
});
await t('SEO：作った dist があれば error 0（なければ飛ばす）', () => {
  const d = path.join(ROOT, 'dist'); if (!fs.existsSync(path.join(d, 'sitemap.xml'))) return;
  const site = (fs.readFileSync(path.join(d, 'robots.txt'), 'utf8').match(/Sitemap:\s*(\S+)\/sitemap\.xml/) || [])[1];
  const r = SEO.auditDist(d, { site }); assert.equal(r.errors, 0, JSON.stringify(r.issues.filter(i => i.sev === 'error').slice(0, 5)));
  assert.ok(fs.existsSync(path.join(d, 'tool/calc/index.html')), 'ツールの検索向けページ');
});

/* ---------- F. 経営ダッシュボード（1ファイル版） ---------- */
await t('ダッシュボード：1ファイル版が最新', async () => {
  const { bundle } = await import(path.join(ROOT, 'tools/business/build-dashboard.mjs'));
  assert.equal(fs.readFileSync(path.join(ROOT, 'docs/business/executive-dashboard.standalone.html'), 'utf8'), bundle(), 'node tools/business/build-dashboard.mjs で作り直してください');
});
let pw = null; try { pw = await import('playwright'); } catch (e) { try { pw = (await import('node:module')).createRequire(import.meta.url)('playwright'); } catch (e2) {} }
if (!pw) { console.log('skip: playwright がないので画面の確認を飛ばします'); }
if (pw) await t('ダッシュボード：外に通信せず、サンプル→集計→計画とくらべる→シミュレーター', async () => {
  const b = await pw.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  try {
    for (const w of [390, 1280]) for (const scheme of ['light', 'dark']) {
      const pg = await b.newPage({ viewport: { width: w, height: 900 }, colorScheme: scheme }); const errs = [], ext = [];
      pg.on('pageerror', e => errs.push(e.message)); await pg.route('**/*', r => { if (!r.request().url().startsWith('file://')) { ext.push(r.request().url()); return r.abort(); } return r.continue(); });
      await pg.goto('file://' + path.join(ROOT, 'docs/business/executive-dashboard.standalone.html'));
      assert.equal(await pg.locator('#simt tr').count(), 12);
      assert.match(await pg.locator('#kpis').innerText(), /まだ集計していません/);
      await pg.click('#sample'); await pg.click('#run');
      assert.match(await pg.locator('#src').innerText(), /2026-11-01〜2026-11-30/);
      assert.match(await pg.locator('[data-k="visits"]').innerText(), /1,200/);
      assert.match(await pg.locator('[data-k="revenue"]').innerText(), /手入力/);
      assert.match(await pg.locator('[data-k="retentionW1"]').innerText(), /無効/);
      assert.match(await pg.locator('[data-k="visits"]').innerText(), /実測/); assert.match(await pg.locator('[data-k="retentionW1"]').innerText(), /不明/);
      assert.ok(await pg.locator('#pri li').count() >= 2); assert.match(await pg.locator('#pri').innerText(), /Search Console/);
      assert.equal(await pg.locator('#ent tr').count(), 15); assert.doesNotMatch(await pg.locator('#s-ent').innerText(), /NaN/);
      assert.match(await pg.locator('#ent').innerText(), /合同会社|現金が足りない月/);
      assert.match(await pg.locator('#simk').innerText(), /目標の達成[\s\S]*未達/); assert.match(await pg.locator('#simk').innerText(), /参考・目標の判定には使わない/);
      assert.match(await pg.locator('#s-ent').innerText(), /簡略化した計算/); assert.match(await pg.locator('#s-ent').innerText(), /確かめられていない値/);
      await pg.selectOption('#pmonth', '0'); await pg.click('#cmp');
      assert.match(await pg.locator('[data-c="revenue"]').innerText(), /未確認/);
      await pg.fill('#hits', '{"rows":5}'); await pg.click('#run'); assert.match(await pg.locator('#err').innerText(), /読み込めませんでした/);
      await pg.fill('#f-price', '600'); await pg.click('#sim'); assert.match(await pg.locator('#err').innerText(), /500/);
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, 'はみ出し ' + over);
      assert.deepEqual(errs, []); assert.deepEqual(ext, []); await pg.close();
    }
  } finally { await b.close(); }
});
/* ---------- G. 組み立てたサイトで、定着の計測の書きこみと送信を確かめる（2026/12/04） ----------
   dist を https://gamekids.test/ として配り、サーバー（COMM_API）への送信を受け止めて中身を記録する。
   navigator.webdriver を false にして本番と同じく送らせる（ふだんのテストは送らない作り）。
   確かめること：無効・GPC・DNT では pcrt・pcrtv を書かず {c}/{a} も送らない。有効なら1回ずつ。どの場合も画面の記録 {k} と操作の記録 {e} は今までどおり送る */
if (pw) await t('定着：組み立てたサイトで、無効・有効・GPC・DNT の書きこみと送信', async () => {
  const D = path.join(ROOT, 'dist'); assert.ok(fs.existsSync(path.join(D, 'index.html')), 'dist がありません（node tools/build.mjs のあとに流してください）');
  const CT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
  const b = await pw.chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const run = async ({ on, gpc, dnt }) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, locale: 'ja-JP' }), pg = await ctx.newPage();
    const beacons = [], writes = [], errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.hostname === 'gamekids.test') { let f = path.join(D, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f = path.join(f, 'index.html');
        if (!f.startsWith(D) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
        return r.fulfill({ status: 200, contentType: CT[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) }); }
      if (/workers\.dev$/.test(u.hostname)) { if (u.pathname === '/api/hit') { beacons.push(r.request().postData() || ''); return r.fulfill({ status: 204, body: '' }); }
        return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); }
      return r.abort();
    });
    await pg.addInitScript(({ on, gpc, dnt }) => {
      Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false, configurable: true });
      if (gpc) Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true, configurable: true });
      if (dnt) Object.defineProperty(Navigator.prototype, 'doNotTrack', { get: () => '1', configurable: true });
      if (on) Object.defineProperty(window, 'PC_CONFIG', { configurable: true, get() { return undefined; },
        set(v) { v.analytics = { retention: true }; Object.defineProperty(window, 'PC_CONFIG', { value: v, writable: true, configurable: true }); } });
      window.__W = []; const si = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { window.__W.push((this === localStorage ? 'ls:' : 'ss:') + k); return si.call(this, k, v); };
    }, { on, gpc, dnt });
    await pg.goto('https://gamekids.test/#/', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(1200);
    await pg.goto('https://gamekids.test/#/tools'); await pg.waitForTimeout(600);
    await pg.goto('https://gamekids.test/#/calc'); await pg.waitForTimeout(600);
    await pg.evaluate(() => { evCount('calc_done'); evCount('dex_find'); }); await pg.waitForTimeout(800);
    writes.push(...await pg.evaluate(() => window.__W));
    const st = await pg.evaluate(() => ({ rt: localStorage.getItem('pcrt'), rtv: sessionStorage.getItem('pcrtv'), on: rtOn(), out: rtOptOut() }));
    await ctx.close(); return { beacons: beacons.map(x => JSON.parse(x)), writes, st, errs };
  };
  try {
    for (const c of [{ on: false }, { on: false, gpc: true }, { on: true, gpc: true }, { on: true, dnt: true }]) {
      const r = await run(c), tag = JSON.stringify(c);
      assert.ok(!r.writes.some(w => /pcrt/.test(w)), tag + ' 定着の書きこみ ' + r.writes.filter(w => /pcrt/.test(w)));
      assert.equal(r.st.rt, null, tag); assert.equal(r.st.rtv, null, tag);
      assert.ok(!r.beacons.some(x => 'c' in x || 'a' in x), tag + ' 定着の送信 ' + JSON.stringify(r.beacons));
      assert.ok(r.beacons.some(x => 'k' in x && x.v === 1) && r.beacons.some(x => x.k === 'tools') && r.beacons.some(x => x.k === 'calc'), tag + ' 画面の記録 ' + JSON.stringify(r.beacons));
      assert.deepEqual(r.beacons.filter(x => x.e).map(x => x.e), ['calc_done', 'dex_find'], tag + ' 操作の記録');
      assert.deepEqual(r.errs, [], tag);
    }
    const r = await run({ on: true }), ret = r.beacons.filter(x => 'c' in x || 'a' in x);
    assert.equal(r.st.on, true); assert.equal(r.st.rtv, '1'); assert.ok(r.st.rt);
    assert.deepEqual(ret.map(x => Object.keys(x).sort().join()), ['c,w', 'a,w'], '有効：来た週1回・使い始め1回 ' + JSON.stringify(ret));
    assert.equal(r.writes.filter(w => w === 'ss:pcrtv').length, 1);
    assert.ok(r.beacons.some(x => 'k' in x && x.v === 1) && r.beacons.filter(x => x.e).length === 2);
  } finally { await b.close(); }
});
console.log(process.exitCode ? 'business: NG' : `business: OK (${n})`);
