import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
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
  for(const width of [320,390,768,1280])for(const colorScheme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme});
    try{
      const errors=[];page.on('pageerror',e=>errors.push(e.message));
      const external=[];await page.route('**/*',r=>{if(!r.request().url().startsWith('http://127.0.0.1:'+server.address().port+'/')){external.push(r.request().url());return r.abort();}return r.continue();});
      await page.goto('http://127.0.0.1:'+server.address().port+'/dashboard-preview.html');
      await page.click('#sample');await page.click('#run');
      assert.equal(await page.locator('#rows tr').count(),5);
      assert.match(await page.locator('#source').textContent(),/架空サンプル/);
      assert.match(await page.locator('#rows tr').first().textContent(),/7010550\.0%/);
      assert.match(await page.locator('#reject').textContent(),/0\.0%.*未確認/);
      await page.locator('#scope').uncheck();await page.click('#run');
      assert.equal(await page.locator('#rows tr').first().locator('td').last().textContent(),'—');
      await page.locator('#asof').fill('2026-11-29');await page.click('#run');
      assert.equal(await page.locator('#rows tr').count(),0);
      assert.match(await page.locator('#error').textContent(),/集計できません/);
      await page.click('#sample');await page.locator('#data').fill('{}');await page.click('#run');
      assert.match(await page.locator('#rows tr').first().textContent(),/未確認/);
      assert.match(await page.locator('#source').textContent(),/手入力・出典未検証/);
      for(const invalid of ['[]','[{}]','null','42','"text"','true','{']){
        await page.click('#sample');await page.click('#run');
        assert.equal(await page.locator('#rows tr').count(),5);
        await page.locator('#data').fill(invalid);await page.click('#run');
        assert.equal(await page.locator('#rows tr').count(),0);
        assert.equal(await page.locator('#reject').textContent(),'');
        assert.equal(await page.locator('#source').textContent(),'未集計');
        assert.match(await page.locator('#error').textContent(),/集計できません/);
      }
      await page.locator('#members').fill('2500');await page.locator('#ai').fill('60');await page.locator('#fixed').fill('150000');await page.click('#calc');
      assert.match(await page.locator('#profit').textContent(),/年間換算利益/);
      await page.locator('#price').fill('501');await page.click('#calc');
      assert.match(await page.locator('#profit').textContent(),/入力条件/);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    }finally{await page.close();}
  }
  console.log('Private dashboard preview: 8 browser configurations passed');
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
