// Standalone scenario calculator; no billing, network, user data or production changes.
// All amounts are JPY; fees use gross receipts, revenue excludes assumed consumption tax.
export function scenario({price=480,members=0,aiPerMember=0,freeAiCost=0,fixed=0,feeRate=.05,taxRate=.10,refundRate=0,otherRevenue=0}={}){
  const values=[price,members,aiPerMember,freeAiCost,fixed,feeRate,taxRate,refundRate,otherRevenue];
  if(!values.every(Number.isFinite)||values.some(v=>v<0)||price>500||!Number.isSafeInteger(members)||feeRate>1||refundRate>1)throw new RangeError('Invalid scenario');
  const gross=price*members,receipts=gross*(1-refundRate),net=receipts/(1+taxRate);
  const costs=gross*feeRate+members*aiPerMember+freeAiCost+fixed;
  const profit=net+otherRevenue-costs;
  const annualizedProfit=profit*12;
  if(![gross,receipts,net,costs,profit,annualizedProfit].every(Number.isFinite))throw new RangeError('Scenario exceeds finite numeric range');
  return {gross,net,costs,monthlyProfit:profit,annualizedProfit};
}


// Minimum average paid membership for a hypothetical annual operating profit.
export function requiredMembers(options={},annualTarget=10000000){
  if(!Number.isFinite(annualTarget)||annualTarget<0)throw new RangeError('Invalid annual target');
  const zero=scenario({...options,members:0});
  const price=options.price===undefined?480:options.price;
  const refund=options.refundRate===undefined?0:options.refundRate;
  const tax=options.taxRate===undefined?.10:options.taxRate;
  const fee=options.feeRate===undefined?.05:options.feeRate;
  const ai=options.aiPerMember===undefined?0:options.aiPerMember;
  // Compute marginal contribution directly, avoiding subtraction of large fixed costs.
  const contribution=price*(1-refund)/(1+tax)-price*fee-ai;
  if(zero.annualizedProfit>=annualTarget)return 0;
  if(contribution<=0)return null;
  const n=Math.ceil((annualTarget/12-zero.monthlyProfit)/contribution);
  if(!Number.isSafeInteger(n)||n<1)return null;
  // Verify the threshold with the same scenario arithmetic used for reporting.
  // If numeric precision prevents verifying the minimum, return unknown.
  for(const k of [n-1,n,n+1]){
    if(!Number.isSafeInteger(k)||k<1)continue;
    try{if(scenario({...options,members:k}).annualizedProfit>=annualTarget&&scenario({...options,members:k-1}).annualizedProfit<annualTarget)return k;}catch(e){if(!(e instanceof RangeError))throw e;}
  }
  return null;
}


// Maximum average AI cost per paid member under an annual profit target.
// Null means there are no paying members or the target cannot be met even at zero AI cost.
export function aiCostCeiling(options={},annualTarget=0){
  if(!Number.isFinite(annualTarget)||annualTarget<0)throw new RangeError('Invalid annual target');
  const base=scenario({...options,aiPerMember:0});
  const members=options.members??0;
  if(!members)return null;
  const ceiling=(base.monthlyProfit-annualTarget/12)/members;
  if(base.annualizedProfit<annualTarget)return null;
  const n=Math.max(0,Math.floor(ceiling));
  if(!Number.isSafeInteger(n))return null;
  // Verify the integer ceiling and its next higher value against reporting arithmetic.
  for(const k of [n+1,n,n-1]){
    if(!Number.isSafeInteger(k)||k<0||!Number.isSafeInteger(k+1))continue;
    try{if(scenario({...options,aiPerMember:k}).annualizedProfit>=annualTarget&&scenario({...options,aiPerMember:k+1}).annualizedProfit<annualTarget)return k;}catch(e){if(!(e instanceof RangeError))throw e;}
  }
  return null;
}


// Actual cumulative scenario, not the final month's annualized run rate.
// Each month has its own average paid membership, revenue and costs.
export function annualTrajectory(months){
  if(!Array.isArray(months)||months.length!==12||months.some(m=>!m||typeof m!=='object'||Array.isArray(m)))throw new RangeError('Expected twelve monthly scenarios');
  const results=months.map(m=>scenario(m));
  const cumulativeProfit=results.reduce((sum,m)=>sum+m.monthlyProfit,0);
  const exitAnnualizedProfit=results[11].annualizedProfit;
  if(!Number.isFinite(cumulativeProfit)||!Number.isFinite(exitAnnualizedProfit))throw new RangeError('Invalid totals');
  return {months:results,cumulativeProfit,exitAnnualizedProfit};
}


