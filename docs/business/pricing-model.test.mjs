import assert from 'node:assert/strict';
import {scenario,requiredMembers,aiCostCeiling,annualTrajectory,plannedAiCalls,priceSensitivity,requiredMonthlyGrowth,aiCostSensitivity} from './pricing-model.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7);
const v=scenario({price:480,members:2500,aiPerMember:60,freeAiCost:50000,fixed:100000});
near(v.gross,1200000); near(v.net,1200000/1.1);
near(v.costs,360000);near(v.monthlyProfit,1200000/1.1-360000);
near(v.annualizedProfit,v.monthlyProfit*12);
near(scenario({members:0,fixed:10000}).annualizedProfit,-120000);
near(scenario({price:500,members:100,refundRate:.1,otherRevenue:1000}).net,45000/1.1);
for(const patch of [{price:501},{members:-1},{members:1.5},{feeRate:1.1},{refundRate:1.1},{fixed:NaN},{aiPerMember:-1}])assert.throws(()=>scenario(patch),RangeError);
console.log('Pricing scenario tests passed');

for(const price of [300,390,480,500]){
  const options={price,aiPerMember:60,freeAiCost:50000,fixed:100000};
  const n=requiredMembers(options);
  assert.ok(Number.isSafeInteger(n)&&n>0);
  assert.ok(scenario({...options,members:n}).annualizedProfit>=10000000);
  assert.ok(scenario({...options,members:n-1}).annualizedProfit<10000000);
}
assert.equal(requiredMembers({price:300,aiPerMember:300}),null);
assert.equal(requiredMembers({otherRevenue:1000000}),0);
assert.throws(()=>requiredMembers({},-1),RangeError);

for(const price of [300,390,480,500]){
  const options={price,members:5000,freeAiCost:50000,fixed:100000};
  const cap=aiCostCeiling(options,10000000);
  assert.ok(Number.isSafeInteger(cap)&&cap>=0);
  assert.ok(scenario({...options,aiPerMember:cap}).annualizedProfit>=10000000);
  assert.ok(scenario({...options,aiPerMember:cap+1}).annualizedProfit<10000000);
}
assert.equal(aiCostCeiling({members:0}),null);
assert.equal(aiCostCeiling({members:1,fixed:100000}),null);
assert.throws(()=>aiCostCeiling({},-1),RangeError);

const trajectory=annualTrajectory(Array.from({length:12},(_,i)=>({price:480,members:(i+1)*100,aiPerMember:60,fixed:10000})));
near(trajectory.cumulativeProfit,7800*(480/1.1-24-60)-120000);
near(trajectory.exitAnnualizedProfit,scenario({price:480,members:1200,aiPerMember:60,fixed:10000}).annualizedProfit);
assert.ok(trajectory.cumulativeProfit<trajectory.exitAnnualizedProfit);
assert.throws(()=>annualTrajectory([]),RangeError);
assert.throws(()=>annualTrajectory(Array(12).fill(null)),RangeError);
assert.throws(()=>annualTrajectory(Array(12).fill({price:501})),RangeError);

assert.equal(plannedAiCalls({monthlyBudgetJPY:60,unitCostJPY:2,maxCalls:100}),15);
assert.equal(plannedAiCalls({monthlyBudgetJPY:60,unitCostJPY:2,maxCalls:10}),10);
assert.equal(plannedAiCalls({monthlyBudgetJPY:0,unitCostJPY:2,maxCalls:100}),0);
for(const patch of [{unitCostJPY:0},{unitCostJPY:null},{safetyMultiplier:.5},{maxCalls:1.5},{monthlyBudgetJPY:-1}])assert.equal(plannedAiCalls({monthlyBudgetJPY:60,unitCostJPY:2,maxCalls:100,...patch}),null);

// Reject numeric overflow and imprecise membership input.
for(const patch of [{members:Number.MAX_SAFE_INTEGER+1},{fixed:Number.MAX_VALUE},{otherRevenue:Number.MAX_VALUE},{members:2,aiPerMember:Number.MAX_VALUE}])assert.throws(()=>scenario(patch),RangeError);
assert.equal(plannedAiCalls({monthlyBudgetJPY:60,unitCostJPY:Number.MAX_VALUE,safetyMultiplier:2,maxCalls:100}),null);

// Exact threshold and adjacent membership must agree with the reported scenario.
for(const price of [300,390,480,500])for(const refundRate of [0,.05,.2])for(const feeRate of [.03,.05,.15]){
  const opts={price,refundRate,feeRate,aiPerMember:60,fixed:100000,freeAiCost:50000};
  const target=scenario({...opts,members:2500}).annualizedProfit;
  assert.equal(requiredMembers(opts,target),2500);
}

