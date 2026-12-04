/* 図鑑の見本3匹：次の案（93-dexnext.js、?dxdir=m＝しくみ先頭〔採用〕・d＝判断先頭〔比べた案〕。プレビューのブランチだけ）
   m：4幅×明暗×文字1/2倍×3匹＝はみ出し・明るさの比4.5以上・押す所・役割1〜3・エラーなし／しくみの図が1匹に1つで最初の画面に入る／
      図のしくみが働く型を計算へそのまま渡す（持ち物・特性・性格・能力ポイント・技）／計算から戻ると同じ位置・概要／姿と形式の切りかえ／
      計算例の札／数字の帯（合計・先制技）を出さない／キーボードの順と焦点が隠れない。d：はみ出し・明るさ・押す所・エラー。 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const FOCUS={445:'.dxn-forms',10058:'.dxn-forms',10309:'.dxn-forms',184:'.dxc-pow',279:'.dxc-wx'},ABIL={184:'huge-power',279:'drizzle'};
const M=[];for(const W of [320,390,430,1280])for(const th of ['dark','light'])for(const fs of [1,2])M.push(['m',W,th,fs]);
for(const W of [390,1280])for(const th of ['dark','light'])M.push(['d',W,th,1]);
for(const [d,W,th,fs] of M)for(const no of d==='m'?['445','10058','10309','184','279']:['445','184','279']){
 const pg=await b.newPage({viewport:{width:W,height:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
 const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.addInitScript(d=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir',d)},d);
 await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForTimeout(1300);
 if(fs!==1){await pg.evaluate(f=>document.documentElement.style.setProperty('--fsk',f),fs);await pg.waitForTimeout(200)}
 const tag=`${d} ${no} ${W} ${th} fs${fs}`;
 const r=await pg.evaluate(()=>{const V=document.getElementById('view'),vr=V.getBoundingClientRect(),out=[],lo=[],sm=[];
  const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const k=/^color\(/.test(c)?1:255;const [r,g,b]=m.slice(0,3).map(v=>{v/=k;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:m[3]===undefined?1:+m[3]}};
  const bgOf=el=>{for(let e=el;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l&&l.a>.9)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
  for(const el of V.querySelectorAll('.dxd-h *,.dxd-o *')){if(el.closest('details:not([open])')&&!el.matches('summary')&&!el.closest('summary'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;
   if(R.right>vr.right+1||R.left<vr.left-1)out.push(el.className||el.tagName);
   if(el.childNodes.length&&[...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())){if(el.closest('.chip'))continue;/* 姿の札（.ftag）は全画面共通の部品で、グラデーションの上の黒い文字（比6以上）。背景色を読めないので別に確かめる */if(el.closest('.ftag'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5||el.closest('.dxo-sr'))continue;const f=lum(cs.color);if(!f)continue;const bg=bgOf(el);const cr=(Math.max(f.L,bg)+.05)/(Math.min(f.L,bg)+.05);if(cr<4.5)lo.push((el.className||el.tagName)+':'+cr.toFixed(2)+':'+el.textContent.trim().slice(0,8))}}
  for(const el of V.querySelectorAll('.dxd-h a,.dxd-h button,.dxd-o button,.dxd-o summary,.dxd-o .dxl-m')){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;if(el.closest('.dxo-rest'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;if(R.height<38||R.width<44)sm.push((el.className||el.tagName)+':'+Math.round(R.width)+'x'+Math.round(R.height)+':'+el.textContent.trim().slice(0,6))}
  return {out:[...new Set(out)].slice(0,5),lo:[...new Set(lo)].slice(0,5),sm:[...new Set(sm)].slice(0,5),roles:document.querySelectorAll('.dxd-roles>ul>li,.dxd-roles-t>span,.dxa-roles>ul>li').length}});
 ok(!errs.length,tag+' error '+errs[0]);ok(!r.out.length,tag+' はみ出し '+r.out);ok(!r.lo.length,tag+' 明るさ '+r.lo);ok(!r.sm.length,tag+' 小さい '+r.sm);ok(r.roles>=1&&r.roles<=3,tag+' 役割の数 '+r.roles);
 if(d==='m'){
  const q=await pg.evaluate(([sel])=>{const tb=document.querySelector('.tabbar'),fold=tb&&getComputedStyle(tb).display!=='none'?tb.getBoundingClientRect().top:innerHeight;
   const figs=document.querySelectorAll('#view .dxn-fx figure'),f=figs[0];let vis=0;if(f){const R=f.getBoundingClientRect();vis=Math.max(0,Math.min(R.bottom,fold)-Math.max(R.top,0))/R.height}
   return {figs:figs.length,kind:!!(f&&f.matches(sel)),vis,kpi:!!document.querySelector('#view .dxa-kpi,#view .dxd-kpi'),ex:!!document.querySelector('#view .dxn-ex'),
    ab:((document.querySelector('#view .dxn-card [data-dxacalc]')||{}).dataset||{}).dxacalc||'',hd:getComputedStyle(document.getElementById('hdr')).visibility,
    top:Math.round(document.querySelector('.dxd-h').getBoundingClientRect().top),fold}},[FOCUS[no]]);
  ok(q.figs===1&&q.kind,tag+' M：しくみの図が1つ（'+FOCUS[no]+'）');
  if(fs===1&&W>=390&&W<700)ok(q.vis>=.8,tag+' M：図が最初の画面に8割以上 '+q.vis.toFixed(2));
  ok(!q.kpi,tag+' M：数字の帯（合計・先制技）を出さない');
  ok(no==='279'?!q.ex:q.ex,tag+' M：計算した図に「計算例」の札（天気のしくみは決まりなので付けない）');
  if(ABIL[no])ok(q.ab.split('|')[3]===ABIL[no],tag+' M：図のしくみが働く特性の型を計算へ '+q.ab);
  ok(q.hd==='hidden'&&q.top<40,tag+' M：名前が見えている間は上の帯が場所をとらない');
  if((W===390||W===1280)&&fs===1){
   await pg.evaluate(()=>{document.activeElement&&document.activeElement.blur();document.scrollingElement.scrollTop=0;document.body.scrollTop=0});
  const seen=[],hidden=[];
  for(let i=0;i<40;i++){await pg.keyboard.press('Tab');const x=await pg.evaluate(()=>{const e=document.activeElement;if(!e||e===document.body)return null;
    const k=e.matches('.dxa-back')?'back':e.matches('[data-dxf]')?'fmt':e.closest('.dxa-why')?'why':e.matches('[data-dxacalc]')?'calc':null;if(!k)return {k:null};
    const R=e.getBoundingClientRect(),cov=['#hdr','#seg','.tabbar','.fabwrap.dock .fab'].map(s=>document.querySelector(s)).filter(o=>o&&getComputedStyle(o).visibility!=='hidden'&&getComputedStyle(o).display!=='none'&&!o.contains(e)).some(o=>{const Q=o.getBoundingClientRect();return Q.width&&R.top<Q.bottom-1&&R.bottom>Q.top+1&&R.left<Q.right&&R.right>Q.left&&(Math.min(R.bottom,Q.bottom)-Math.max(R.top,Q.top))>=R.height-1});
    const fv=getComputedStyle(e).outlineStyle!=='none'||getComputedStyle(e).boxShadow!=='none';
    return {k,cov,fv,inV:R.top>=0&&R.bottom<=innerHeight}});
   if(x&&x.k&&!seen.includes(x.k)){seen.push(x.k);if(x.cov||!x.fv)hidden.push(x)}if(seen.includes('calc'))break}
   ok(['back','fmt','why','calc'].every((k,i)=>seen.indexOf(k)===i),tag+' M：Tab の順（戻る→形式→なぜ？→計算） '+seen);
   ok(!hidden.length,tag+' M：焦点の印が見え、ほかの部品に隠れない '+JSON.stringify(hidden));
   await pg.evaluate(()=>{document.activeElement&&document.activeElement.blur();document.scrollingElement.scrollTop=0;document.body.scrollTop=0});
  }
  if(W===390&&th==='dark'&&fs===1){
   /* 形式：型の行がダブルになる */
   await pg.click('.dxd-h [data-dxf="double"]');await pg.waitForTimeout(400);
   ok(/ダブル/.test(await pg.evaluate(()=>(document.querySelector('#view .dxn-card .dxa-ctx')||{}).textContent||'')),tag+' M：形式を切りかえると型の行もダブル');
   await pg.click('.dxd-h [data-dxf="single"]');await pg.waitForTimeout(400);
   /* 型をそのまま計算へ・戻ると同じ位置 */
   const shown=await pg.evaluate(()=>{const b=document.querySelector('#view .dxn-card [data-dxacalc]');b.scrollIntoView({block:'center'});return {sig:b.dataset.dxacalc,y:scrY(),title:document.getElementById('dxn-bt').textContent}});
   await pg.click('#view .dxn-card [data-dxacalc]');await pg.waitForTimeout(900);
   const got=await pg.evaluate(()=>({h:location.hash,it:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.id),lab:(document.querySelector('.cv-src')||{}).textContent||''}));
   const [kind,title,it,ab,mv,sp,up,dn]=shown.sig.split('|');const atk=mv.split('.').filter(Boolean).map(Number);
   ok(/#\/calc/.test(got.h)&&got.it===it&&got.ab===ab&&got.sp===sp&&String(got.up)===up&&String(got.dn)===dn,tag+' M：持ち物・特性・能力ポイント・性格がそのまま '+JSON.stringify([shown.sig,got]));
   ok(got.mv.length&&got.mv.every(id=>atk.includes(id)),tag+' M：技は型の技だけ '+got.mv);
   ok(got.lab.includes(title),tag+' M：計算の画面に型の名前 '+got.lab);
   /* 戻る：1コマずつ位置を記録し、図鑑の画面が出てから途中の位置（前は392px）が見えないこと */
   await pg.evaluate(()=>{window.__F=[];const t0=performance.now();const f=()=>{window.__F.push([scrY(),!!document.querySelector('#view .dxd-h')]);if(performance.now()-t0<900)requestAnimationFrame(f)};requestAnimationFrame(f);history.back()});
   await pg.waitForTimeout(1300);
   const back=await pg.evaluate(()=>({tab:document.querySelector('#seg [data-i="0"]').getAttribute('aria-selected'),y:scrY(),h:location.hash,F:window.__F}));
   ok(back.tab==='true'&&Math.abs(back.y-shown.y)<=4,tag+' M：計算から戻ると概要の同じ位置 '+JSON.stringify([back.y,back.tab,shown.y]));
   const flash=back.F.filter(x=>x[1]&&Math.abs(x[0]-shown.y)>4).map(x=>x[0]);
   ok(!flash.length,tag+' M：戻るとき途中の位置が見えない '+[...new Set(flash)].join(','));
   if(no==='445'){
    /* 図の中の姿の名前で切りかえられる・メガストーンが未確認なら書く */
    const cap=await pg.evaluate(()=>({t:document.querySelector('.dxn-forms figcaption').textContent,href:(document.querySelector('.dxn-forms figcaption a')||{}).href||'',lab:[...document.querySelectorAll('.dxn-fwide .dxn-fl')].map(e=>e.textContent)}));
    ok(/ガブリアスナイト・ガブリアスナイトZは、公式の「使える持ち物」（レギュレーションM-D）に載っています/.test(cap.t)&&!/確かめられていません/.test(cap.t)&&/pokemonchampions\.jp/.test(cap.href),tag+' M：メガストーン2つは公式の M-D の持ち物一覧に載っていると書く '+cap.t);
    ok(cap.lab.join('|')==='最速の素早さ実数値|攻撃種族値|特攻種族値',tag+' M：図の中に実数値と種族値の区別 '+cap.lab);
    await pg.click('.dxn-forms a[href="#/p/10309"]:visible');await pg.waitForTimeout(1200);
    const z=await pg.evaluate(()=>({h:location.hash,cur:([...document.querySelectorAll('.dxn-forms .is-cur b')].find(e=>e.offsetWidth)||{}).textContent,pill:(document.querySelector('.dxd-h .fam-pills [aria-pressed="true"]')||{}).textContent,ctx:(document.querySelector('#view .dxn-card .dxa-ctx')||{}).textContent||''}));
    ok(z.h==='#/p/10309'&&/Z/.test(z.cur)&&/Z/.test(z.pill)&&/Z/.test(z.ctx),tag+' M：姿の切りかえ（図・上の切りかえ・型の行がそろう） '+JSON.stringify(z));
   }
  }
 }
 await pg.close()}
await b.close();console.log(`checks ${n} fail ${fail}`);process.exit(fail?1:0);
