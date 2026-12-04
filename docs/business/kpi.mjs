// KPI definitions and calculations for the private executive dashboard.
// Input: the JSON the operator copies from the authenticated admin API (GET /api/admin/hits?days=N&cmp=1).
// No network, persistence or identifiers. A value that cannot be measured is null, never 0.

// availability: 'measured' = collected today (aggregate counters in page_hits)
//               'disabled' = code exists but is switched off until approval (retention cohorts)
//               'manual'   = must be entered from a ledger/invoice (no automated source)
//               'none'     = no source exists yet
export const KPIS = [
  { id: 'visits', name: '訪問（タブ単位）', def: 'ブラウザのタブを開いてから閉じるまでを1回。人数ではない。', src: "page_hits '_visit'", availability: 'measured', north: false },
  { id: 'views', name: '表示回数', def: 'アプリの画面が開かれた回数（静的ページは含まない）。', src: "page_hits 'p:*'", availability: 'measured' },
  { id: 'viewsPerVisit', name: '1訪問あたりの表示', def: '表示回数 ÷ 訪問。', src: '計算', availability: 'measured' },
  { id: 'searchShare', name: '検索から来た訪問の割合', def: '訪問の最初の表示で、参照元が検索エンジンだった割合。SEO の成果の目安。', src: "page_hits 'r:search' ÷ '_visit'", availability: 'measured' },
  { id: 'spShare', name: 'スマホの割合', def: '訪問の最初の表示の画面幅が699px以下の割合。', src: "page_hits 'd:sp'", availability: 'measured' },
  { id: 'coreActions', name: '主な機能の操作（北極星指標）', def: 'ダメージ計算・診断・選出・図鑑の検索など、価値が届いた操作の合計（成功だけ）。', src: "page_hits 'e:*'", availability: 'measured', north: true },
  { id: 'actionsPerVisit', name: '1訪問あたりの主な操作', def: '主な機能の操作 ÷ 訪問。使い始めの質の目安。', src: '計算', availability: 'measured' },
  { id: 'failRate', name: '失敗の割合（読み取り・取り込み・振り返り）', def: '失敗 ÷（成功＋失敗）。', src: "page_hits 'e:*_ng'", availability: 'measured' },
  { id: 'activation', name: '使い始め率（週のコホート）', def: 'はじめて来た週か、その翌週に主な機能を1回以上使った端末 ÷ その週に来た新しい端末（端末単位・人数ではない）。', src: "page_hits 'a:週:0〜1' ÷ 'c:週:0'", availability: 'disabled' },
  { id: 'retentionW1', name: '翌週の定着率', def: 'はじめて来た週の翌週にも来た端末 ÷ その週の新しい端末（端末単位）。', src: "page_hits 'c:週:1' ÷ 'c:週:0'", availability: 'disabled' },
  { id: 'retentionW4', name: '4週後の定着率', def: '4週目に来た端末 ÷ 新しい端末。', src: "page_hits 'c:週:4' ÷ 'c:週:0'", availability: 'disabled' },
  { id: 'registered', name: '登録した人数（累計）', def: 'プロフィールを作った人（bot を除く）。', src: 'GET /api/admin/quota の users', availability: 'measured' },
  { id: 'staticViews', name: '検索向けページの表示回数', def: '静的ページ（図鑑・対策・ランキング・ツールの説明など）の表示。ページの名前は送らず、種類だけ。', src: "page_hits 's:*'（STATIC_ANALYTICS_ENABLED）", availability: 'disabled' },
  { id: 'staticSearchShare', name: '検索向けページの、検索から来た割合', def: '静的ページの訪問の最初で、参照元が検索エンジンだった割合。', src: "page_hits 'sr:search' ÷ '_svisit'", availability: 'disabled' },
  { id: 'workerRequests', name: 'サーバーへのアクセス（見積もり）', def: '20回に1回だけ記録して20倍した見積もり。無料枠（1日10万回）との比較用。', src: "page_hits '_req'（抜き取り）", availability: 'measured', estimate: true },
  { id: 'aiCalls', name: 'AI の呼び出し回数', def: 'AI を呼んだ回数（断られた回数は別）。費用の目安で、利用者数ではない。', src: "page_hits '_ai'", availability: 'measured' },
  { id: 'adRevenue', name: '広告収入', def: '広告会社の管理画面の確定額。', src: '手入力（広告は未導入）', availability: 'none' },
  { id: 'paidMembers', name: '有料会員', def: '月末に有効な支払い中の会員（返金を除く）。', src: '決済の記録（未導入）', availability: 'none' },
  { id: 'revenue', name: '売上', def: '入金ベースではなく発生ベース。消費税を除く。', src: '帳簿（手入力）', availability: 'manual' },
  { id: 'costs', name: '費用', def: 'サーバー・AI・ドメイン・決済手数料・専門家への支払い。', src: '請求書（手入力）', availability: 'manual' },
  { id: 'businessIncome', name: '事業所得（個人の税引前所得）', def: '売上 − 費用。目標 1,000万円の判定に使う。', src: '帳簿（手入力）', availability: 'manual' },
];

