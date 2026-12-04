// Game Kid/s 12-month financial model (planning tool only).
// No network, billing, analytics or user data. Every input is an ASSUMPTION unless a caller
// passes measured values. Amounts are JPY. Month 0 = 2026-12 (plan start), month 11 = 2027-11.
//
// Definitions used throughout (kept separate on purpose):
//   revenue        = ad + subscription (net of refunds, excl. consumption tax) + affiliate + donations
//   operatingProfit= revenue - operating costs (infra, AI, payment fees, domain, tools, professional fees)
//   cash           = money actually received in the month (ads paid one month later, above a payout threshold)
//   businessIncome = operatingProfit for a sole proprietor (事業所得 before blue-return deduction)
//   personalPreTax = businessIncome (the founder's "personal pre-tax income" target is measured on this)
//   afterTaxEstimate = businessIncome - estimated income tax, resident tax, business tax and social insurance
// The founder target (JPY 10,000,000 personal pre-tax income by 2027-12-03) is evaluated two ways:
//   cumulative = sum of businessIncome over the 12 plan months (2026-12..2027-11)
//   runRate    = final month businessIncome x 12

export const PLAN_START = '2026-12';
export const TARGET = 10_000_000;

export const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const y = 2026 + Math.floor((11 + i) / 12), m = ((11 + i) % 12) + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
});

// Sourced reference values (see docs/business/research-2026-12.md). Not measured for Game Kid/s.
export const REF = {
  stripeJpCardFee: 0.036,          // Stripe Japan domestic card fee (third-party check 2026-07-28)
  workersPaidUSD: 5,               // Cloudflare Workers Paid minimum per month
  game8AdFreeJPY: 200,             // Game8 premium (ad-free) monthly price, beta
  priceCeilingJPY: 500,            // existing internal price ceiling (monetization-release-gates.md)
  freemiumGood: [0.03, 0.05],      // ChartMogul 2026: "good" self-serve freemium conversion (SaaS, not games)
  incomeTaxBrackets: [             // national income tax (所得税) quick table: [upper bound, rate, deduction]
    [1_949_000, 0.05, 0], [3_299_000, 0.10, 97_500], [6_949_000, 0.20, 427_500], [8_999_000, 0.23, 636_000],
    [17_999_000, 0.33, 1_536_000], [39_999_000, 0.40, 2_796_000], [Infinity, 0.45, 4_796_000]],
};

// Scenario assumptions. pv0 is a PLACEHOLDER: replace it with the measured 30-day 表示回数 from the admin screen.
export const SCENARIOS = {
  conservative: {
    label: '慎重', pv0: 30_000, pvGrowth: 0.06, pagesPerVisit: 2.2, visitsPerUser: 2.5,
    adStartMonth: 4, rpm: 150, adCoverage: 0.6,
    subStartMonth: 6, price: 300, paidConv: 0.002, churn: 0.12, refundRate: 0.02,
    affStartMonth: 4, affRevPer1000PV: 10, donationPerMonth: 0,
    aiPerMember: 30, freeAiPerMonth: 1_000, fixedJPY: 2_500, oneOff: { 0: 3_000, 3: 30_000 },
    usdJpy: 155, consumptionTax: 0, adPayoutThreshold: 8_000,
  },
  base: {
    label: '基本', pv0: 100_000, pvGrowth: 0.12, pagesPerVisit: 2.5, visitsPerUser: 3,
    adStartMonth: 3, rpm: 300, adCoverage: 0.75,
    subStartMonth: 4, price: 480, paidConv: 0.005, churn: 0.08, refundRate: 0.02,
    affStartMonth: 3, affRevPer1000PV: 20, donationPerMonth: 5_000,
    aiPerMember: 40, freeAiPerMonth: 5_000, fixedJPY: 4_000, oneOff: { 0: 3_000, 2: 50_000 },
    usdJpy: 155, consumptionTax: 0, adPayoutThreshold: 8_000,
  },
  aggressive: {
    label: '積極', pv0: 300_000, pvGrowth: 0.18, pagesPerVisit: 2.8, visitsPerUser: 3.5,
    adStartMonth: 2, rpm: 450, adCoverage: 0.85,
    subStartMonth: 3, price: 500, paidConv: 0.01, churn: 0.06, refundRate: 0.02,
    affStartMonth: 2, affRevPer1000PV: 30, donationPerMonth: 10_000,
    aiPerMember: 50, freeAiPerMonth: 15_000, fixedJPY: 8_000, oneOff: { 0: 3_000, 1: 80_000 },
    usdJpy: 155, consumptionTax: 0, adPayoutThreshold: 8_000,
  },
};

