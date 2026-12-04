// Game Kid/s 12-month financial model (planning tool only). Revised 2026-12-04 (business-readiness audit).
// No network, billing, analytics or user data. Every input is an ASSUMPTION unless a caller passes measured
// values. Amounts are JPY. Month 0 = 2026-12 (plan start), month 11 = 2027-11.
//
// Definitions (kept separate on purpose):
//   revenue         = ad + subscription (net of refunds, excl. consumption tax) + affiliate + donations
//   operatingProfit = revenue - operating costs (infra, AI, payment fees, domain, tools, professional fees).
//                     This is BEFORE any founder compensation, so the same stream feeds entity-model.mjs.
//   cash            = money received minus costs paid in the month (ads/affiliate are paid later)
//   businessIncome  = operatingProfit for a sole proprietor (事業所得, before the blue-return deduction)
// Founder target: cumulative personal pre-tax income JPY 10,000,000 over the 12 plan months (2026-12..2027-11),
// losses included (a loss month reduces the cumulative total). Sole proprietor: sum of businessIncome.
// Company: founder's gross compensation (entity-model.mjs). Run-rate (final month x 12) is REFERENCE ONLY: the
// target is never judged on run-rate unless the founder explicitly approves a change of definition.
// Success (founderSuccess) needs ALL of: (1) cumulative pre-tax income >= TARGET, (2) cash never below zero in any
// month, counting opening cash and opening liabilities and real payment timing (ads/affiliate paid later),
// (3) cash at the end covers the estimated tax and social insurance on that income (simplified estimate),
// (4) the last 3 months still earn cash (the income is not a one-off). Taxes here are SIMPLIFIED estimates.
//
// Audit corrections in this revision:
//   * Paid members come from acquisition cohorts. The old model converted paidConv of ALL monthly users every
//     month, so the same returning user could convert again each month (overstated members).
//   * New users = monthly users - returning users of earlier cohorts (free retention curve = assumption until
//     the disabled retention measurement is approved and measured).
//   * Paid churn is higher in the first paid month (churn1) than later (churn).
//   * Infra/AI cost derived from usage (requests, database reads, AI calls x tokens x verified price); free tiers
//     are respected, and the Workers/D1 paid plan is switched on BEFORE the free daily limits (D1 free queries
//     fail once a daily limit is exceeded, enforced from 2026-09-01).
//   * Losses: the cumulative target includes negative months; tax years 2026 (month 0) and 2027 are split and the
//     blue-return loss carry-forward is applied only when enabled.

export const PLAN_START = '2026-12';
export const TARGET = 10_000_000;

export const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const y = 2026 + Math.floor((11 + i) / 12), m = ((11 + i) % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
});

// Reference values. Verification status per value: docs/business/source-verification-2026-12.md.
export const REF = {
  stripeJpCardFee: 0.036,          // Stripe JP domestic card (official page, search index)
  workersPaidUSD: 5,               // Workers Paid minimum/month, includes 10M requests (official docs, index)
  workersIncludedReq: 10_000_000,
  workersExtraPerMillionUSD: 0.30,
  workersFreeReqPerDay: 100_000,
  d1FreeReadsPerDay: 5_000_000,    // D1 Free daily rows read; queries fail beyond it (changelog 2026-09-01)
  haikuInPerMTokUSD: 0.10,         // Claude Haiku 5.5, prompts <= 100k tokens (official page read 2026-12-04)
  haikuOutPerMTokUSD: 0.50,
  game8AdFreeJPY: 200,             // Game8 ad-free plan (beta, tax included)
  adsenseThresholdJPY: 8_000,      // AdSense JP payment threshold
  priceCeilingJPY: 500,            // internal price ceiling (monetization-release-gates.md)
  pensionMonthlyFY2026: 17_920,    // national pension premium FY2026
  incomeTaxBrackets: [             // income tax quick table [upper bound, rate, deduction]; x1.021 (from 2027: 1.1% + defense tax, same total)
    [1_949_000, 0.05, 0], [3_299_000, 0.10, 97_500], [6_949_000, 0.20, 427_500], [8_999_000, 0.23, 636_000],
    [17_999_000, 0.33, 1_536_000], [39_999_000, 0.40, 2_796_000], [Infinity, 0.45, 4_796_000]],
};