export const CORE_EVENTS = ['calc_done', 'dex_find', 'diag_done', 'assist_done', 'pair_done', 'kd_done', 'import_ok', 'replay_ok', 'oppread_ok', 'tier_ok'];
const FAIL_PAIRS = [['oppread_ok', 'oppread_ng'], ['import_ok', 'import_ng'], ['replay_ok', 'replay_ng']];

function validRows(j) {
  if (!j || typeof j !== 'object' || Array.isArray(j) || !Array.isArray(j.rows)) throw new RangeError('Expected the /api/admin/hits JSON (with rows)');
  for (const r of j.rows) if (!r || typeof r.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.day) || typeof r.k !== 'string' || !Number.isSafeInteger(r.n) || r.n < 0) throw new RangeError('Invalid row');
  return j.rows;
}
const ratio = (a, b) => a === null || b === null || !(b > 0) ? null : a / b;

function periodTotals(rows, from, to, evStart) {
  const inP = rows.filter(r => r.day >= from && r.day <= to);
  const sum = pred => inP.filter(pred).reduce((s, r) => s + r.n, 0);
  const hasDays = new Set(inP.map(r => r.day)).size;
  if (!hasDays) return null;
  const visits = sum(r => r.k === '_visit'), views = sum(r => r.k.startsWith('p:'));
  const evMeasured = evStart && evStart <= to;
  const ev = k => evMeasured ? sum(r => r.k === 'e:' + k) : null;
  const core = evMeasured ? CORE_EVENTS.reduce((s, k) => s + ev(k), 0) : null;
  let ok = 0, ng = 0; if (evMeasured) for (const [a, b] of FAIL_PAIRS) { ok += ev(a); ng += ev(b); }
  return {
    days: hasDays, visits, views, viewsPerVisit: ratio(views, visits),
    searchShare: ratio(sum(r => r.k === 'r:search'), visits), spShare: ratio(sum(r => r.k === 'd:sp'), sum(r => r.k === 'd:sp' || r.k === 'd:pc')),
    coreActions: core, actionsPerVisit: ratio(core, visits), failRate: evMeasured ? ratio(ng, ok + ng) : null,
    aiCalls: sum(r => r.k === '_ai') || (rows.some(r => r.k === '_ai') ? 0 : null),
    staticViews: inP.some(r => r.k.startsWith('s:')) ? sum(r => r.k.startsWith('s:')) : null,
    staticSearchShare: ratio(inP.some(r => r.k === '_svisit') ? sum(r => r.k === 'sr:search') : null, sum(r => r.k === '_svisit')),
    workerRequests: inP.some(r => r.k === '_req') ? sum(r => r.k === '_req') : null,
  };
}

// Weekly cohort table from 'c:YYYY-MM-DD:w' and 'a:YYYY-MM-DD:w' keys (only present once retention is enabled).
// Privacy: a cohort with fewer than K_MIN new devices is shown as a count range only (rates suppressed).
// Accuracy: week w of a cohort is 'incomplete' until that week has fully ended by `asOf` (JST date), so a
// half-finished week is not read as a drop. Values above 1 are flagged as implausible (clock skew, double sends).
export const K_MIN = 10;
export function cohorts(rows, { asOf = null } = {}) {
  const t = {};
  for (const r of rows) {
    const m = r.k.match(/^([ca]):(\d{4}-\d{2}-\d{2}):(\d{1,2})$/); if (!m) continue;
    const c = t[m[2]] || (t[m[2]] = { week: m[2], active: [], activated: 0 });
    const w = +m[3]; if (w > 12) continue;
    if (m[1] === 'c') c.active[w] = (c.active[w] || 0) + r.n; else if (w <= 1) c.activated += r.n;
  }
  const end = asOf ? Date.parse(asOf + 'T00:00:00Z') : null;
  return Object.values(t).sort((a, b) => a.week < b.week ? -1 : 1).map(c => {
    const n0 = c.active[0] || 0, small = n0 < K_MIN, flags = [];
    const done = w => end === null || Date.parse(c.week + 'T00:00:00Z') + (w + 1) * 7 * 864e5 <= end + 864e5;
    const retention = Array.from({ length: 13 }, (_, w) => small || !n0 || c.active[w] === undefined || !done(w) ? null : c.active[w] / n0);
    const activation = small || !n0 || !done(1) ? null : c.activated / n0;
    if (retention.some(x => x !== null && x > 1) || (activation !== null && activation > 1)) flags.push('implausible');
    if (!n0 && c.active.some(x => x)) flags.push('no_first_week');
    return { week: c.week, newDevices: small ? null : n0, newDevicesBand: small ? (n0 ? `${K_MIN}未満` : '0') : String(n0), suppressed: small,
      incomplete: Array.from({ length: 13 }, (_, w) => !done(w)), activation, retention, flags };
  });
}