const fin = v => Number.isFinite(v);
function check(a) {
  const nums = ['pv0', 'pvGrowth', 'pagesPerVisit', 'visitsPerUser', 'rpm', 'adCoverage', 'price', 'paidConv', 'churn', 'refundRate',
    'affRevPer1000PV', 'donationPerMonth', 'aiPerMember', 'freeAiPerMonth', 'fixedJPY', 'usdJpy', 'consumptionTax', 'adPayoutThreshold',
    'adStartMonth', 'subStartMonth', 'affStartMonth'];
  for (const k of nums) if (!fin(a[k])) throw new RangeError(`Invalid ${k}`);
  if (a.pv0 < 0 || a.pvGrowth < -0.9 || a.pvGrowth > 5 || a.pagesPerVisit < 1 || a.visitsPerUser < 1) throw new RangeError('Invalid traffic');
  if (a.price < 0 || a.price > REF.priceCeilingJPY) throw new RangeError('Price outside the JPY 0-500 ceiling');
  for (const k of ['adCoverage', 'paidConv', 'churn', 'refundRate', 'consumptionTax']) if (a[k] < 0 || a[k] > 1) throw new RangeError(`Invalid ${k}`);
}

// One 12-month run. overrides lets a caller replace any month's measured value: {pv:{0:123456}}.
export function runScenario(input, { overrides = {} } = {}) {
  const a = { ...SCENARIOS.base, ...input };
  check(a);
  const months = [];
  let members = 0, cumIncome = 0, cumCash = 0, adAccrued = 0, adUnpaid = 0; const affQ = [];
  for (let i = 0; i < 12; i++) {
    const pv = overrides.pv && fin(overrides.pv[i]) ? overrides.pv[i] : Math.round(a.pv0 * (1 + a.pvGrowth) ** i);
    const visits = pv / a.pagesPerVisit, users = visits / a.visitsPerUser;
    const adOn = i >= a.adStartMonth, subOn = i >= a.subStartMonth, affOn = i >= a.affStartMonth;
    const paidShare = users > 0 ? Math.min(1, members / users) : 0;
    // Paying members see no ads (the paid value includes ad-free), so ad inventory shrinks.
    const ad = adOn ? pv * (1 - paidShare) * a.adCoverage * a.rpm / 1000 : 0;
    const newPaid = subOn ? users * a.paidConv : 0;
    members = subOn ? members * (1 - a.churn) + newPaid : 0;
    const gross = members * a.price;
    const subNet = gross * (1 - a.refundRate) / (1 + a.consumptionTax);
    const aff = affOn ? pv * a.affRevPer1000PV / 1000 : 0;
    const donation = i >= 1 ? a.donationPerMonth : 0;
    const revenue = ad + subNet + aff + donation;
    const paymentFees = (gross + donation) * REF.stripeJpCardFee;
    const infra = a.fixedJPY + (members > 0 || pv > 3_000_000 ? REF.workersPaidUSD * a.usdJpy : 0);
    const ai = members * a.aiPerMember + a.freeAiPerMonth;
    const oneOff = a.oneOff && fin(a.oneOff[i]) ? a.oneOff[i] : 0;
    const costs = paymentFees + infra + ai + oneOff;
    const operatingProfit = revenue - costs;
    // Cash: ad revenue accrues and is paid the following month once the balance reaches the threshold.
    let adPaid = 0;
    if (adUnpaid >= a.adPayoutThreshold) { adPaid = adUnpaid; adUnpaid = 0; }
    adUnpaid += ad; adAccrued += ad;
    // Affiliate commissions are paid about two months later (assumption).
    affQ.push(aff); const affPaid = affQ.length > 2 ? affQ.shift() : 0;
    const cash = adPaid + subNet + affPaid + donation - costs;
    cumIncome += operatingProfit; cumCash += cash;
    months.push({ month: MONTHS[i], pv, visits: Math.round(visits), users: Math.round(users), members: Math.round(members),
      revenue: { ad, sub: subNet, aff, donation, total: revenue }, costs: { paymentFees, infra, ai, oneOff, total: costs },
      operatingProfit, businessIncome: operatingProfit, cumulativeIncome: cumIncome, cash, cumulativeCash: cumCash });
  }
  const last = months[11];
  return { assumptions: a, months, cumulativeIncome: cumIncome, runRate: last.businessIncome * 12,
    cumulativeCash: cumCash, adUnpaidAtEnd: adUnpaid, affiliateUnpaidAtEnd: affQ.reduce((x, y) => x + y, 0), meetsCumulative: cumIncome >= TARGET, meetsRunRate: last.businessIncome * 12 >= TARGET };
}

