// Verify the detail navigation and quick facts in a real browser.
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const browser=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
try{
  const page=await browser.newPage({locale:'ja-JP',colorScheme:'dark',reducedMotion:'reduce',hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route(/^https?:/,route=>route.abort());
  await page.goto(new URL('../dist/index.html#/p/445',import.meta.url).href);

  const tab=i=>page.locator('#dp-tab-'+i);
  const selected=()=>page.locator('#seg [aria-selected=true]').getAttribute('data-i');
  const overview=page.locator('#ovpanel');
  const jump=label=>overview.getByRole('button',{name:label,exact:true});
  await overview.locator('.dp-quick').waitFor();

  assert.deepEqual(await overview.locator('.dp-ov').evaluate(el=>
    [...el.children].slice(0,3).map(section=>section.classList.contains('dp-quick')?'facts':section.className)),
    ['facts','dp-jumps','dp-intro']);
  assert.deepEqual(await overview.locator('.dp-quick dl>div').allTextContents(),
    ['4倍弱点こおり','2倍弱点ドラゴンフェアリー','無効でんき']);
  assert.equal(await page.locator('.dp-head .slot svg.temb2').count(),1);
  assert.equal(await page.locator('.dp-head .slot img').count(),0);
  const evidence=overview.locator('.dp-evidence');
  assert.equal(await evidence.evaluate(el=>el.open),false);
  await evidence.locator(':scope > summary').press('Enter');
  assert.equal(await evidence.evaluate(el=>el.open),true);
  assert.match(await evidence.innerText(),/技による性能の変化|条件による性能の変化/);
  await evidence.locator(':scope > summary').press('Space');

  await tab(0).press('End');
  assert.equal(await selected(),'0','arrow navigation should move focus before activation');
  assert.equal(await page.locator(':focus').getAttribute('id'),'dp-tab-5');
  await page.keyboard.press('Enter');
  assert.equal(await selected(),'5');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator(':focus').getAttribute('id'),'dp-tab-0');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator(':focus').getAttribute('id'),'ovpanel');
  await page.keyboard.press('Shift+Tab');
  assert.equal(await page.locator(':focus').getAttribute('id'),'dp-tab-0');

  const sizes=[320,360,390,430,1280];
  const heights={320:700,360:780,390:844,430:932,1280:900};
  const screenshots=process.env.DEX_SCREENSHOT_DIR;
  if(screenshots)await mkdir(screenshots,{recursive:true});
  for(const scale of [100,200]){
    await page.evaluate(value=>document.documentElement.style.setProperty('--fsk',value/100),scale);
    assert.equal(await tab(0).evaluate(el=>getComputedStyle(el).fontSize),
      scale===200?'28px':'14px');
    for(const width of sizes){
      await page.setViewportSize({width,height:heights[width]});
      if(width<700){
        assert.ok(await page.locator('.tabbar-in').evaluate(nav=>[...nav.querySelectorAll('.tb')].every(tab=>{
          const box=tab.getBoundingClientRect(), outer=nav.getBoundingClientRect();
          return box.left>=outer.left&&box.right<=outer.right&&tab.offsetHeight>=44;
        })),width+'px at '+scale+'%, bottom navigation');
      }
      for(let i=0;i<6;i++){
        await tab(i).click();
        assert.equal(await selected(),String(i));
        const result=await page.evaluate(()=>{
          const panel=document.querySelector('[role=tabpanel]:not([hidden])');
          const active=document.querySelector('#seg [aria-selected=true]');
          const controls=[...document.querySelectorAll('#seg button,#dp-pages [data-dpgo]')].filter(el=>el.getClientRects().length);
          return {
            association:panel.id===active.getAttribute('aria-controls')&&active.id===panel.getAttribute('aria-labelledby'),
            singleTabStop:document.querySelectorAll('#seg [tabindex="0"]').length===1,
            overflow:document.body.scrollWidth>innerWidth+1||panel.scrollWidth>panel.clientWidth+1,
            clipped:controls.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1||el.offsetHeight<44).map(el=>el.textContent)
          };
        });
        assert.deepEqual(result,{association:true,singleTabStop:true,overflow:false,clipped:[]},
          width+'px at '+scale+'%, tab '+i);
      }
      await tab(0).click();
      await page.evaluate(()=>SCROLLER.scrollTop=0);
      if(screenshots&&((scale===100&&width!==360)||(scale===200&&(width===320||width===1280)))){
        await page.screenshot({path:path.join(screenshots,`dex-${width}-${scale}.png`)});
      }
    }
  }

  await page.evaluate(()=>document.documentElement.style.removeProperty('--fsk'));
  await page.setViewportSize({width:320,height:700});
  for(const [label,index,id] of [
    ['型・育成',4,'bdpanel'],['対策',5,'dp-panel-5'],['タイプ相性',2,'dp-panel-2'],
    ['特性',3,'dp-abilities'],['覚える技',3,'dp-learnset'],['種族値・実数値',1,'dp-panel-1']
  ]){
    await tab(0).click();
    await jump(label).tap();
    assert.equal(await selected(),String(index),label);
    assert.equal(await page.locator(':focus').getAttribute('id'),id,label);
    const target=await page.locator('#'+id).boundingBox();
    const nav=await page.locator('#seg').boundingBox();
    assert.ok(target.y>=nav.y+nav.height-1&&target.y<540,label+' is visible below the sticky tabs');
  }

  if(screenshots){
    await tab(0).click();
    await page.evaluate(()=>{
      document.querySelector('.dp-quick').scrollIntoView({block:'start'});
      SCROLLER.scrollTop-=document.querySelector('#seg').offsetHeight+64;
    });
    await page.screenshot({path:path.join(screenshots,'dex-320-navigation.png')});
    await page.evaluate(()=>{
      document.documentElement.style.setProperty('--fsk',2);
      document.querySelector('.dp-quick').scrollIntoView({block:'start'});
      SCROLLER.scrollTop-=document.querySelector('#seg').offsetHeight+64;
    });
    await page.screenshot({path:path.join(screenshots,'dex-320-navigation-200.png')});
    await page.evaluate(()=>document.documentElement.style.removeProperty('--fsk'));
  }

  await tab(4).click();
  await page.locator('#bdpanel [data-dptarget=dp-real]').click();
  assert.equal(await page.locator(':focus').getAttribute('id'),'dp-real');
  await tab(3).click();
  await page.locator('.dp-move-jumps [data-dptarget=dp-learnset]').click();
  assert.equal(await page.locator(':focus').getAttribute('id'),'dp-learnset');
  await page.locator('.fam-pills a[href="#/p/10309"]').click();
  await page.waitForFunction(()=>curNo===10309);
  assert.equal(await selected(),'3','Mega form navigation retains the selected tab');
  await tab(0).click();
  assert.deepEqual(await overview.locator('.dp-quick dl>div').allTextContents(),
    ['4倍弱点なし','2倍弱点こおりドラゴンフェアリー','無効なし']);
  assert.equal(await page.locator('.dp-head .slot svg.temb:not(.temb2)').count(),1);
  assert.match(await overview.locator('.dp-quick').innerText(),/タイプのみの倍率/);
  assert.deepEqual(errors,[]);
  console.log('dex-quick-overview: OK (60 layout checks, keyboard navigation, 7 destinations, and Mega forms)');
}finally{
  await browser.close();
}