const COMMON = {
  usdJpy: 155, consumptionTax: 0, adPayoutThreshold: REF.adsenseThresholdJPY, refundRate: 0.02, staticShare: 0.5,
  apiPerAppView: 3,                // Worker requests per app screen view (API calls + analytics beacon), assumption
  dbReadsPerRequest: 20,           // D1 rows read per Worker request, assumption
  aiTokIn: 3_000, aiTokOut: 500,   // tokens per AI call, assumption (image/replay calls can be far larger)
  aiPriceIn: REF.haikuInPerMTokUSD, aiPriceOut: REF.haikuOutPerMTokUSD,
  domainYearJPY: 2_500,            // game-kids.app renewal (assumption, unverified)
  lossCarryForward: true,          // blue return approved in time (founder action)
  openingCash: 0,                  // founder's money put into the business at the start (enter the real amount; 0 = none assumed)
  openingLiabilities: 0,           // unpaid bills / loans at the start (enter the real amount)
};

// pv0 is a PLACEHOLDER: replace it with the measured 30-day views. Nothing here is a measured Game Kid/s value.
export const SCENARIOS = {
  conservative: { ...COMMON, label: '慎重', pv0: 30_000, pvGrowth: 0.06, pagesPerVisit: 2.2, visitsPerUser: 2.5,
    retM1: 0.20, retDecay: 0.80, adStartMonth: 4, rpm: 150, adCoverage: 0.6,
    subStartMonth: 6, price: 300, convNew: 0.003, convLater: 0.001, churn1: 0.30, churn: 0.12,
    affStartMonth: 4, affRevPer1000PV: 10, donationPerMonth: 0,
    aiCallsPerFreeUser: 0.02, aiCallsPerMember: 10, toolsMonthlyJPY: 0, oneOff: { 0: 3_000, 3: 30_000 } },
  base: { ...COMMON, label: '基本', pv0: 100_000, pvGrowth: 0.12, pagesPerVisit: 2.5, visitsPerUser: 3,
    retM1: 0.30, retDecay: 0.85, adStartMonth: 3, rpm: 300, adCoverage: 0.75,
    subStartMonth: 4, price: 480, convNew: 0.006, convLater: 0.002, churn1: 0.25, churn: 0.08,
    affStartMonth: 3, affRevPer1000PV: 20, donationPerMonth: 5_000,
    aiCallsPerFreeUser: 0.03, aiCallsPerMember: 20, toolsMonthlyJPY: 1_500, oneOff: { 0: 3_000, 2: 50_000 } },
  aggressive: { ...COMMON, label: '積極', pv0: 300_000, pvGrowth: 0.18, pagesPerVisit: 2.8, visitsPerUser: 3.5,
    retM1: 0.40, retDecay: 0.90, adStartMonth: 2, rpm: 450, adCoverage: 0.85,
    subStartMonth: 3, price: 500, convNew: 0.012, convLater: 0.004, churn1: 0.20, churn: 0.06,
    affStartMonth: 2, affRevPer1000PV: 30, donationPerMonth: 10_000,
    aiCallsPerFreeUser: 0.05, aiCallsPerMember: 30, toolsMonthlyJPY: 3_000, oneOff: { 0: 3_000, 1: 80_000 } },
};

const fin = v => Number.isFinite(v);
const NUMS = ['pv0', 'pvGrowth', 'pagesPerVisit', 'visitsPerUser', 'retM1', 'retDecay', 'rpm', 'adCoverage', 'price', 'convNew', 'convLater',
  'churn1', 'churn', 'refundRate', 'affRevPer1000PV', 'donationPerMonth', 'aiCallsPerFreeUser', 'aiCallsPerMember', 'aiTokIn', 'aiTokOut',
  'aiPriceIn', 'aiPriceOut', 'apiPerAppView', 'dbReadsPerRequest', 'staticShare', 'domainYearJPY', 'toolsMonthlyJPY', 'usdJpy', 'consumptionTax',
  'adPayoutThreshold', 'adStartMonth', 'subStartMonth', 'affStartMonth', 'openingCash', 'openingLiabilities'];
