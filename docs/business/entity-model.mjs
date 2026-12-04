// Game Kid/s: sole proprietor vs 合同会社 (GK) vs 株式会社 (KK), planning tool only (2026-12-04).
// Input = the monthly operatingProfit stream from financial-model.mjs (before founder compensation).
// Output keeps five things apart: founder compensation, corporate profit, taxes, social insurance, cash reserve.
// Every rate below is either verified (see source-verification-2026-12.md) or marked ASSUMPTION. This is not tax
// advice: a 税理士 must confirm before any decision. Tokyo (23 wards) is assumed for local corporate taxes.
import { TARGET, personalTaxEstimate, incomeTax, basicDeductionFor } from './financial-model.mjs';

export const ENTITY_REF = {
  formation: { kk: 150_000 + 30_000, gk: 60_000, sole: 0 },  // registration tax minimums + KK articles certification (30-50k; 15k only in narrow cases); electronic articles = no stamp
  kkPublicNoticeYear: 70_000,      // ASSUMPTION: 官報 settlement notice for a KK (GK has no duty)
  accountantYear: 300_000,         // ASSUMPTION: 税理士 fee for a small company (sole: 0, self-filed)
  health: 0.0985, childSupport: 0.0023, pension: 0.183,   // Tokyo 協会けんぽ from 2026-03, 子ども・子育て支援金 from 2026-04, 厚生年金 (each half employer / half employee)
  pensionCap: m => m >= 9 ? 680_000 : 650_000,            // standard monthly remuneration cap; 680k from 2027-09 (plan month 9)
  healthCap: 1_390_000,            // ASSUMPTION: health cap not found in the primary sources this audit could read
  corpTaxLow: 0.15, corpTaxHigh: 0.232, corpTaxBand: 8_000_000, localCorpTax: 0.103,
  residentCorpRate: 0.07,          // ASSUMPTION: Tokyo 法人住民税法人税割 for a small company
  perCapita: 70_000,               // 均等割, owed even with a loss
  bizTax: [[4_000_000, 0.035], [8_000_000, 0.053], [Infinity, 0.07]], specialBizTax: 0.37,
};

// 給与所得控除 for 2026-2027 (minimum 740,000 while salary <= 2.2M).
export function salaryDeduction(s) {
  if (s <= 2_200_000) return Math.min(s, 740_000);
  if (s <= 3_600_000) return s * 0.3 + 80_000;
  if (s <= 6_600_000) return s * 0.2 + 440_000;
  if (s <= 8_500_000) return s * 0.1 + 1_100_000;
  return 1_950_000;
}

export function corporateTax(profit) {
  const R = ENTITY_REF;
  if (profit <= 0) return { corp: 0, local: 0, resident: R.perCapita, business: 0, special: 0, total: R.perCapita };
  const corp = Math.min(profit, R.corpTaxBand) * R.corpTaxLow + Math.max(0, profit - R.corpTaxBand) * R.corpTaxHigh;
  const local = corp * R.localCorpTax, resident = corp * R.residentCorpRate + R.perCapita;
  let business = 0, prev = 0;
  for (const [ub, r] of R.bizTax) { business += Math.max(0, Math.min(profit, ub) - prev) * r; prev = ub; if (profit <= ub) break; }
  const special = business * R.specialBizTax;
  return { corp, local, resident, business, special, total: corp + local + resident + business + special };
}

// Social insurance on a fixed monthly compensation (directors: no employment insurance; under 40: no 介護).
export function socialOnComp(c, m) {
  const R = ENTITY_REF;
  const h = Math.min(c, R.healthCap) * (R.health + R.childSupport), p = Math.min(c, R.pensionCap(m)) * R.pension;
  return { employer: (h + p) / 2, employee: (h + p) / 2 };
}

// Employee personal tax on a year of compensation (estimate; resident tax charged the following year, shown here for comparison).
export function salaryTaxEstimate(gross, employeeSocial) {
  const inc = Math.max(0, gross - salaryDeduction(gross));
  const it = incomeTax(inc - employeeSocial - basicDeductionFor(inc));
  const resTaxable = Math.max(0, inc - employeeSocial - 430_000);
  const resident = resTaxable > 0 ? resTaxable * 0.10 + 5_000 : 0;
  return { salaryIncome: inc, incomeTax: it, residentTax: resident, total: it + resident };
}

