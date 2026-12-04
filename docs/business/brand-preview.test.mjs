import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({headless:true});
try{
  for(const width of [320,390,768,1280,1920])for(const colorScheme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:800},colorScheme});
    try{
      await page.goto(new URL('./brand-preview.html',import.meta.url).href);
      assert.equal(await page.locator('h1').textContent(),'Game Kid/s');
      assert.equal(await page.locator('.subtitle').textContent(),'Think Smart. Play Like a Kid.');
      assert.equal(await page.locator('.subtitle').count(),1);
      assert.equal(await page.locator('.subtitle').isVisible(),true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.evaluate(s=>matchMedia('(prefers-color-scheme: '+s+')').matches,colorScheme),true);
      assert.ok((await page.locator('.notice').textContent()).includes('not a production release'));
      const checkWordmark=async()=>{
        assert.equal(await page.locator('.brand-word').textContent(),'Kid/s');
        assert.equal(await page.locator('.brand-word').evaluate(el=>{const range=document.createRange();range.selectNodeContents(el);return range.getClientRects().length===1&&range.getBoundingClientRect().right<=innerWidth;}),true);
      };
      await checkWordmark();
      // Enlarged text must remain visible without horizontal overflow.
      await page.addStyleTag({content:'h1,.subtitle,.notice{font-size:200% !important;overflow-wrap:anywhere;}'});
      assert.equal(await page.locator('.subtitle').isVisible(),true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      assert.equal(await page.locator('.subtitle').textContent(),'Think Smart. Play Like a Kid.');
      await checkWordmark();
    }finally{await page.close();}
  }
  console.log('Brand preview: 10 browser configurations passed');
}finally{await browser.close();}