export const RATES = ['retM1', 'retDecay', 'adCoverage', 'convNew', 'convLater', 'churn1', 'churn', 'refundRate', 'consumptionTax', 'staticShare'];
function check(a) {
  for (const k of NUMS) if (!fin(a[k]) || (k !== 'pvGrowth' && a[k] < 0)) throw new RangeError(`Invalid ${k}`);
  if (a.pvGrowth < -0.9 || a.pvGrowth > 5 || a.pagesPerVisit < 1 || a.visitsPerUser < 1) throw new RangeError('Invalid traffic');
  if (a.price > REF.priceCeilingJPY) throw new RangeError('Price outside the JPY 0-500 ceiling');
  for (const k of RATES) if (a[k] > 1) throw new RangeError(`Invalid ${k}`);
}

// Monthly infrastructure + AI cost from usage. Paid plan is chosen before 80% of any free daily limit (30-day month).
export function usageCost({ appViews, aiCalls, a }) {
  const req = appViews * a.apiPerAppView, reads = req * a.dbReadsPerRequest;
  const needPaid = req / 30 > REF.workersFreeReqPerDay * 0.8 || reads / 30 > REF.d1FreeReadsPerDay * 0.8;
  const workersUSD = needPaid ? REF.workersPaidUSD + Math.max(0, req - REF.workersIncludedReq) / 1e6 * REF.workersExtraPerMillionUSD : 0;
  const aiUSD = aiCalls * (a.aiTokIn * a.aiPriceIn + a.aiTokOut * a.aiPriceOut) / 1e6;
  return { workerRequests: req, dbReads: reads, workersPlan: needPaid ? 'paid' : 'free', infra: workersUSD * a.usdJpy + a.domainYearJPY / 12 + a.toolsMonthlyJPY, ai: aiUSD * a.usdJpy };
}

const ret = (a, k) => k === 0 ? 1 : a.retM1 * a.retDecay ** (k - 1);

