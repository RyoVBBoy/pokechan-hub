import assert from 'node:assert/strict';
import {summarizeWeek,recordedRejectionRatio,observedAiUnitCost,compareWeeks,weeklyDashboard} from './weekly-metrics.mjs';
const dates=Array.from({length:7},(_,i)=>'2026-11-'+String(23+i));
const days=Object.fromEntries(dates.map(d=>[d,{visit:10,view:20,req:50,ai:2,ai_ng:0}]));
assert.deepEqual(summarizeWeek(days,dates).visit,{observedDays:7,total:70});
assert.deepEqual(summarizeWeek(days,dates).ai_ng,{observedDays:7,total:0});
delete days[dates[0]].ai;
assert.deepEqual(summarizeWeek(days,dates).ai,{observedDays:6,total:null});
days[dates[1]].view=-1;
assert.deepEqual(summarizeWeek(days,dates).view,{observedDays:6,total:null});
assert.throws(()=>summarizeWeek(days,dates.slice(1)),RangeError);
assert.throws(()=>summarizeWeek(days,dates.map(()=>dates[0])),RangeError);
console.log('Weekly aggregate checks passed');

const counts=(a,b)=>({ai:{observedDays:7,total:a},ai_ng:{observedDays:7,total:b}});
assert.equal(recordedRejectionRatio(counts(100,5)),5/105);
assert.equal(recordedRejectionRatio(counts(100,0)),0);
assert.equal(recordedRejectionRatio(counts(0,0)),null);
assert.equal(recordedRejectionRatio(counts(10,11)),11/21);
assert.equal(recordedRejectionRatio(summarizeWeek(days,dates)),null);

assert.equal(observedAiUnitCost({billedJPY:1200,recordedCalls:600,samePeriod:true}),2);
assert.equal(observedAiUnitCost({billedJPY:0,recordedCalls:600,samePeriod:true}),0);
for(const patch of [{billedJPY:null},{recordedCalls:0},{samePeriod:false},{recordedCalls:1.5},{billedJPY:-1}])assert.equal(observedAiUnitCost({billedJPY:1200,recordedCalls:600,samePeriod:true,...patch}),null);

assert.throws(()=>summarizeWeek(days,[...dates.slice(0,6),'2026-12-01']),RangeError);
assert.throws(()=>summarizeWeek(days,[...dates].reverse()),RangeError);
assert.throws(()=>summarizeWeek(days,['2026-02-30',...dates.slice(1)]),RangeError);
const overflow=Object.fromEntries(dates.map(d=>[d,{visit:Number.MAX_SAFE_INTEGER}]));
assert.deepEqual(summarizeWeek(overflow,dates).visit,{observedDays:7,total:null});
const crossMonth=['2026-11-28','2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04'];
assert.equal(summarizeWeek({},crossMonth).visit.total,null);

assert.equal(recordedRejectionRatio(counts(80,20)),.2);
assert.equal(recordedRejectionRatio(counts(0,20)),1);
assert.equal(recordedRejectionRatio(counts(-1,20)),null);
assert.equal(recordedRejectionRatio(counts(Number.MAX_SAFE_INTEGER,1)),null);

const previousDates=Array.from({length:7},(_,i)=>'2026-11-'+String(16+i));
const allDays={...Object.fromEntries(previousDates.map(d=>[d,{visit:5,view:10,req:20,ai:0,ai_ng:0}])),...days};
const changes=compareWeeks(allDays,previousDates,dates,{sameScope:true});
assert.deepEqual(changes.visit,{previous:35,current:70,delta:35,relativeChange:1});
assert.deepEqual(changes.ai_ng,{previous:0,current:0,delta:0,relativeChange:null});
assert.equal(changes.ai.delta,null);
assert.equal(changes.view.relativeChange,null);
assert.equal(compareWeeks(allDays,previousDates,dates).visit.delta,null);
assert.throws(()=>compareWeeks(allDays,dates,previousDates,{sameScope:true}),RangeError);
assert.throws(()=>compareWeeks(allDays,previousDates,crossMonth,{sameScope:true}),RangeError);
console.log('Adjacent week comparison checks passed');

const dashboard=weeklyDashboard(allDays,previousDates,dates,{sameScope:true});
assert.deepEqual(dashboard.period,{from:dates[0],to:dates[6],timezone:'Asia/Tokyo'});
assert.equal(dashboard.rows.length,5);
assert.equal(dashboard.rows.find(r=>r.key==='visit').relativeChange,1);
assert.equal(dashboard.rows.find(r=>r.key==='ai').observedDays,6);
assert.equal(dashboard.rows.find(r=>r.key==='ai').current,null);
assert.equal(dashboard.recordedRejectionRatio,null);
assert.equal(dashboard.actualBilledAiJPY,null);
assert.equal(weeklyDashboard(allDays,previousDates,dates).rows[0].delta,null);
console.log('Private dashboard view model checks passed');

for(const asOfJstDate of ['2026-11-29','2026-11-28','2026-02-30','invalid'])assert.throws(()=>weeklyDashboard(allDays,previousDates,dates,{sameScope:true,asOfJstDate}),RangeError);
assert.deepEqual(weeklyDashboard(allDays,previousDates,dates,{sameScope:true,asOfJstDate:'2026-11-30'}),weeklyDashboard(allDays,previousDates,dates,{sameScope:true}));
console.log('Dashboard completed-day cutoff checks passed');