// Compare entities. Input: the months from financial-model.mjs runScenario (operatingProfit for profit/tax, cash for the
// real payment timing). comp = fixed monthly founder compensation (定期同額: set within 3 months of the fiscal year start,
// not raised mid-year). capital = money the founder puts into the company at formation; liabilities = unpaid bills/loans
// taken over at the start. Corporate tax is paid ~2 months after the year end, so it is a LIABILITY at the end of the plan.
// Success for a company needs: compensation >= TARGET, company cash >= 0 in every month, cash after the corporate tax
// liability >= 0, and the last 3 months' cash flow covers compensation + employer insurance + fixed costs (sustainable).
export const SIMPLIFIED = '簡略化した計算：1年を12か月の計画期間で代用・源泉徴収や住民税の納付時期は考えない・均等割と標準の税率だけ・介護保険と雇用保険なし（40歳未満の役員1人）・税理士の確認前';
export const UNVERIFIED = ['健康保険の標準報酬の上限 139万円', '東京都の法人住民税の法人税割 7%', '税理士の費用 年30万円', '株式会社の官報の決算公告 年7万円', '基礎控除の67万円の段階・扶養の新しい上限', '均等割 7万円（おそらく）'];
export function compareEntities(months, { comp = 850_000, capital = 0, liabilities = 0, soleOpeningCash = 0 } = {}) {
  const R = ENTITY_REF;
  if (typeof months[0] === 'number') months = months.map(p => ({ operatingProfit: p, cash: p }));   // profits only: cash = profit (no timing)
  const profits = months.map(m => m.operatingProfit), sumP = profits.reduce((s, x) => s + x, 0);
  const sole = personalTaxEstimate(sumP);
  let sc = soleOpeningCash - liabilities; const soleBal = months.map(m => (sc += m.cash));
  const soleLast3 = months.slice(-3).reduce((s, m) => s + m.cash, 0) / 3;
  const soleChecks = { target: sumP >= TARGET, cashEveryMonth: Math.min(...soleBal) >= 0, cashAfterLiabilities: soleBal[11] >= sole.total, sustainable: soleLast3 > 0 };
  const out = { sole: { entity: 'sole', label: '個人事業', founderPreTax: sumP, founderComp: null, corporateProfit: null,
    corporateTax: 0, socialInsurance: sole.socialInsurance, personalTax: sole.incomeTax + sole.residentTax + sole.businessTax,
    founderAfterTax: sole.afterTax, cashReserve: soleBal[11], liabilitiesAtEnd: sole.total, cashShortMonths: soleBal.map((b, m) => b < 0 ? m : -1).filter(m => m >= 0),
    setupCost: 0, meetsTarget: sumP >= TARGET, checks: soleChecks, success: Object.values(soleChecks).every(Boolean) } };
  for (const e of ['gk', 'kk']) {
    let cash = capital - liabilities - R.formation[e], erSI = 0, eeSI = 0; const short = [], bal = [];
    const fixed = R.accountantYear / 12 + (e === 'kk' ? R.kkPublicNoticeYear / 12 : 0);
    months.forEach((m, i) => {
      const s = socialOnComp(comp, i); erSI += s.employer; eeSI += s.employee;
      cash += m.cash - comp - s.employer - fixed;      // company pays the gross salary (employee part withheld and paid on)
      bal.push(cash); if (cash < 0) short.push(i);
    });
    const corpProfit = sumP - comp * 12 - erSI - fixed * 12 - R.formation[e];
    const ct = corporateTax(corpProfit);
    const st = salaryTaxEstimate(comp * 12, eeSI);
    const monthlyNeed = comp + socialOnComp(comp, 11).employer + fixed;
    const last3 = months.slice(-3).reduce((s, m) => s + m.cash, 0) / 3;
    const checks = { target: comp * 12 >= TARGET, cashEveryMonth: short.length === 0, cashAfterLiabilities: cash - ct.total >= 0, sustainable: last3 >= monthlyNeed };
    out[e] = { entity: e, label: e === 'gk' ? '合同会社' : '株式会社', founderPreTax: comp * 12, founderComp: comp * 12,
      corporateProfit: corpProfit, corporateTax: ct.total, socialInsurance: erSI + eeSI, personalTax: st.total,
      founderAfterTax: comp * 12 - eeSI - st.total, cashReserve: cash - ct.total, liabilitiesAtEnd: ct.total, cashShortMonths: short, setupCost: R.formation[e],
      meetsTarget: comp * 12 >= TARGET, checks, success: Object.values(checks).every(Boolean), capitalNeeded: Math.max(0, -Math.min(...bal)) + capital };
  }
  return out;
}

// Operating profit (before compensation) needed so the founder reaches the target and the company does not lose money.
export function requiredProfitForTarget(entity, { target = TARGET } = {}) {
  if (entity === 'sole') return target;
  const R = ENTITY_REF, comp = target / 12;
  let erSI = 0; for (let m = 0; m < 12; m++) erSI += socialOnComp(comp, m).employer;
  return target + erSI + R.accountantYear + (entity === 'kk' ? R.kkPublicNoticeYear : 0) + R.formation[entity] + R.perCapita;
}

if (typeof process !== 'undefined' && import.meta.url === `file://${process.argv[1]}`) {
  const { runScenario, SCENARIOS } = await import('./financial-model.mjs');
  const f = n => n === null ? '—' : Math.round(n).toLocaleString('ja-JP');
  for (const e of ['sole', 'gk', 'kk']) console.log(`目標に必要な事業の利益（報酬の前）${e}: ${f(requiredProfitForTarget(e))} 円`);
  for (const [k, s] of Object.entries(SCENARIOS)) {
    const c = compareEntities(runScenario(s).months);
    for (const e of Object.values(c)) console.log(`${s.label}/${e.label}: 目標の達成 ${e.success ? '○' : '×'} / 本人の税引前 ${f(e.founderPreTax)} / 会社の利益 ${f(e.corporateProfit)} / 法人の税 ${f(e.corporateTax)} / 社会保険 ${f(e.socialInsurance)} / 本人の税 ${f(e.personalTax)} / 手取り ${f(e.founderAfterTax)} / 会社の現金 ${f(e.cashReserve)} / 現金不足の月 ${e.cashShortMonths.length}`);
  }
}