export function computeKpis(j, quota = null) {
  const rows = validRows(j);
  if (!j.from || !j.to) throw new RangeError('Use cmp=1 so the period is included');
  const cur = periodTotals(rows, j.from, j.to, j.evStart), prev = j.pfrom ? periodTotals(rows, j.pfrom, j.pto, j.evStart) : null;
  const co = cohorts(rows, { asOf: j.to });
  const done = co.filter(c => c.newDevices > 0 && !c.flags.includes('implausible'));
  const avg = (f) => { const v = done.map(f).filter(x => x !== null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const values = { ...(cur || {}), registered: quota && Number.isSafeInteger(quota.users) ? quota.users : null,
    activation: avg(c => c.activation), retentionW1: avg(c => c.retention[1]), retentionW4: avg(c => c.retention[4]),
    adRevenue: null, paidMembers: null, revenue: null, costs: null, businessIncome: null };
  const prevValues = prev || {};
  return {
    period: { from: j.from, to: j.to, previous: j.pfrom ? { from: j.pfrom, to: j.pto } : null, tz: j.tz || 'Asia/Tokyo' },
    cohorts: co,
    rows: KPIS.map(k => {
      const v = values[k.id] ?? null, p = prevValues[k.id] ?? null;
      const status = v !== null ? 'measured' : k.availability === 'measured' ? 'no_data' : k.availability;
      const basis = v === null ? 'unknown' : k.estimate ? 'estimated' : 'measured';
      return { ...k, value: v, previous: p, change: v !== null && p !== null && p > 0 ? (v - p) / p : null, status, basis };
    }),
    flags: [...(cur && values.searchShare > 1 ? ['searchShare>1'] : []), ...(cur && cur.viewsPerVisit !== null && cur.viewsPerVisit < 1 ? ['views<visits'] : []),
      ...co.filter(c => c.flags.length).map(c => `cohort ${c.week}: ${c.flags.join(',')}`)],
  };
}

// Actionable priorities derived ONLY from what was measured (k from computeKpis, may be null) and the plan check.
// Each item: { when: '今週'|'今月', what, why, basis: 'measured'|'estimated'|'unknown' }. No invented numbers.
export function priorities(k, check = null) {
  const out = [], row = id => k ? k.rows.find(r => r.id === id) : null, v = id => { const r = row(id); return r ? r.value : null; };
  if (!k) out.push({ when: '今週', what: '管理画面のアクセス集計（JSON）を貼って集計する', why: '実績がないと、計画とのずれも優先順位も判断できません。', basis: 'unknown' });
  if (!k || v('staticViews') === null) out.push({ when: '今週', what: 'Google Search Console を登録し、sitemap を送る（search-console-setup.md）', why: '検索での表示回数・順位・載っているページが分かりません。アプリの集計は検索向けページを数えていません。', basis: 'unknown' });
  const f = v('failRate'); if (f !== null && f > 0.2) out.push({ when: '今週', what: '失敗の多い機能（読み取り・取り込み・振り返り）を直す', why: `失敗の割合が ${(f * 100).toFixed(0)}%（測定値）です。`, basis: 'measured' });
  const ca = row('coreActions'); if (ca && ca.change !== null && ca.change < -0.2) out.push({ when: '今週', what: '主な機能の操作が減った原因を調べる（画面ごとの表示・失敗・公開した変更）', why: `前の期間より ${(ca.change * -100).toFixed(0)}% 減りました（測定値）。`, basis: 'measured' });
  const ss = v('searchShare'); if (ss !== null && ss < 0.2) out.push({ when: '今月', what: '検索から来る入口を増やす（ツールの検索向けページ・対策ページの改善）', why: `検索から来た訪問は ${(ss * 100).toFixed(0)}% です（測定値・アプリの画面だけ）。`, basis: 'measured' });
  if (check) for (const [key, c] of Object.entries(check)) if (c.status === 'intervene') out.push({ when: '今週', what: `計画より大きく遅れている：${({ pv: '表示回数', members: '有料会員', revenue: '売上', businessIncome: '事業所得' })[key]}`, why: '計画の70%未満です。計画の前提（伸び・単価）を実績に合わせて見直し、介入の手を決めます。', basis: key === 'pv' ? 'estimated' : 'measured' });
  if (!k || v('activation') === null) out.push({ when: '今月', what: '定着の計測を使うか決める（使うならプライバシーポリシーの更新が先）', why: '使い始め率・翌週の定着率が不明のため、有料会員の前提（入会率・解約率）を確かめられません。', basis: 'unknown' });
  out.push({ when: '今月', what: '帳簿の売上・費用・事業所得を入れる', why: '目標（12か月で事業所得1,000万円）の判定は帳簿の値でしかできません。', basis: 'unknown' });
  return out;
}

// Annualised monthly target check for the dashboard (plan from financial-model.mjs runScenario().months[i]).
export function monthlyViewsFromPeriod(k) {
  const v = k.rows.find(r => r.id === 'views');
  const days = Math.round((Date.parse(k.period.to) - Date.parse(k.period.from)) / 864e5) + 1;
  return v && v.value !== null && days > 0 ? v.value / days * 30 : null;
}
