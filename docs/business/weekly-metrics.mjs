// Offline aggregate only. Input: authorized admin quota response; no network or persistence.
// Missing or invalid observations remain null; visits are not unique users.
export function summarizeWeek(days,dates){
  if(!days||typeof days!=='object'||Array.isArray(days)||!Array.isArray(dates)||dates.length!==7||new Set(dates).size!==7||dates.some(d=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)))throw new RangeError('Expected seven distinct date labels');
  const times=dates.map(d=>Date.parse(d+'T00:00:00Z'));
  if(times.some((t,i)=>!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==dates[i])||times.some((t,i)=>i>0&&t-times[i-1]!==86400000))throw new RangeError('Expected seven consecutive calendar dates in ascending order');
  const out={};
  for(const key of ['visit','view','req','ai','ai_ng']){
    const values=dates.map(d=>days[d]?.[key]);
    const valid=values.filter(v=>Number.isSafeInteger(v)&&v>=0);
    const sum=valid.reduce((a,b)=>a+b,0);
    out[key]={observedDays:valid.length,total:valid.length===7&&Number.isSafeInteger(sum)?sum:null};
  }
  return out;
}


// Worker hits.js aiTick records 429/503 in ai_ng and all other statuses in ai.
// These are disjoint recorded outcomes, not a user or successful-call rate.
export function recordedRejectionRatio(summary){
  const a=summary?.ai,b=summary?.ai_ng;
  if(a?.observedDays!==7||b?.observedDays!==7||!Number.isSafeInteger(a.total)||!Number.isSafeInteger(b.total)||a.total<0||b.total<0)return null;
  const total=a.total+b.total;
  return Number.isSafeInteger(total)&&total>0?b.total/total:null;
}

// Actual billed AI spend for a matching reporting period, supplied manually.
// Never infer invoices from request counts. A missing invoice remains unknown.
export function observedAiUnitCost({billedJPY=null,recordedCalls=null,samePeriod=false}={}){
  if(samePeriod!==true||!Number.isFinite(billedJPY)||billedJPY<0||!Number.isSafeInteger(recordedCalls)||recordedCalls<=0)return null;
  return billedJPY/recordedCalls;
}

// Compare adjacent, complete calendar weeks from the same authorized aggregate.
// A missing observation is never treated as zero; zero baselines have no growth rate.
export function compareWeeks(days,previousDates,currentDates,{sameScope=false}={}){
  const previous=summarizeWeek(days,previousDates),current=summarizeWeek(days,currentDates);
  if(Date.parse(currentDates[0]+'T00:00:00Z')-Date.parse(previousDates[6]+'T00:00:00Z')!==86400000)throw new RangeError('Expected adjacent reporting weeks');
  const metrics={};
  for(const key of Object.keys(previous)){
    const before=previous[key].total,after=current[key].total;
    const comparable=sameScope===true&&before!==null&&after!==null;
    metrics[key]={previous:before,current:after,delta:comparable?after-before:null,relativeChange:comparable&&before>0?(after-before)/before:null};
  }
  return metrics;
}

// Local dashboard view model. No network, persistence, or invented observations.
export function weeklyDashboard(days,previousDates,currentDates,{sameScope=false,asOfJstDate=null}={}){
  if(asOfJstDate!==null){
    const t=typeof asOfJstDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(asOfJstDate)?Date.parse(asOfJstDate+'T00:00:00Z'):NaN;
    if(!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==asOfJstDate||!Array.isArray(currentDates)||currentDates.length!==7||currentDates[6]>=asOfJstDate)throw new RangeError('Dashboard requires completed JST reporting days');
  }
  const current=summarizeWeek(days,currentDates),comparison=compareWeeks(days,previousDates,currentDates,{sameScope});
  const labels={visit:'訪問回数（ユニーク人数ではない）',view:'閲覧回数',req:'推定リクエスト数',ai:'AI記録（429/503以外）',ai_ng:'AI拒否記録（429/503）'};
  return {period:{from:currentDates[0],to:currentDates[6],timezone:'Asia/Tokyo'},rows:Object.keys(labels).map(key=>({key,label:labels[key],observedDays:current[key].observedDays,...comparison[key]})),recordedRejectionRatio:recordedRejectionRatio(current),actualBilledAiJPY:null};
}
