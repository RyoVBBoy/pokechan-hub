// 図鑑の一覧（src/js/08-dex.js）の表示の確認（2026/11/10）：前の画面の通知を消す・高速の絞り込み・素早さの並び替え・併用・名前とタイプとの併用・雷のボタンの名前・出典の札・はみ出し
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.error('NG',m)}};
for(const W of [390,1000,1280]){
  const pg=await (await b.newContext({viewport:{width:W,height:900},locale:'ja-JP',hasTouch:W<700,isMobile:W<700})).newPage();
  const errs=[];pg.on('pageerror',e=>errs.push(e.message));
  await pg.route(/^https?:/,r=>r.abort());
  await pg.goto(URL0+'#/team');await pg.waitForTimeout(700);
  /* 1. 前の画面で出ていた通知は、図鑑に移ると消える。図鑑で新しく出した通知は出て、2.2秒で消える（今までどおり） */
  await pg.evaluate(()=>toast('前の画面の通知'));await pg.waitForTimeout(600);
  await pg.evaluate(()=>{location.hash='#/dex'});await pg.waitForTimeout(400);
  ok(!(await pg.evaluate(()=>document.getElementById('toast').classList.contains('on'))),W+'：前の画面の通知が図鑑に残っている');
  await pg.evaluate(()=>toast('図鑑の通知'));await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>{const t=document.getElementById('toast');return t.classList.contains('on')&&t.textContent==='図鑑の通知'}),W+'：図鑑で出した通知が出ない');
  await pg.waitForTimeout(2200);
  ok(!(await pg.evaluate(()=>document.getElementById('toast').classList.contains('on'))),W+'：通知の消える時間が変わった');
  /* 2〜5. 絞り込み・並び替え。期待値はデータから直接（判定は 02-data.js の roles()＝素早さ種族値100以上） */
  const R=await pg.evaluate(async()=>{const r={},sel=(id,v)=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event(id==='dq'?'input':'change'))};
    /* 41匹目からは次の処理で足す（2026/12/01 速さの監査）。数・並びを見る前に1回待つ */
    const tick=()=>new Promise(r=>setTimeout(r,30));
    const names=()=>[...document.querySelectorAll('#dl a.row')].map(e=>e.getAttribute('href').replace('#/p/',''));
    const cnt=()=>+document.querySelector('.dx-cnt b').textContent.replace('匹','');
    const fast=P.filter(p=>p.s[5]>=100);
    document.querySelector('#pills [data-r="高速"]').click();await tick();
    r.fast=cnt()===fast.length&&P.every(p=>p.roles.includes('高速')===(p.s[5]>=100));
    r.fastOrder=names().join()===fast.map(p=>String(p.no)).join();
    r.desc=/高速（素早さ種族値が100以上）/.test(document.querySelector('.dx-cond').textContent)&&document.querySelector('#pills [data-r="高速"]').title==='高速（素早さ種族値が100以上）';
    document.querySelector('#pills [data-r=""]').click();sel('ds','5');await tick();
    const bySpd=[...P].sort((a,b)=>b.s[5]-a.s[5]);
    r.sort=cnt()===P.length&&names().join()===bySpd.map(p=>String(p.no)).join();
    document.querySelector('#pills [data-r="高速"]').click();await tick();
    r.both=cnt()===fast.length&&names().join()===[...fast].sort((a,b)=>b.s[5]-a.s[5]).map(p=>String(p.no)).join()&&/絞り込んだ中で並び替え/.test(document.querySelector('.dx-cond').textContent);
    sel('dt','ほのお');await tick();
    const ft=[...fast].filter(p=>p.t.includes('ほのお')).sort((a,b)=>b.s[5]-a.s[5]);
    r.type=cnt()===ft.length&&names().join()===ft.map(p=>String(p.no)).join();
    sel('dq','リザ');await tick();
    const fq=ft.filter(p=>nmHit(p,'リザ'));
    r.name=fq.length>0&&cnt()===fq.length&&names().join()===fq.map(p=>String(p.no)).join();
    sel('dq','');await tick();sel('dt','');await tick();document.querySelector('#pills [data-r=""]').click();sel('ds','no');await tick();
    r.reset=cnt()===P.length&&names()[0]===String(P[0].no);
    /* 出典の札：SRC.stats の名前・確認の状況（LV）・日付と同じ */
    const s=document.querySelector('.dx-src .srcb-l');
    r.src=!!s&&s.textContent.includes(SRC.stats.name)&&s.textContent.includes(LV[SRC.stats.lv][0])&&s.textContent.includes(SRC.stats.date)&&document.querySelector('.dx-src-d').textContent.includes(LV[SRC.stats.lv][2]);
    r.srcApart=!document.querySelector('.dx-cnt').contains(s);
    r.over=document.body.scrollWidth<=innerWidth;
    return r});
  Object.entries(R).forEach(([k,v])=>ok(v,W+'：'+k));
  /* 6. 雷のボタンの名前：PCは左のメニュー（押す前に title で名前、1280px以上は文字）、スマホは右下のボタンに「相性」 */
  const B=await pg.evaluate(W=>{const p=document.getElementById('pc-post'),f=document.getElementById('fab');
    if(W>=700)return [p.title==='⚡ 相性を調べる',p.getAttribute('aria-label')==='相性を調べる',W<1280||getComputedStyle(p.querySelector('span')).position==='static'];
    const l=f.querySelector('.fl');return [!!l&&l.textContent==='相性',l&&l.getBoundingClientRect().width>1,f.getAttribute('aria-label')==='相性をワンタップで調べる']},W);
  ok(B.every(Boolean),W+'：雷のボタンの名前 '+B);
  ok(!errs.length,W+'：画面のエラー '+errs.join('/'));
  await pg.close();
}
/* 通知の文字の見やすさ（2026/11/10）：明るい色・暗い色、テーマの色6つで、文字と下地（すりガラスを画面の地の色に重ねた色）の明るさの比が4.5以上 */
{const pg=await (await b.newContext({viewport:{width:390,height:800},locale:'ja-JP'})).newPage();await pg.route(/^https?:/,r=>r.abort());
  await pg.goto(URL0+'#/dex');await pg.waitForTimeout(600);
  for(const th of ['light','dark'])for(const ac of ['purple','blue','green','pink','orange','gray']){
    await pg.evaluate(([th,ac])=>{localStorage.setItem('pctheme',th);localStorage.setItem('pcaccent',ac)},[th,ac]);await pg.reload();await pg.waitForTimeout(400);
    const r=await pg.evaluate(([th,ac])=>{
      toast('通知の見やすさの確認');const t=document.getElementById('toast'),c=getComputedStyle(t);
      const rgb=s=>s.match(/[\d.]+/g).map(Number),fg=rgb(c.color),bg=rgb(c.backgroundColor),base=rgb(getComputedStyle(document.body).backgroundColor);
      const a=bg[3]==null?1:bg[3],mix=[0,1,2].map(i=>bg[i]*a+base[i]*(1-a));
      const L=v=>{const x=v.map(n=>{n/=255;return n<=.03928?n/12.92:((n+.055)/1.055)**2.4});return .2126*x[0]+.7152*x[1]+.0722*x[2]};
      const l1=L(fg.slice(0,3)),l2=L(mix),ratio=(Math.max(l1,l2)+.05)/(Math.min(l1,l2)+.05);
      return {th:document.documentElement.dataset.theme,ratio:Math.round(ratio*10)/10}},[th,ac]);
    ok(r.th===th&&r.ratio>=4.5,`通知の文字の見やすさ ${th}・${ac}：${JSON.stringify(r)}`)}
  await pg.close()}
await b.close();
console.log(bad?`dex: ${bad}/${n} 項目が失敗`:`dex: OK（${n}項目）`);process.exit(bad?1:0);