// Planning estimate only: average recorded-call cost is not a hard spending cap.
// Explicit safety multiplier covers a chosen margin, not a measured tail distribution.
export function plannedAiCalls({monthlyBudgetJPY,unitCostJPY,safetyMultiplier=2,maxCalls}={}){
  if(!Number.isFinite(monthlyBudgetJPY)||monthlyBudgetJPY<0||!Number.isFinite(unitCostJPY)||unitCostJPY<=0||!Number.isFinite(safetyMultiplier)||safetyMultiplier<1||!Number.isSafeInteger(maxCalls)||maxCalls<0)return null;
  const bufferedCost=unitCostJPY*safetyMultiplier;
  if(!Number.isFinite(bufferedCost)||bufferedCost<=0)return null;
  return Math.min(maxCalls,Math.floor(monthlyBudgetJPY/bufferedCost));
}

// Hypothetical price sensitivity at constant membership and costs; not a demand forecast.
export function priceSensitivity(options={},prices=[300,390,480,500],annualTarget=10000000){
  if(!Array.isArray(prices)||prices.length===0||prices.length>20||new Set(prices).size!==prices.length)throw new RangeError('Invalid price grid');
  if(!Number.isFinite(annualTarget)||annualTarget<0)throw new RangeError('Invalid annual target');
  scenario(options);
  return prices.map(price=>{
    const opts={...options,price};
    const result=scenario(opts);
    return {price,monthlyProfit:result.monthlyProfit,annualizedProfit:result.annualizedProfit,breakEvenMembers:requiredMembers(opts,0),targetMembers:requiredMembers(opts,annualTarget),targetMonthlyGrowth:requiredMonthlyGrowth(opts,annualTarget)};
  });
}

// Minimum nonnegative monthly net additions to meet cumulative first-year profit.
// Membership starts at options.members; month 12 has eleven increments.
export function requiredMonthlyGrowth(options={},annualTarget=10000000){
  if(!Number.isFinite(annualTarget)||annualTarget<0)throw new RangeError('Invalid annual target');
  const base=scenario(options), members=options.members??0;
  const total=g=>annualTrajectory(Array.from({length:12},(_,i)=>({...options,members:members+i*g}))).cumulativeProfit;
  if(total(0)>=annualTarget)return 0;
  const {price=480,refundRate=0,taxRate=.10,feeRate=.05,aiPerMember=0}=options;
  const contribution=price*(1-refundRate)/(1+taxRate)-price*feeRate-aiPerMember;
  if(contribution<=0)return null;
  const n=Math.ceil((annualTarget-base.annualizedProfit)/(66*contribution));
  if(!Number.isSafeInteger(n))return null;
  for(const k of [n-1,n,n+1]){
    if(!Number.isSafeInteger(k)||k<1||!Number.isSafeInteger(members+11*k))continue;
    try{if(total(k)>=annualTarget&&total(k-1)<annualTarget)return k;}catch(e){if(!(e instanceof RangeError))throw e;}
  }
  return null;
}

// Hypothetical AI cost sensitivity at fixed membership and price; not a usage forecast.
export function aiCostSensitivity(options={},costs=undefined,annualTarget=10000000){
  // Include the current assumption in the default grid; preserve explicit grids.
  if(costs===undefined)costs=[...new Set([0,30,60,120,240,options.aiPerMember===undefined?0:options.aiPerMember])].sort((a,b)=>a-b);
  if(!Array.isArray(costs)||costs.length===0||costs.length>20||new Set(costs).size!==costs.length||!costs.every(v=>Number.isFinite(v)&&v>=0))throw new RangeError('Invalid AI cost grid');
  if(!Number.isFinite(annualTarget)||annualTarget<0)throw new RangeError('Invalid annual target');
  scenario(options);
  return costs.map(aiPerMember=>{
    const opts={...options,aiPerMember};
    const result=scenario(opts);
    return {aiPerMember,monthlyProfit:result.monthlyProfit,annualizedProfit:result.annualizedProfit,breakEvenMembers:requiredMembers(opts,0),targetMembers:requiredMembers(opts,annualTarget),targetMonthlyGrowth:requiredMonthlyGrowth(opts,annualTarget)};
  });
}