// Reverse calculation: the smallest starting monthly PV (keeping growth and all other assumptions) that reaches the target.
export function requiredPv0(input, { basis = 'cumulative', target = TARGET } = {}) {
  const val = pv0 => { const r = runScenario({ ...input, pv0 }); return basis === 'runRate' ? r.runRate : r.cumulativeIncome; };
  let lo = 0, hi = 1_000;
  while (val(hi) < target) { hi *= 2; if (hi > 1e12) return null; }
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (val(mid) >= target) hi = mid; else lo = mid; }
  return Math.ceil(hi);
}

// Same, but solves for the monthly growth rate with a fixed starting PV.
export function requiredGrowth(input, { basis = 'cumulative', target = TARGET } = {}) {
  const val = g => { const r = runScenario({ ...input, pvGrowth: g }); return basis === 'runRate' ? r.runRate : r.cumulativeIncome; };
  if (val(5) < target) return null;
  let lo = -0.9, hi = 5;
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (val(mid) >= target) hi = mid; else lo = mid; }
  return hi;
}

// One-at-a-time sensitivity: cumulative income when each driver moves by +-pct.
export function sensitivity(input, pct = 0.2) {
  const base = runScenario(input).cumulativeIncome;
  return ['pv0', 'pvGrowth', 'rpm', 'adCoverage', 'paidConv', 'churn', 'price', 'aiPerMember'].map(k => {
    const a = { ...SCENARIOS.base, ...input };
    const lim = k === 'price' ? v => Math.min(REF.priceCeilingJPY, v) : k === 'churn' || k === 'adCoverage' || k === 'paidConv' ? v => Math.min(1, v) : v => v;
    const lo = runScenario({ ...a, [k]: lim(a[k] * (1 - pct)) }).cumulativeIncome;
    const hi = runScenario({ ...a, [k]: lim(a[k] * (1 + pct)) }).cumulativeIncome;
    return { key: k, low: lo, high: hi, swing: Math.abs(hi - lo), base };
  }).sort((x, y) => y.swing - x.swing);
}

// Intervention thresholds: compare measured monthly values with the plan.
// Returns 'on_track' (>= 90%), 'watch' (70-90%), 'intervene' (< 70%) or 'unknown' (no measurement).
export function checkpoint(planMonth, actual) {
  const out = {};
  for (const k of ['pv', 'members', 'revenue', 'businessIncome']) {
    const plan = k === 'revenue' ? planMonth.revenue.total : planMonth[k];
    const v = actual ? actual[k] : undefined;
    if (!fin(v) || v < 0) { out[k] = { plan, actual: null, ratio: null, status: 'unknown' }; continue; }
    const ratio = plan > 0 ? v / plan : null;
    out[k] = { plan, actual: v, ratio, status: ratio === null ? 'unknown' : ratio >= 0.9 ? 'on_track' : ratio >= 0.7 ? 'watch' : 'intervene' };
  }
  return out;
}

