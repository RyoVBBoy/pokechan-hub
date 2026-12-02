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
  await overview.locator('.dp-quick').waitFor();

  assert.deepEqual(await overview.locator('.dp-ov').evaluate(el=>
    [...el.children].map(section=>section.className).filter(name=>/dp-intro|dp-quick|dp-base-stats|dp-evidence/.test(name))),
    ['dp-intro','dp-sec dp-quick','dp-sec dp-base-stats','dp-sec dp-evidence']);
  assert.equal(await overview.locator('[data-dpgo]').count(),0,'overview shortcuts do not duplicate the tabs');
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
        assert.equal(await page.locator('#fabwrap').isVisible(),false);
        await page.waitForFunction(()=>document.body.getBoundingClientRect().bottom<=document.querySelector('.tabbar').getBoundingClientRect().top);
        assert.ok(await page.locator('.tabbar-in').evaluate(nav=>[...nav.querySelectorAll('.tb')].every(tab=>{
          const box=tab.getBoundingClientRect(), outer=nav.getBoundingClientRect();
          const label=tab.querySelector('span');
          return box.left>=outer.left&&box.right<=outer.right&&tab.offsetHeight>=44&&label.getBoundingClientRect().width<=box.width;
        })),width+'px at '+scale+'%, bottom navigation');
      }
      for(let i=0;i<6;i++){
        await tab(i).click();
        assert.equal(await selected(),String(i));
        const result=await page.evaluate(()=>{
          const panel=document.querySelector('[role=tabpanel]:not([hidden])');
          const active=document.querySelector('#seg [aria-selected=true]');
          const seg=document.getElementById('seg');
          const viewport=seg.getBoundingClientRect(), current=active.getBoundingClientRect();
          const tabs=[...seg.querySelectorAll('[role=tab]')];
          const controls=[...document.querySelectorAll('#seg button,#dp-pages [data-dpgo]')].filter(el=>el.getClientRects().length);
          return {
            association:panel.id===active.getAttribute('aria-controls')&&active.id===panel.getAttribute('aria-labelledby'),
            oneRow:tabs.every(tab=>tab.offsetTop===tabs[0].offsetTop),
            selectedVisible:current.left>=viewport.left-1&&current.right<=viewport.right+1,
            singleTabStop:document.querySelectorAll('#seg [tabindex="0"]').length===1,
            overflow:document.body.scrollWidth>innerWidth+1||panel.scrollWidth>panel.clientWidth+1,
            clipped:controls.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1||el.offsetHeight<44).map(el=>el.textContent)
          };
        });
        assert.deepEqual(result,{association:true,oneRow:true,selectedVisible:true,singleTabStop:true,overflow:false,clipped:[]},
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
  await tab(4).tap();
  const input=await page.context().newCDPSession(page);
  const swipe=async (x0,x1)=>{
    const y=Math.ceil((await page.locator('#seg').boundingBox()).y+(await page.locator('#seg').boundingBox()).height)+55;
    await input.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:x0,y}]});
    for(let i=1;i<=4;i++)await input.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x0+(x1-x0)*i/4,y}]});
    await input.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await swipe(255,50);
  assert.equal(await selected(),'5','left content swipe selects the next tab');
  assert.ok(await tab(5).evaluate(tab=>tab.getBoundingClientRect().right<=tab.parentElement.getBoundingClientRect().right+1));
  await swipe(50,255);
  assert.equal(await selected(),'4','right content swipe selects the previous tab');
  await input.detach();

  for(const index of [4,5,2,3,1]){
    await tab(index).tap();
    assert.equal(await selected(),String(index));
    assert.equal(await page.locator('[role=tabpanel]:not([hidden])').getAttribute('aria-labelledby'),'dp-tab-'+index);
  }
  await tab(3).tap();
  for(const id of ['dp-abilities','dp-learnset']){
    await page.locator('.dp-move-jumps [data-dptarget='+id+']').tap();
    assert.equal(await page.locator(':focus').getAttribute('id'),id);
    const target=await page.locator('#'+id).boundingBox();
    const nav=await page.locator('#seg').boundingBox();
    assert.ok(target.y>=nav.y+nav.height-1&&target.y<540,id+' is visible below the sticky tabs');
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
  for(const [no,mechanic] of [[445,/タイプ一致技/],[279,/あめふらし/],[184,/ちからもち/],[681,/ブレードフォルム/],[964,/交代/],[10309,/ふゆう：.*特殊/s],[132,/へんしん/]]){
    await page.evaluate(no=>location.hash='#/p/'+no,no);
    await page.waitForFunction(no=>curNo===no,no);
    await tab(0).click();
    const supplied=await page.evaluate(no=>byNo[no].s,no);
    assert.deepEqual(await overview.locator('.dp-base-stats meter').evaluateAll(meters=>meters.map(m=>[m.min,m.max,m.value])),
      supplied.map(value=>[0,255,value]));
    assert.match(await overview.locator('.dp-lead').innerText(),mechanic,String(no));
    assert.doesNotMatch(await overview.locator('.dp-lead').innerText(),/最も高い種族値/);
    if(no===184||no===681||no===279){
      const feature=overview.locator('.dp-feature'), options=feature.getByRole('radio');
      await options.last().focus();
      await page.keyboard.press('ArrowLeft');
      assert.equal(await options.first().isChecked(),true);
      if(no===184)assert.equal(await feature.locator('.dp-state:visible meter').getAttribute('value'),'224');
      if(no===681){
        assert.equal(await feature.locator('.dp-state:visible meter').first().getAttribute('value'),'50');
        assert.ok(await feature.locator('meter').evaluateAll(meters=>meters.every(m=>m.max===255)));
      }
      if(no===279)assert.match(await feature.locator('.dp-state:visible').innerText(),/すいすい.*発動しない/);
      await feature.locator('label').last().tap();
      assert.equal(await options.last().isChecked(),true);
      if(no===184)assert.equal(await feature.locator('.dp-state:visible meter').getAttribute('value'),'896');
    }
    if(screenshots&&[184,279,10309].includes(no)){
      await page.setViewportSize({width:390,height:844});
      await page.evaluate(()=>SCROLLER.scrollTop=0);
      await page.screenshot({path:path.join(screenshots,`dex-form-${no}.png`)});
    }
  }

  await page.evaluate(()=>{location.hash='#/p/10309'});
  await page.waitForFunction(()=>curNo===10309);
  await tab(4).click();
  const persistence=await page.evaluate(async()=>{
    const p=byNo[10309], s=monGuide(p,{parts:true}).sets[0];
    team.length=0;
    team.push({no:25,sel:false});
    saveTeam();
    const stored=localStorage.getItem('pcteams'),setItem=Storage.prototype.setItem;
    try{
      Storage.prototype.setItem=function(key,value){
        if(key==='pcteams')throw new DOMException('Blocked by test','QuotaExceededError');
        return setItem.call(this,key,value);
      };
      await dpToParty(p,s);
      const copyFailure=document.getElementById('toast').textContent;
      const kept=localStorage.getItem('pcteams')===stored;
      const added=team.find(x=>x.no===p.base);
      const mega={no:added?.no,stone:added?.set?.it?.k};
      await dpToParty(byNo[6],null);
      const customFailure=document.getElementById('toast').textContent;
      return {copyFailure,customFailure,kept,mega,base:p.base,stone:p.stone,route:location.hash};
    }finally{Storage.prototype.setItem=setItem}
  });
  assert.match(persistence.copyFailure,/保存できません/);
  assert.match(persistence.customFailure,/保存できません/);
  assert.equal(persistence.kept,true);
  assert.deepEqual(persistence.mega,{no:persistence.base,stone:persistence.stone});
  assert.equal(persistence.route,'#/p/10309');
  const rootPage=await browser.newPage({locale:'ja-JP',viewport:{width:320,height:700},reducedMotion:'reduce'});
  rootPage.on('pageerror',error=>errors.push(error.message));
  await rootPage.route(/^https?:/,route=>route.abort());
  await rootPage.addInitScript(()=>localStorage.setItem('pcrootscroll','1'));
  await rootPage.goto(new URL('../dist/index.html#/p/445',import.meta.url).href);
  await rootPage.locator('.dp-base-stats').waitFor();
  assert.equal(await rootPage.evaluate(()=>ROOT_SCROLL),true);
  await rootPage.evaluate(()=>document.documentElement.style.setProperty('--fsk',2));
  const matchup=rootPage.locator('#oppbtn');
  await matchup.evaluate(button=>{button.focus();button.scrollIntoView({block:'end'})});
  const hit=await matchup.evaluate(button=>{
    const box=button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
  });
  assert.equal(hit,true,'the inline matchup control stays reachable above the dock in root-scroll mode');
  await rootPage.close();

  assert.deepEqual(errors,[]);
  console.log('dex-quick-overview: OK (60 layout checks, keyboard and touch, forms, stats, and failed party saves)');
}finally{
  await browser.close();
}
