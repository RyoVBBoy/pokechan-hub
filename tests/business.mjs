// 事業の基盤のテスト（2026/12/04）：財務モデル・KPI・定着の計測（既定で無効）・SEO 点検・経営ダッシュボード
// node tests/business.mjs   （ダッシュボードの画面の確認には Playwright の Chromium を使う。CHROMIUM で場所を指定できる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
  assert.equal(FM.personalTaxEstimate(0).total, 0);
  const a = FM.personalTaxEstimate(3_000_000), b = FM.personalTaxEstimate(10_000_000);
  assert.ok(b.afterTax > a.afterTax && b.total > a.total && b.afterTax < 10_000_000);
  // 課税所得 900万円 → 900万×33% − 153.6万 = 1,434,000 × 1.021（復興税）
  const r = FM.personalTaxEstimate(9_000_000 + 650_000 + 580_000, { nhiRate: 0, pensionYear: 0, businessTaxApplies: false });
  assert.equal(Math.round(r.incomeTax), Math.round((9_000_000 * 0.23 - 636_000) * 1.021));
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
await t('KPI：形のおかしい入力は断る', () => {
  for (const bad of [null, [], {}, { rows: [{ day: 'x', k: 'a', n: 1 }] }, { rows: [{ day: '2026-11-01', k: '_visit', n: -1 }] }, { rows: [] }])
    assert.throws(() => KP.computeKpis(bad), RangeError);
});

/* ---------- C. 定着の計測（サイト側・既定で無効） ---------- */
const rtSrc = fs.readFileSync(path.join(ROOT, 'src/js/88-retention.js'), 'utf8');
const rtCtx = (cfg) => { const store = {}, sent = []; const c = { window: { PC_CONFIG: cfg }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } },
  navigator: { webdriver: false, sendBeacon: (u, b) => sent.push(u) }, location: { href: 'https://game-kids.app/' }, COMM_API: 'https://api.example', Blob: class { constructor(p) { this.p = p; } }, JSON, Date, Math };
  vm.createContext(c); vm.runInContext(rtSrc + '\n;globalThis.__rt={rtStep,rtTick,rtWeek,rtOn};', c); return { c, store, sent, rt: c.__rt }; };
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

/* ---------- D. 定着の計測（サーバー側・既定で無効） ---------- */
const hitsSrc = fs.readFileSync(path.join(ROOT, 'worker/src/hits.js'), 'utf8');
const mkDb = () => { const w = []; const db = { prepare: sql => ({ bind: (...a) => ({ run: async () => { if (/INSERT/.test(sql)) w.push(a); return {}; }, first: async () => null, all: async () => ({ results: [] }) }), run: async () => ({}) }), batch: async l => { for (const s of l) await s.run(); } }; return { db, w }; };
const hx = {}; vm.createContext(Object.assign(hx, { Response: class { constructor(b, o) { this.status = o.status; } }, J: (o, s) => ({ status: s || 200, o }), URL, Date, JSON, Math, Number, Object, String, Array }));
vm.runInContext(hitsSrc + '\n;globalThis.__h={hitsApi,retOk};', hx);
const post = async (body, env) => { const { db, w } = mkDb(); const req = { method: 'POST', text: async () => JSON.stringify(body), url: 'https://x/api/hit' };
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
      await pg.selectOption('#pmonth', '0'); await pg.click('#cmp');
      assert.match(await pg.locator('[data-c="revenue"]').innerText(), /未確認/);
      await pg.fill('#hits', '{"rows":5}'); await pg.click('#run'); assert.match(await pg.locator('#err').innerText(), /読み込めませんでした/);
      await pg.fill('#f-price', '600'); await pg.click('#sim'); assert.match(await pg.locator('#err').innerText(), /500/);
      const over = await pg.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, 'はみ出し ' + over);
      assert.deepEqual(errs, []); assert.deepEqual(ext, []); await pg.close();
    }
  } finally { await b.close(); }
});
console.log(process.exitCode ? 'business: NG' : `business: OK (${n})`);
