import {plannedAiCalls} from './pricing-model.mjs';
// Validate aggregate observations without collecting or transmitting private data.
export function validateObservations(record,{asOfJstDate=null}={}){
  if(!record||typeof record!=='object')throw new RangeError('Missing record');
  const p=record.period||{},s=record.source||{},o=record.observations||{};
  const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
  // Optional explicit reporting date: only completed JST calendar days are eligible.
  // No system-clock dependence; callers must supply the authoritative reporting date.
  const cutoffReady=asOfJstDate===null||date(asOfJstDate)&&date(p.to)&&p.to<asOfJstDate;
  const periodReady=date(p.from)&&date(p.to)&&p.from<=p.to&&p.timezone==='Asia/Tokyo'&&cutoffReady;
  const counts=['visits','views','registeredAccounts','recordedAiCalls','recordedAiRejections','paidMembers'];
  const amounts=['billedAiJPY','grossRevenueJPY'];
  const missing=[],invalid=[];
  for(const k of [...counts,...amounts]){
    const v=o[k];
    if(v==null)missing.push(k);
    else if(!Number.isFinite(v)||v<0||(counts.includes(k)&&!Number.isSafeInteger(v)))invalid.push(k);
  }
  const costReady=invalid.length===0&&periodReady&&s.billingScopeMatched===true&&typeof s.billingProvider==='string'&&s.billingProvider.trim().length>0&&typeof s.adminAggregate==='string'&&s.adminAggregate.trim().length>0&&Number.isSafeInteger(o.recordedAiCalls)&&o.recordedAiCalls>0&&Number.isFinite(o.billedAiJPY)&&o.billedAiJPY>=0;
  return {periodReady,missing,invalid,costReady,aiUnitCost:costReady?o.billedAiJPY/o.recordedAiCalls:null};
}

// No planning allowance if the measured period or billing scope is unverified.
export function planFromObservations(record,{monthlyBudgetJPY,safetyMultiplier=2,maxCalls,asOfJstDate=null}={}){
  const v=validateObservations(record,{asOfJstDate});
  if(!v.costReady||v.invalid.length)return null;
  return plannedAiCalls({monthlyBudgetJPY,unitCostJPY:v.aiUnitCost,safetyMultiplier,maxCalls});
}