// Rough personal tax estimate for a sole proprietor (ASSUMPTIONS, confirm with the tax office or a 税理士).
// blueDeduction 650,000 requires double-entry books and e-Tax. basicDeduction 580,000 (2025 reform, simplified:
// the temporary higher amounts for lower incomes are ignored). businessTax applies only if the activity is a
// listed business type (unverified for this service). Social insurance = National Health Insurance + National Pension.
export function personalTaxEstimate(businessIncome, {
  blueDeduction = 650_000, basicDeduction = 580_000, nhiRate = 0.11, nhiCap = 1_090_000, pensionYear = 210_000,
  residentRate = 0.10, residentFlat = 5_000, businessTaxApplies = true, businessTaxRate = 0.05, businessTaxAllowance = 2_900_000,
} = {}) {
  if (!fin(businessIncome)) throw new RangeError('Invalid income');
  const inc = Math.max(0, businessIncome);
  const afterBlue = Math.max(0, inc - Math.min(blueDeduction, inc));
  const nhi = Math.min(nhiCap, Math.max(0, afterBlue - 430_000) * nhiRate);
  const social = nhi + (inc > 0 ? pensionYear : 0);
  const taxableNat = Math.max(0, Math.floor((afterBlue - social - basicDeduction) / 1000) * 1000);
  const [, rate, ded] = REF.incomeTaxBrackets.find(([ub]) => taxableNat <= ub);
  const incomeTax = Math.max(0, taxableNat * rate - ded) * 1.021;
  const taxableRes = Math.max(0, afterBlue - social - (basicDeduction - 50_000)); // resident basic deduction is lower
  const residentTax = taxableRes > 0 ? taxableRes * residentRate + residentFlat : 0;
  const businessTax = businessTaxApplies ? Math.max(0, inc - businessTaxAllowance) * businessTaxRate : 0;
  const total = incomeTax + residentTax + businessTax + social;
  return { businessIncome: inc, incomeTax, residentTax, businessTax, socialInsurance: social, total, afterTax: inc - total,
    note: 'Estimate only. Brackets are the national income tax quick table; deductions and insurance rates are assumptions.' };
}

export function allScenarios() {
  return Object.fromEntries(Object.entries(SCENARIOS).map(([k, s]) => {
    const r = runScenario(s);
    return [k, { label: s.label, cumulativeIncome: r.cumulativeIncome, runRate: r.runRate, cumulativeCash: r.cumulativeCash,
      exitPv: r.months[11].pv, exitMembers: r.months[11].members, meetsCumulative: r.meetsCumulative, meetsRunRate: r.meetsRunRate,
      requiredPv0: requiredPv0(s), requiredPv0RunRate: requiredPv0(s, { basis: 'runRate' }), requiredGrowth: requiredGrowth(s) }];
  }));
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const fmt = n => n === null ? '—' : Math.round(n).toLocaleString('ja-JP');
  for (const [k, r] of Object.entries(allScenarios()))
    console.log(`${r.label}: 12か月の事業所得 ${fmt(r.cumulativeIncome)} 円 / 最終月×12 ${fmt(r.runRate)} 円 / 現金 ${fmt(r.cumulativeCash)} 円 / 最終月PV ${fmt(r.exitPv)} / 有料会員 ${fmt(r.exitMembers)} / 目標に必要な初月PV（累計）${fmt(r.requiredPv0)}・（年換算）${fmt(r.requiredPv0RunRate)} / 必要な月の伸び ${r.requiredGrowth === null ? '—' : (r.requiredGrowth * 100).toFixed(1) + '%'}`);
}