// One 12-month run. overrides replaces any month's measured value: {pv:{0:123456}}.
export function runScenario(input, { overrides = {} } = {}) {
  const a = { ...SCENARIOS.base, ...input };
  check(a);
  const months = [], cohorts = [];
  let cumIncome = 0, cumCash = 0, adUnpaid = 0, members = 0, paid = [];   // paid[k] = members in their k-th paid month
  let preBase = null;                       // users from before the plan start, decaying like an old cohort
  const affQ = [];
  for (let i = 0; i < 12; i++) {
    const pv = overrides.pv && fin(overrides.pv[i]) ? overrides.pv[i] : Math.round(a.pv0 * (1 + a.pvGrowth) ** i);
    const users = pv / a.pagesPerVisit / a.visitsPerUser;
    if (preBase === null) preBase = users * a.retM1;
    const returning = Math.min(users, preBase * a.retDecay ** i + cohorts.reduce((s, n, j) => s + n * ret(a, i - j), 0));
    const newUsers = Math.max(0, users - returning);
    cohorts.push(newUsers);
    const subOn = i >= a.subStartMonth, adOn = i >= a.adStartMonth, affOn = i >= a.affStartMonth;
    // Paid cohorts by tenure: the first paid month churns at churn1, later months at churn.
    const next = [0];
    paid.forEach((c, k) => { next[k + 1] = c * (1 - (k === 0 ? a.churn1 : a.churn)); });
    const freeReturning = Math.max(0, returning - members);
    next[0] = subOn ? newUsers * a.convNew + freeReturning * a.convLater : 0;
    paid = next; members = paid.reduce((s, x) => s + x, 0);
    const paidShare = users > 0 ? Math.min(1, members / users) : 0;   // members see no ads (ad-free is part of paid value)
    const ad = adOn ? pv * (1 - paidShare) * a.adCoverage * a.rpm / 1000 : 0;
    const gross = members * a.price;
    const subNet = gross * (1 - a.refundRate) / (1 + a.consumptionTax);
    const aff = affOn ? pv * a.affRevPer1000PV / 1000 : 0;
    const donation = i >= 1 ? a.donationPerMonth : 0;
    const revenue = ad + subNet + aff + donation;
    const paymentFees = (gross + donation) * REF.stripeJpCardFee;   // fees assumed not returned on refunds
    const aiCalls = Math.max(0, users - members) * a.aiCallsPerFreeUser + members * a.aiCallsPerMember;
    const u = usageCost({ appViews: pv * (1 - a.staticShare), aiCalls, a });
    const oneOff = a.oneOff && fin(a.oneOff[i]) ? a.oneOff[i] : 0;
    const costs = paymentFees + u.infra + u.ai + oneOff;
    const operatingProfit = revenue - costs;
    let adPaid = 0;
    if (adUnpaid >= a.adPayoutThreshold) { adPaid = adUnpaid; adUnpaid = 0; }
    adUnpaid += ad;
    affQ.push(aff); const affPaid = affQ.length > 2 ? affQ.shift() : 0;   // affiliate paid ~2 months later
    const cash = adPaid + subNet + affPaid + donation - costs;
    cumIncome += operatingProfit; cumCash += cash;
    months.push({ month: MONTHS[i], pv, users: Math.round(users), newUsers: Math.round(newUsers), returning: Math.round(returning),
      members: Math.round(members), newPaid: next[0], workersPlan: u.workersPlan, workerRequests: Math.round(u.workerRequests), aiCalls: Math.round(aiCalls),
      revenue: { ad, sub: subNet, aff, donation, total: revenue }, costs: { paymentFees, infra: u.infra, ai: u.ai, oneOff, total: costs },
      operatingProfit, businessIncome: operatingProfit, cumulativeIncome: cumIncome, cash, cumulativeCash: cumCash,
      cashBalance: a.openingCash - a.openingLiabilities + cumCash });
  }
  const last = months[11];
  const y2026 = months[0].businessIncome, y2027 = months.slice(1).reduce((s, m) => s + m.businessIncome, 0);
  return { assumptions: a, months, cumulativeIncome: cumIncome, runRate: last.businessIncome * 12, cumulativeCash: cumCash,
    adUnpaidAtEnd: adUnpaid, affiliateUnpaidAtEnd: affQ.reduce((x, y) => x + y, 0),
    lossMonths: months.filter(m => m.businessIncome < 0).map(m => m.month), minCumulativeCash: Math.min(...months.map(m => m.cumulativeCash)),
    taxYears: { 2026: y2026, 2027: y2027, taxable2027BeforeBlue: Math.max(0, y2027 + (a.lossCarryForward ? Math.min(0, y2026) : 0)) },
    meetsCumulative: cumIncome >= TARGET, meetsRunRate: last.businessIncome * 12 >= TARGET,
    founderSuccess: founderSuccess(months, cumIncome) };
}

// Success test for a sole proprietor (see the header). Simplified: tax/insurance reserve = personalTaxEstimate on the
// 12-month income, which ignores the exact tax-year split, payment dates and pension already paid from personal money.
export function founderSuccess(months, cumIncome) {
  const minBalance = Math.min(...months.map(m => m.cashBalance)), endBalance = months[months.length - 1].cashBalance;
  const taxReserve = personalTaxEstimate(cumIncome).total;
  const last3 = months.slice(-3).reduce((s, m) => s + m.cash, 0) / 3;
  const checks = { target: cumIncome >= TARGET, cashEveryMonth: minBalance >= 0, taxCovered: endBalance >= taxReserve, sustainable: last3 > 0 };
  return { met: Object.values(checks).every(Boolean), checks, minBalance, endBalance, taxReserve, last3MonthCash: last3,
    openingCashNeeded: Math.max(0, -minBalance), simplified: true };
}