// Verify exact integer AI cost ceilings under varied membership and fees.
for(const price of [300,390,480,500])for(const members of [1000,2500,5000])for(const refundRate of [0,.05,.2]){
  const opts={price,members,refundRate,fixed:10000,freeAiCost:5000};
  const target=scenario({...opts,aiPerMember:60}).annualizedProfit;
  assert.equal(aiCostCeiling(opts,target),60);
}
assert.equal(aiCostCeiling({price:0,members:1,otherRevenue:1e20}),null);

const gridOptions={members:2500,aiPerMember:60,fixed:150000};
const grid=priceSensitivity(gridOptions);
assert.deepEqual(grid.map(r=>r.price),[300,390,480,500]);
for(const row of grid){
  const opts={...gridOptions,price:row.price};
  near(row.monthlyProfit,scenario(opts).monthlyProfit);
  near(row.annualizedProfit,scenario(opts).annualizedProfit);
  for(const [n,target] of [[row.breakEvenMembers,0],[row.targetMembers,10000000]]){
    assert.ok(n>0);
    assert.ok(scenario({...opts,members:n}).annualizedProfit>=target);
    assert.ok(scenario({...opts,members:n-1}).annualizedProfit<target);
  }
}
assert.equal(priceSensitivity({aiPerMember:500},[300])[0].targetMembers,null);
for(const prices of [[],[300,300],[501],['300'],null])assert.throws(()=>priceSensitivity({},prices),RangeError);
assert.throws(()=>priceSensitivity({},[300],-1),RangeError);

for(const price of [300,390,480,500])for(const members of [0,100,2500]){
  const opts={price,members,aiPerMember:60,fixed:150000};
  const total=g=>annualTrajectory(Array.from({length:12},(_,i)=>({...opts,members:members+i*g}))).cumulativeProfit;
  const n=requiredMonthlyGrowth(opts);
  assert.ok(Number.isSafeInteger(n)&&n>=0);
  assert.ok(total(n)>=10000000);
  if(n>0)assert.ok(total(n-1)<10000000);
}
assert.equal(requiredMonthlyGrowth({members:10000}),0);
assert.equal(requiredMonthlyGrowth({price:300,aiPerMember:300}),null);
assert.throws(()=>requiredMonthlyGrowth({},-1),RangeError);

// Price comparisons distinguish cumulative first-year growth from annualized membership.
for(const row of grid){
  const opts={...gridOptions,price:row.price};
  assert.equal(row.targetMonthlyGrowth,requiredMonthlyGrowth(opts));
  const total=g=>annualTrajectory(Array.from({length:12},(_,i)=>({...opts,members:opts.members+i*g}))).cumulativeProfit;
  assert.ok(total(row.targetMonthlyGrowth)>=10000000);
  if(row.targetMonthlyGrowth>0)assert.ok(total(row.targetMonthlyGrowth-1)<10000000);
}
assert.equal(priceSensitivity({aiPerMember:500},[300])[0].targetMonthlyGrowth,null);

const aiGridOptions={price:480,members:2500,fixed:150000};
const aiGrid=aiCostSensitivity(aiGridOptions,[0,60,120,500]);
assert.deepEqual(aiGrid.map(r=>r.aiPerMember),[0,60,120,500]);
for(const row of aiGrid){
  const opts={...aiGridOptions,aiPerMember:row.aiPerMember};
  near(row.monthlyProfit,scenario(opts).monthlyProfit);
  near(row.annualizedProfit,scenario(opts).annualizedProfit);
  assert.equal(row.breakEvenMembers,requiredMembers(opts,0));
  assert.equal(row.targetMembers,requiredMembers(opts));
  assert.equal(row.targetMonthlyGrowth,requiredMonthlyGrowth(opts));
}
for(let i=1;i<aiGrid.length;i++)assert.ok(aiGrid[i].annualizedProfit<aiGrid[i-1].annualizedProfit);
assert.equal(aiGrid[3].targetMembers,null);
assert.equal(aiGrid[3].targetMonthlyGrowth,null);
for(const costs of [[],[60,60],[-1],[NaN],[Infinity],['60'],null,Array.from({length:21},(_,i)=>i)])assert.throws(()=>aiCostSensitivity({},costs),RangeError);
assert.throws(()=>aiCostSensitivity({},[60],-1),RangeError);

// Default sensitivity includes the current assumption exactly once, in numeric order.
assert.deepEqual(aiCostSensitivity({aiPerMember:75}).map(r=>r.aiPerMember),[0,30,60,75,120,240]);
assert.deepEqual(aiCostSensitivity({aiPerMember:60}).map(r=>r.aiPerMember),[0,30,60,120,240]);
assert.deepEqual(aiCostSensitivity({aiPerMember:300}).map(r=>r.aiPerMember),[0,30,60,120,240,300]);
assert.deepEqual(aiCostSensitivity({aiPerMember:75},[60,0]).map(r=>r.aiPerMember),[60,0]);
