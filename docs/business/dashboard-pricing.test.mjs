import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {aiCostSensitivity,priceSensitivity,aiCostCeiling,annualTrajectory,requiredMonthlyGrowth} from './pricing-model.mjs';
const allowed=new Set(['dashboard-preview.html','weekly-metrics.mjs','pricing-model.mjs']);
const server=createServer(async(req,res)=>{
  const name=req.url?.slice(1);
  if(!allowed.has(name)){res.writeHead(404).end();return;}
  try{res.setHeader('Content-Type',name.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8');res.end(await readFile(new URL('./'+name,import.meta.url)));}catch{res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await chromium.launch({headless:true});
  for(const width of [320,390,768,1280]){
    const page=await browser.newPage({viewport:{width,height:900}});
    try{
      await page.goto('http://127.0.0.1:'+server.address().port+'/dashboard-preview.html');
      // Mobile input targets and live rejection summary.
      for(const id of ['asof','end','price','members','ai','fixed','growth']){
        assert.ok(await page.locator('#'+id).evaluate(el=>el.getBoundingClientRect().height>=44),id);
      }
      assert.ok(await page.locator('#scope').evaluate(el=>{const r=el.getBoundingClientRect();return r.width>=24&&r.height>=24;}));
      assert.equal(await page.locator('#reject').getAttribute('role'),'status');
      // Manual aggregate input must reject non-objects and malformed JSON without stale rows.
      for(const invalid of ['null','[]','42','true','"text"','{','{"2026-11-29":null}','{"2026-11-29":[]}','{"2026-11-29":42}','{"invalid-date":{}}', '{"2026-02-30":{}}','{"2026-13-01":{}}','{"2026-04-31":{}}','{"2026-02-29":{}}']){
        await page.click('#sample');
        await page.click('#run');
        assert.ok(await page.locator('#rows tr').count()>0);
        await page.locator('#data').fill(invalid);
        await page.click('#run');
        assert.equal(await page.locator('#rows tr').count(),0);
        assert.equal(await page.locator('#reject').textContent(),'');
        assert.equal(await page.locator('#source').textContent(),'未集計');
        assert.match(await page.locator('#error').textContent(),/集計できません/);
      }
      // Invalid metric values must remain unknown, not zero or a stale weekly total.
      for(const bad of [-1,1.5,'15',Number.MAX_SAFE_INTEGER+1,null,undefined,Number.MAX_SAFE_INTEGER]){
        await page.click('#sample');
        await page.click('#run');
        assert.deepEqual(await page.locator('#rows tr').first().locator('td').allTextContents(),['訪問回数（ユニーク人数ではない）','70','105','50.0%']);
        const payload=JSON.parse(await page.locator('#data').inputValue());
        payload['2026-11-29'].visit=bad;
        payload['2026-11-29'].ai_ng=bad;
        await page.locator('#data').fill(JSON.stringify(payload));
        assert.equal(await page.locator('#rows tr').count(),0);
        assert.equal(await page.locator('#reject').textContent(),'');
        await page.click('#run');
        assert.deepEqual(await page.locator('#rows tr').first().locator('td').allTextContents(),['訪問回数（ユニーク人数ではない）','70','未確認','—']);
        assert.deepEqual(await page.locator('#rows tr').nth(1).locator('td').allTextContents(),['閲覧回数','140','140','0.0%']);
        assert.equal(await page.locator('#reject').textContent(),'AI拒否記録比率：未確認｜実請求額：未確認');
        assert.equal(await page.locator('#error').textContent(),'');
      }
      // Weekly report must remain accessible without page-level horizontal overflow.
      await page.click('#sample');
      await page.click('#run');
      const weekly=page.getByRole('region',{name:'週次レポート表（横スクロール可能）'});
      assert.ok(await weekly.locator('tbody tr').count()>0);
      assert.equal(await weekly.getAttribute('tabindex'),'0');
      assert.equal(await weekly.locator('th[scope="col"]').count(),4);
      await weekly.focus();
      assert.equal(await weekly.evaluate(el=>el===document.activeElement),true);
      if(width===320){
        assert.equal(await weekly.evaluate(el=>el.scrollWidth>el.clientWidth),true);
        await weekly.press('ArrowRight');
        await page.waitForFunction(()=>document.querySelector('#rows').closest('.table-scroll').scrollLeft>0);
        assert.ok(await weekly.evaluate(el=>el.scrollLeft>0));
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      for(const id of ['sample','run'])assert.ok(await page.locator('#'+id).evaluate(el=>el.getBoundingClientRect().height>=44));
      const rows=page.locator('#sensitivity tr');
      const fmt=n=>n===null?'未確認':n.toLocaleString('ja-JP');
      await page.locator('#members').fill('2500');
      await page.locator('#ai').fill('60');
      await page.locator('#fixed').fill('150000');
      await page.click('#calc');
      const expected=priceSensitivity({price:480,members:2500,aiPerMember:60,fixed:150000}).map(r=>[fmt(r.price)+'円'+(r.price===480?'（入力条件）':''),fmt(Math.round(r.monthlyProfit))+'円',fmt(r.breakEvenMembers),fmt(r.targetMembers),fmt(r.targetMonthlyGrowth)]);
      assert.equal(await rows.count(),4);
      for(let i=0;i<4;i++)assert.deepEqual(await rows.nth(i).locator('td').allTextContents(),expected[i]);
      // The entered price is included once, in ascending order, even outside the preset grid.
      for(const [price,grid] of [[350,[300,350,390,480,500]],[0,[0,300,390,480,500]],[480,[300,390,480,500]]]){
        await page.locator('#price').fill(String(price));
        await page.click('#calc');
        const expectedRows=priceSensitivity({price,members:2500,aiPerMember:60,fixed:150000},grid).map(r=>[fmt(r.price)+'円'+(r.price===price?'（入力条件）':''),fmt(Math.round(r.monthlyProfit))+'円',fmt(r.breakEvenMembers),fmt(r.targetMembers),fmt(r.targetMonthlyGrowth)]);
        assert.equal(await rows.count(),grid.length);
        assert.equal(await page.locator('#sensitivity tr.current-scenario').count(),1);
        assert.equal(await page.locator('#sensitivity tr.current-scenario td').first().textContent(),fmt(price)+'円（入力条件）');
        for(let i=0;i<grid.length;i++)assert.deepEqual(await rows.nth(i).locator('td').allTextContents(),expectedRows[i]);
      }
      const opts={price:480,members:2500,aiPerMember:60,fixed:150000};
      const aiRows=page.locator('#aiSensitivity tr');
      const aiExpected=aiCostSensitivity(opts).map(r=>[fmt(r.aiPerMember)+'円'+(r.aiPerMember===60?'（入力条件）':''),fmt(Math.round(r.annualizedProfit))+'円',fmt(r.breakEvenMembers),fmt(r.targetMembers),fmt(r.targetMonthlyGrowth)]);
      assert.equal(await aiRows.count(),aiExpected.length);
      for(let i=0;i<aiExpected.length;i++)assert.deepEqual(await aiRows.nth(i).locator('td').allTextContents(),aiExpected[i]);
      const aiRegion=page.getByRole('region',{name:'AI原価比較表（横スクロール可能）'});
      assert.equal(await aiRegion.getAttribute('tabindex'),'0');
      assert.equal(await aiRegion.locator('th[scope="col"]').count(),5);
      await aiRegion.focus();
      assert.equal(await aiRegion.evaluate(el=>el===document.activeElement),true);
      if(width===320){
        assert.ok(await aiRegion.evaluate(el=>el.scrollWidth>el.clientWidth));
        await aiRegion.press('ArrowRight');
        await page.waitForFunction(()=>document.querySelector('#aiSensitivity').closest('.table-scroll').scrollLeft>0);
        await aiRegion.press('ArrowLeft');
        await page.waitForFunction(()=>document.querySelector('#aiSensitivity').closest('.table-scroll').scrollLeft===0);
      }
      await page.locator('#ai').fill('');
      assert.equal(await aiRows.count(),0);
      await page.click('#calc');
      assert.equal(await aiRows.count(),0);
      assert.match(await page.locator('#profit').textContent(),/入力条件/);
      await page.locator('#ai').fill('60');
      await page.click('#calc');
      assert.equal(await aiRows.count(),aiExpected.length);
      // A custom AI cost must appear exactly once, in ascending order, in the actual UI.
      await page.locator('#ai').fill('75');
      assert.equal(await aiRows.count(),0);
      await page.click('#calc');
      assert.deepEqual(await aiRows.locator('td:first-child').allTextContents(),['0円','30円','60円','75円（入力条件）','120円','240円']);
      await page.locator('#ai').fill('60');
      await page.click('#calc');
      assert.deepEqual(await aiRows.locator('td:first-child').allTextContents(),['0円','30円','60円（入力条件）','120円','240円']);
      assert.equal(await page.locator('#aiSensitivity tr.current-scenario').count(),1);
      assert.equal(await page.locator('#aiSensitivity tr.current-scenario td').first().textContent(),'60円（入力条件）');
      const ceilingText=n=>n===null?'算出不可（会員数・収益条件を確認）':fmt(n)+'円/月';
      const profit=await page.locator('#profit').textContent();
      assert.ok(profit.includes('損益分岐の会員1人あたりAI原価上限：'+ceilingText(aiCostCeiling(opts,0))));
      assert.ok(profit.includes('年間利益1000万円を維持するAI原価上限：'+ceilingText(aiCostCeiling(opts,10000000))));
      await page.locator('#members').fill('0');
      await page.click('#calc');
      assert.equal((await page.locator('#profit').textContent()).split('算出不可（会員数・収益条件を確認）').length,3);
      await page.locator('#members').fill('2500');
      await page.click('#calc');
      await page.locator('#growth').fill('100');
      assert.equal(await rows.count(),0);
      await page.click('#calc');
      const trajectory=annualTrajectory(Array.from({length:12},(_,i)=>({...opts,members:2500+i*100})));
      const growthProfit=await page.locator('#profit').textContent();
      assert.ok(growthProfit.includes('初年度累積利益（純増仮定）：'+fmt(Math.round(trajectory.cumulativeProfit))+'円'));
      assert.ok(growthProfit.includes('12か月目の年間換算利益：'+fmt(Math.round(trajectory.exitAnnualizedProfit))+'円'));
      assert.ok(trajectory.exitAnnualizedProfit>trajectory.cumulativeProfit);
      assert.ok(growthProfit.includes('初年度利益1000万円に必要な毎月の純増会員数：'+fmt(requiredMonthlyGrowth(opts))));
      await page.locator('#growth').fill('-1');
      await page.click('#calc');
      assert.equal(await rows.count(),0);
      assert.match(await page.locator('#profit').textContent(),/入力条件/);
      await page.locator('#growth').fill('0');
      await page.click('#calc');
      assert.equal(await rows.count(),4);
      const region=page.getByRole('region',{name:'料金比較表（横スクロール可能）'});
      await region.focus();
      assert.equal(await region.evaluate(el=>el===document.activeElement),true);
      if(width===320){
        assert.ok(await region.evaluate(el=>el.scrollWidth>el.clientWidth));
        await region.press('ArrowRight');
        await page.waitForFunction(()=>document.querySelector('#sensitivity').closest('.table-scroll').scrollLeft>0);
        await region.press('ArrowLeft');
        await page.waitForFunction(()=>document.querySelector('#sensitivity').closest('.table-scroll').scrollLeft===0);
      }
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.locator('#calc').evaluate(el=>el.getBoundingClientRect().height>=44),true);
      // Simulate 200% root text enlargement, without claiming native browser zoom.
      await page.evaluate(()=>{document.documentElement.style.fontSize='32px';});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow at enlarged text: '+width);
      for(const id of ['asof','end','price','members','ai','fixed','growth','sample','run','calc']){
        assert.ok(await page.locator('#'+id).evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=44;}),id+' at enlarged text: '+width);
      }
      await page.click('#calc');
      assert.equal(await rows.count(),4);
      assert.equal(await page.locator('#sensitivity tr.current-scenario').count(),1);
      await page.evaluate(()=>{document.documentElement.style.fontSize='';});
      // Multiple invalid fields must be announced together, with focus on the first.
      for(const [id,value] of [['price','501'],['members','1.5'],['ai','']]){
        await page.locator('#'+id).fill(value);
      }
      await page.click('#calc');
      assert.equal(await page.locator('#profit').textContent(),'入力条件を確認してください：月額料金、有料会員数、会員1人あたりAI原価');
      assert.equal(await page.locator('#price').evaluate(el=>el===document.activeElement),true);
      assert.deepEqual(await page.locator('input[aria-invalid="true"]').evaluateAll(els=>els.map(el=>el.id)),['price','members','ai']);
      for(const id of ['price','members','ai']){
        assert.equal(await page.locator('#'+id).getAttribute('aria-describedby'),'profit');
        assert.equal(await page.locator('#'+id).evaluate(el=>getComputedStyle(el).outlineStyle),'dashed');
      }
      assert.equal(await rows.count(),0);
      assert.equal(await aiRows.count(),0);
      await page.locator('#price').fill('480');
      assert.equal(await page.locator('#profit').textContent(),'入力条件を確認してください：有料会員数、会員1人あたりAI原価');
      assert.deepEqual(await page.locator('input[aria-invalid="true"]').evaluateAll(els=>els.map(el=>el.id)),['members','ai']);
      assert.equal(await page.locator('#price').getAttribute('aria-describedby'),null);
      assert.equal(await page.locator('#members').getAttribute('aria-describedby'),'profit');
      assert.equal(await rows.count(),0);
      assert.equal(await aiRows.count(),0);
      await page.click('#calc');
      assert.equal(await page.locator('#profit').textContent(),'入力条件を確認してください：有料会員数、会員1人あたりAI原価');
      assert.equal(await page.locator('#members').evaluate(el=>el===document.activeElement),true);
      assert.deepEqual(await page.locator('input[aria-invalid="true"]').evaluateAll(els=>els.map(el=>el.id)),['members','ai']);
      await page.locator('#members').fill('2500');
      await page.locator('#ai').fill('60');
      await page.click('#calc');
      assert.equal(await page.locator('input[aria-invalid]').count(),0);
      assert.equal(await page.locator('input[aria-describedby="profit"]').count(),0);
      assert.equal(await rows.count(),4);
      assert.equal(await aiRows.count(),aiExpected.length);
      for(const [id,bad,good,label] of [['price','501','480','月額料金'],['members','1.5','2500','有料会員数'],['ai','','60','会員1人あたりAI原価'],['fixed','-1','150000','月間固定費・無料AI原価'],['growth','-1','0','毎月の純増会員数']]){
        await page.locator('#'+id).fill(bad);
        assert.equal(await rows.count(),0);
        assert.match(await page.locator('#profit').textContent(),/未試算/);
        await page.click('#calc');
        assert.equal(await rows.count(),0);
        assert.equal(await page.locator('#profit').textContent(),'入力条件を確認してください：'+label);
        assert.equal(await page.locator('#'+id).evaluate(el=>el===document.activeElement),true);
        assert.equal(await page.locator('input[aria-invalid="true"]').count(),1);
        assert.equal(await page.locator('#'+id).getAttribute('aria-invalid'),'true');
        assert.equal(await page.locator('#'+id).getAttribute('aria-describedby'),'profit');
        assert.equal(await page.locator('#'+id).evaluate(el=>getComputedStyle(el).outlineStyle),'dashed');
        assert.equal(await aiRows.count(),0);
        await page.locator('#'+id).fill(good);
        assert.equal(await page.locator('input[aria-invalid]').count(),0);
        assert.equal(await page.locator('input[aria-describedby="profit"]').count(),0);
        await page.click('#calc');
        assert.equal(await rows.count(),4);
      }
    }finally{await page.close();}
  }
  console.log('Dashboard pricing: 4 viewport configurations passed');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