export function requiredPv0(input, { basis = 'cumulative', target = TARGET } = {}) {
  if (basis === 'success') {   // smallest pv0 meeting every success check (checks rise with traffic in these scenarios)
    const ok = pv0 => runScenario({ ...input, pv0 }).founderSuccess.met;
    let lo = 0, hi = 1_000; while (!ok(hi)) { hi *= 2; if (hi > 1e12) return null; }
    for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (ok(mid)) hi = mid; else lo = mid; }
    return Math.ceil(hi);
  }
  const val = pv0 => { const r = runScenario({ ...input, pv0 }); return basis === 'runRate' ? r.runRate : r.cumulativeIncome; };
  let lo = 0, hi = 1_000;
  while (val(hi) < target) { hi *= 2; if (hi > 1e12) return null; }
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (val(mid) >= target) hi = mid; else lo = mid; }
  return Math.ceil(hi);
}

export function requiredGrowth(input, { basis = 'cumulative', target = TARGET } = {}) {
  const val = g => { const r = runScenario({ ...input, pvGrowth: g }); return basis === 'runRate' ? r.runRate : r.cumulativeIncome; };
  if (val(5) < target) return null;
  let lo = -0.9, hi = 5;
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (val(mid) >= target) hi = mid; else lo = mid; }
  return hi;
}

export const SENS_KEYS = ['pv0', 'pvGrowth', 'retM1', 'convNew', 'convLater', 'churn', 'price', 'rpm', 'aiCallsPerMember'];
export function sensitivity(input, pct = 0.2) {
  const a = { ...SCENARIOS.base, ...input };
  const base = runScenario(a).cumulativeIncome;
  return SENS_KEYS.map(k => {
    const lim = k === 'price' ? v => Math.min(REF.priceCeilingJPY, v) : RATES.includes(k) ? v => Math.min(1, v) : v => v;
    const lo = runScenario({ ...a, [k]: lim(a[k] * (1 - pct)) }).cumulativeIncome;
    const hi = runScenario({ ...a, [k]: lim(a[k] * (1 + pct)) }).cumulativeIncome;
    return { key: k, low: lo, high: hi, swing: Math.abs(hi - lo), base };
  }).sort((x, y) => y.swing - x.swing);
}

// Plan vs actual: 'on_track' (>= 90%), 'watch' (70-90%), 'intervene' (< 70%), 'unknown' (no measurement).
// If the plan value is zero or negative (a planned loss month), a ratio is meaningless: compare the gap against
// the month's planned cost base instead (>= 0 on track, within 30% of costs watch, else intervene).
export function checkpoint(planMonth, actual) {
  const out = {};
  for (const k of ['pv', 'members', 'revenue', 'businessIncome']) {
    const plan = k === 'revenue' ? planMonth.revenue.total : planMonth[k];
    const v = actual ? actual[k] : undefined;
    if (!fin(v) || (k !== 'businessIncome' && v < 0)) { out[k] = { plan, actual: null, ratio: null, status: 'unknown' }; continue; }
    if (plan > 0) { const ratio = v / plan; out[k] = { plan, actual: v, ratio, status: ratio >= 0.9 ? 'on_track' : ratio >= 0.7 ? 'watch' : 'intervene' }; continue; }
    const gap = v - plan, scale = Math.max(1, planMonth.costs ? planMonth.costs.total : 1);
    out[k] = { plan, actual: v, ratio: null, gap, status: gap >= 0 ? 'on_track' : gap >= -0.3 * scale ? 'watch' : 'intervene' };
  }
  return out;
}

// Basic deduction for tax year 2026 (令和8年分): 1,040,000 up to total income 4.89M. Above that the 67万/62万 band
// boundaries were not confirmed, so the lower 620,000 is used (conservative). Applied to 2027 as an assumption.
export const basicDeductionFor = income => income <= 4_890_000 ? 1_040_000 : 620_000;
export const incomeTax = taxable => { const t = Math.max(0, Math.floor(taxable / 1000) * 1000); const [, r, d] = REF.incomeTaxBrackets.find(([ub]) => t <= ub); return Math.max(0, t * r - d) * 1.021; };

// Sole-proprietor personal tax estimate. SIMPLIFIED (not a tax return): flat NHI rate and cap, no other deductions,
// resident tax and business tax shown in the same year. Some inputs are unverified (source-verification-2026-12.md).
// Negative business income gives zero income tax; the national pension is still owed.
// blueDeduction 650,000 = double-entry + e-filing (a 750,000 tier from 2027 needs electronic books or invoice-data links).
export function personalTaxEstimate(businessIncome, {
  blueDeduction = 650_000, nhiRate = 0.11, nhiCap = 1_090_000, pensionYear = REF.pensionMonthlyFY2026 * 12,
  residentRate = 0.10, residentFlat = 5_000, residentBasic = 430_000, businessTaxApplies = true, businessTaxRate = 0.05, businessTaxAllowance = 2_900_000,
} = {}) {
  if (!fin(businessIncome)) throw new RangeError('Invalid income');
  const inc = Math.max(0, businessIncome);
  const afterBlue = Math.max(0, inc - Math.min(blueDeduction, inc));
  const nhi = Math.min(nhiCap, Math.max(0, afterBlue - 430_000) * nhiRate);
  const social = nhi + pensionYear;
  const it = incomeTax(afterBlue - social - basicDeductionFor(afterBlue));
  const taxableRes = Math.max(0, afterBlue - social - residentBasic);
  const residentTax = taxableRes > 0 ? taxableRes * residentRate + residentFlat : 0;
  const businessTax = businessTaxApplies ? Math.max(0, inc - businessTaxAllowance) * businessTaxRate : 0;
  const total = it + residentTax + businessTax + social;
  return { businessIncome, incomeTax: it, residentTax, businessTax, socialInsurance: social, total, afterTax: businessIncome - total,
    note: 'Estimate only. Brackets = national income tax quick table; deductions and insurance rates are assumptions.' };
}

export function allScenarios() {
  return Object.fromEntries(Object.entries(SCENARIOS).map(([k, s]) => {
    const r = runScenario(s);
    return [k, { label: s.label, cumulativeIncome: r.cumulativeIncome, runRate: r.runRate, cumulativeCash: r.cumulativeCash, minCumulativeCash: r.minCumulativeCash,
      success: r.founderSuccess.met, openingCashNeeded: r.founderSuccess.openingCashNeeded, requiredPv0Success: requiredPv0(s, { basis: 'success' }), exitPv: r.months[11].pv, exitMembers: r.months[11].members, lossMonths: r.lossMonths, meetsCumulative: r.meetsCumulative, meetsRunRate: r.meetsRunRate,
      requiredPv0: requiredPv0(s), requiredPv0RunRate: requiredPv0(s, { basis: 'runRate' }), requiredGrowth: requiredGrowth(s) }];
  }));
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const fmt = n => n === null ? '—' : Math.round(n).toLocaleString('ja-JP');
  for (const [, r] of Object.entries(allScenarios()))
    console.log(`${r.label}: 目標の達成（累計＋現金＋税の備え＋続くか）${r.success ? '○' : '×'} / 達成に要る初月PV ${fmt(r.requiredPv0Success)}（現金が足りない月をなくす自己資金 ${fmt(r.openingCashNeeded)} 円） / 12か月の事業所得 ${fmt(r.cumulativeIncome)} 円 / 最終月×12 ${fmt(r.runRate)} 円 / 現金 ${fmt(r.cumulativeCash)}（いちばん少ない時 ${fmt(r.minCumulativeCash)}）/ 最終月PV ${fmt(r.exitPv)} / 有料会員 ${fmt(r.exitMembers)} / 赤字の月 ${r.lossMonths.join(',') || 'なし'} / 目標に必要な初月PV（累計）${fmt(r.requiredPv0)} / 必要な月の伸び ${r.requiredGrowth === null ? '—' : (r.requiredGrowth * 100).toFixed(1) + '%'}`);
}
