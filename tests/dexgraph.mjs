/* ガブリアス：図で姿を比べる案（95-dexgraph.js、?dxdir=g。別のブランチだけ）
   見本の5つのページ（ガブリアス・メガ・メガZ・マリルリ・ペリッパー）×幅320/390/430/1280×明暗：
   はみ出し・明るさの比4.5以上・押す所44px以上・エラーなし・名前と☆が1行／
   ガブリアスの3つの姿：図の文字12px以上・名前どうし／印／目盛りと重ならない・図の説明（ダメージではない）・
   計算のボタンと弱点が最初の画面に（390・1280）・⚡や下のメニューと重ならない・赤緑の札を使わない・型で使わない能力を分ける／
   姿のカード・図の印で切りかえ（その場で・スクロールしない）／その型をそのまま計算へ・戻ると同じ位置／
   キーボード（焦点が隠れない・切りかえても焦点が新しいカードに）／動きを減らす設定／文字を2倍にしても重ならない・はみ出さない。 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const GC=['445','10058','10309'],NM={445:'元の姿',10058:'メガ',10309:'メガ Z'};
const open=async(no,W,th,o={})=>{const pg=await b.newPage({viewport:{width:W,height:W===320?640:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700,reducedMotion:o.rm?'reduce':'no-preference'});
 const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.addInitScript(k=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir','g');
  if(k)document.addEventListener('DOMContentLoaded',()=>document.documentElement.style.setProperty('--fsk',String(k)))},o.k||0);
 await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForTimeout(1400);return {pg,errs}};
/* 画面の中を調べる（はみ出し・明るさ・押す所・見出し・図） */
const scan=pg=>pg.evaluate(()=>{const V=document.getElementById('view'),vr=V.getBoundingClientRect(),out=[],lo=[],sm=[];
 const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const k=/^color\(/.test(c)?1:255;const [r,g,b]=m.slice(0,3).map(v=>{v/=k;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:m[3]===undefined?1:+m[3]}};
 const bgOf=el=>{for(let e=el;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l&&l.a>.85)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
 const root=V.querySelector('.dxk')||V.querySelector('.dxn');
 for(const el of [...V.querySelectorAll('.dxd-h *'),...(root?root.querySelectorAll('*'):[])]){if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('.dxo-rest'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;
  if(!el.closest('.dxk-tw')&&(R.right>vr.right+1||R.left<vr.left-1))out.push(el.className.baseVal??el.className??el.tagName);
  if(el instanceof SVGElement&&el.tagName!=='text')continue;
  if([...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())){if(el.closest('.chip,.ftag,.dxo-sr'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;const f=lum(el.tagName==='text'?cs.fill:cs.color);if(!f)continue;const bg=bgOf(el);const cr=(Math.max(f.L,bg)+.05)/(Math.min(f.L,bg)+.05);if(cr<4.5)lo.push((el.className.baseVal??el.className)+':'+cr.toFixed(2)+':'+el.textContent.trim().slice(0,8))}}
 for(const el of [...V.querySelectorAll('.dxd-h a,.dxd-h button'),...(root?root.querySelectorAll('a,button,summary'):[])]){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;if(el.closest('.dxo-rest,.dxo-ev,.dxk-asn,.dxn-note'))continue;/* 文の中のリンク（出典など、行の中の文字のリンク）は対象外（WCAG 2.5.8 の例外） */if(el.tagName==='A'&&getComputedStyle(el).display==='inline')continue;const R=el.getBoundingClientRect();if(!R.width)continue;if(R.height<43.5||R.width<43.5)sm.push((el.className.baseVal??el.className??'')+'/'+el.tagName+'/'+el.textContent.trim().slice(0,6)+':'+Math.round(R.width)+'x'+Math.round(R.height))}
 /* 名前と☆が1行 */
 const h2=document.querySelector('.dxd-h .ph-nm h2'),fv=document.querySelector('.dxd-h .ph-nm .fav-big, .dxd-h .ph-nm [data-fav]'),hr=h2.getBoundingClientRect(),lh=parseFloat(getComputedStyle(h2).fontSize)*1.6;
 const one=hr.height<=lh&&(!fv||Math.abs((fv.getBoundingClientRect().top+fv.getBoundingClientRect().bottom)/2-(hr.top+hr.bottom)/2)<hr.height/2);
 const tb=document.querySelector('.tabbar'),fold=innerWidth<700&&tb&&getComputedStyle(tb).display!=='none'?tb.getBoundingClientRect().top:innerHeight;
 const r={out:[...new Set(out)].slice(0,5),lo:[...new Set(lo)].slice(0,5),sm:[...new Set(sm)].slice(0,5),one,hh:Math.round(hr.height),dxk:!!V.querySelector('.dxk'),dxn:!!V.querySelector('.dxn')};
 const fig=V.querySelector('.dxk-pl');if(!fig)return r;
 /* 図：文字の大きさ・重なり・枠の中 */
 const sv=fig.querySelector('svg').getBoundingClientRect(),T=[...fig.querySelectorAll('text')];
 r.minF=Math.min(...T.map(t=>parseFloat(getComputedStyle(t).fontSize)));
 const box=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-.5&&b.left<a.right-.5&&a.top<b.bottom-.5&&b.top<a.bottom-.5;
 const labs=[...fig.querySelectorAll('.dxk-pt')].map(g=>({g:g.dataset.dxkgo,t:[...g.querySelectorAll('text')].map(box),hx:[...g.querySelectorAll('.dxk-hx,.dxk-ring')].map(box)}));
 const fixed=[...fig.querySelectorAll('.dxk-tk,.dxk-at')].map(box),ov=[];
 labs.forEach((a,i)=>a.t.forEach(t=>{if(t.left<sv.left-1||t.right>sv.right+1||t.top<sv.top-1||t.bottom>sv.bottom+1)ov.push(a.g+':枠の外');
  labs.forEach((c,j)=>{if(i!==j){c.t.forEach(u=>{if(hit(t,u))ov.push(a.g+'×'+c.g+'の名前')});c.hx.forEach(u=>{if(hit(t,u))ov.push(a.g+'の名前×'+c.g+'の印')})}else c.hx.forEach(u=>{if(hit(t,u))ov.push(a.g+'の名前×自分の印')})});
  fixed.forEach(u=>{if(hit(t,u))ov.push(a.g+'×目盛り')})}));
 /* 図の中の文字は、どの2つも重ならない（目盛りと軸の名前も） */
 for(let i=0;i<T.length;i++)for(let j=i+1;j<T.length;j++){const a=box(T[i]),c=box(T[j]);if(a.width&&c.width&&hit(a,c))ov.push(T[i].textContent.slice(0,6)+'×'+T[j].textContent.slice(0,6))}
 r.ov=[...new Set(ov)];r.lab=(fig.getAttribute('aria-label')||'');r.role=fig.getAttribute('role');
 const c=document.querySelector('.dxk [data-dxacalc]').getBoundingClientRect(),w=document.querySelector('.dxk-wk').getBoundingClientRect();
 const fab=[...document.querySelectorAll('#fab')].map(e=>e.getBoundingClientRect()).filter(q=>q.width);
 const top=document.querySelector('.dxk-top');
 r.fabHit=[...top.querySelectorAll('a,button')].filter(e=>{const q=e.getBoundingClientRect();return q.width&&q.bottom<=fold&&fab.some(f=>hit(f,q))}).map(e=>e.textContent.trim().slice(0,6));
 r.cta=c.bottom<=fold+1&&c.top>=0;r.wk=w.bottom<=fold+1;r.form=document.querySelector('.dxk-pt.is-cur').dataset.dxkgo;
 r.chips=top.querySelectorAll('.is-up,.is-dn,.dxg-tr').length;r.focal=V.querySelectorAll('.dxk-pl').length;
 r.pills=[...document.querySelectorAll('.dxd-h .fam-pills')].filter(e=>e.offsetWidth).length;
 r.v=(top.querySelector('.dxk-v')||{}).textContent||'';r.g=(top.querySelector('.dxk-g')||{}).textContent||'';r.c=(top.querySelector('.dxk-c')||{}).textContent||'';r.u=(top.querySelector('.dxk-u')||{}).textContent||'';
 return r});
for(const W of [320,390,430,1280])for(const th of ['dark','light'])for(const no of [...GC,'184','279']){
 const {pg,errs}=await open(no,W,th),tag=`${no} ${W} ${th}`,r=await scan(pg),gc=GC.includes(no);
 ok(!errs.length,tag+' error '+errs[0]);ok(!r.out.length,tag+' はみ出し '+r.out);ok(!r.lo.length,tag+' 明るさ '+r.lo);ok(!r.sm.length,tag+' 押す所が小さい '+r.sm);
 ok(r.one,tag+' 名前と☆が1行 '+r.hh);
 if(!gc){ok(r.dxn&&!r.dxk,tag+' ガブリアス以外はしくみ先頭のまま');await pg.close();continue}
 ok(r.dxk&&r.focal===1&&r.pills===1,tag+' 主役の図が1つ・見出しの姿の切りかえが1か所 '+[r.focal,r.pills]);
 ok(r.minF>=12,tag+' 図の文字12px以上 '+r.minF);ok(!r.ov.length,tag+' 図の名前が重ならない '+r.ov);
 ok(r.role==='img'&&/ダメージではありません/.test(r.lab)&&/実数値/.test(r.lab),tag+' 図の説明（実数値・ダメージではない）');
 ok(r.form===no,tag+' 図の選んでいる印がいまの姿 '+r.form);ok(!r.fabHit.length,tag+' ⚡と重なるボタンがない '+r.fabHit);
 if(W===390||W===1280){ok(r.cta,tag+' 計算のボタンが最初の画面に');ok(r.wk,tag+' 弱点が最初の画面に')}
 ok(r.chips===0,tag+' 赤・緑の小さな札を並べない '+r.chips);
 if(no==='10058')ok(/特攻\+40/.test(r.u)&&/使わない/.test(r.u)&&!/特攻/.test(r.g),tag+' メガ：型で使わない特攻+40は「使わない」に分ける '+r.u);
 if(no==='10058')ok(/持ち物の自由/.test(r.v)&&/メガストーン/.test(r.c),tag+' メガ：持ち物がメガストーンに決まる '+r.v);
 if(no==='10309')ok(/じめんタイプがなくなる/.test(r.c)&&/だいちのちから/.test(r.c)&&/ふゆう/.test(r.g)&&/特攻/.test(r.g),tag+' メガZ：じめん・だいちのちから・ふゆう・特攻 '+[r.g,r.c]);
 if(no==='445')ok(/持ち物を選べる/.test(r.g)&&/いちばん低い/.test(r.c),tag+' 元の姿：持ち物を選べる・攻撃がいちばん低い '+[r.g,r.c]);
 if(no==='10058')ok(/すなのちから/.test(r.g)&&/条件つき/.test(await pg.evaluate(()=>getComputedStyle(document.querySelector('.dxk-g li.is-cnd b'),'::after').content)),tag+' すなのちからは条件つき');
 if((W===390&&th==='dark')||(W===1280&&th==='light')){
  /* 姿のカード（タップ／クリック）と図の印で切りかえ：その場で・スクロールしない */
  for(const how of ['card','point']){
   const to=how==='card'?(no==='10309'?'10058':'10309'):(no==='445'?'10058':'445');
   const y0=await pg.evaluate(()=>scrY());
   await pg.click(how==='card'?`.dxk-fc[href="#/p/${to}"]`:`.dxk-pt[data-dxkgo="${to}"] .dxk-hx`);await pg.waitForTimeout(1000);
   const s=await pg.evaluate(()=>({h:location.hash,cur:(document.querySelector('.dxk-fc[aria-current]')||{}).getAttribute?.('href'),pt:(document.querySelector('.dxk-pt.is-cur')||{dataset:{}}).dataset.dxkgo,h2:document.querySelector('.dxk-h').textContent,pill:(document.querySelector('.dxd-h .fam-pills [aria-pressed="true"]')||{}).textContent||'',sig:document.querySelector('.dxk [data-dxacalc]').dataset.dxacalc,y:scrY()}));
   ok(s.h==='#/p/'+to&&s.cur==='#/p/'+to&&s.pt===to&&s.h2.startsWith(NM[to])&&s.pill.trim()===NM[to],tag+` ${how}で切りかえ：カード・図・見出しがそろう `+JSON.stringify(s));
   ok(Math.abs(s.y-y0)<=2,tag+` ${how}で切りかえてもスクロールしない `+[y0,s.y]);
   /* 姿の切りかえは履歴を足さないので、カードで元の姿に戻す */
   await pg.click(`.dxk-fc[href="#/p/${no}"]`);await pg.waitForTimeout(900);
  }
  /* その型をそのまま計算へ・戻ると同じ位置 */
  const shown=await pg.evaluate(()=>{const b=document.querySelector('.dxk [data-dxacalc]');document.addEventListener('click',()=>{window.__cy=scrY()},{capture:true,once:true});return {sig:b.dataset.dxacalc,h:location.hash}});
  await pg.click('.dxk [data-dxacalc]');shown.y=await pg.evaluate(()=>window.__cy);await pg.waitForTimeout(900);
  const got=await pg.evaluate(()=>({h:location.hash,it:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.id),lab:(document.querySelector('.cv-src')||{}).textContent||''}));
  const [,title,it,ab,mv,sp,up,dn]=shown.sig.split('|');const atk=mv.split('.').filter(Boolean).map(Number);
  ok(/#\/calc/.test(got.h)&&got.it===it&&got.ab===ab&&got.sp===sp&&String(got.up)===up&&String(got.dn)===dn,tag+' 持ち物・特性・能力ポイント・性格がそのまま '+JSON.stringify([shown.sig,got]));
  ok(got.mv.length&&got.mv.every(id=>atk.includes(id)),tag+' 技は型の技だけ '+got.mv);ok(got.lab.includes(title),tag+' 計算の画面に型の名前 '+got.lab);
  ok(no!=='10309'||it==='garchompitez',tag+' メガZの型はガブリアスナイトZ '+it);ok(no!=='10058'||it==='garchompite',tag+' メガの型はガブリアスナイト '+it);
  await pg.evaluate(()=>{window.__F=[];const t0=performance.now();const f=()=>{window.__F.push([scrY(),!!document.querySelector('#view .dxd-h')]);if(performance.now()-t0<900)requestAnimationFrame(f)};requestAnimationFrame(f);history.back()});
  await pg.waitForTimeout(1300);
  const back=await pg.evaluate(()=>({h:location.hash,y:scrY(),F:window.__F}));
  ok(back.h===shown.h&&Math.abs(back.y-shown.y)<=4,tag+' 計算から戻ると同じ姿・同じ位置 '+JSON.stringify([back.h,back.y,shown.y]));
  ok(!back.F.filter(x=>x[1]&&Math.abs(x[0]-shown.y)>4).length,tag+' 戻るとき途中の位置が見えない');
  /* 前提と相手の一覧 */
  await pg.click('.dxk-asg');await pg.waitForTimeout(700);
  const as=await pg.evaluate(()=>{const d=document.getElementById('dxk-as');return {open:d.open,n:d.querySelectorAll('.dxk-ol li').length,N:dxgOpps().L.length,t:d.textContent,f:document.activeElement===d.querySelector('summary')}});
  ok(as.open&&as.n===as.N&&as.n>0&&/ダメージではありません/.test(as.t)&&/最速/.test(as.t)&&/0から始まっていません/.test(as.t)&&/同じ速さ/.test(as.t)&&/M-D/.test(as.t)&&as.f,tag+' 前提・相手の一覧・出どころを開ける '+JSON.stringify([as.open,as.n,as.N,as.f]));
 }
 await pg.close()}
/* キーボード：Tab で姿のカード→弱点→計算…。焦点が下のメニュー・⚡・上のタブに隠れない。Enter で切りかえても焦点は新しいカード */
for(const W of [390,1280]){const {pg}=await open('445',W,'dark'),tag=`キーボード ${W}`;
 await pg.focus('.dxk-fc[href="#/p/445"]');const seen=[];
 for(let i=0;i<12;i++){const r=await pg.evaluate(()=>{const a=document.activeElement;if(!a||!a.closest('.dxk-top'))return null;const q=a.getBoundingClientRect(),hit=(f)=>f&&f.width&&q.left<f.right&&f.left<q.right&&q.top<f.bottom&&f.top<q.bottom;
   const tb=document.querySelector('.tabbar'),fab=document.querySelector('#fab'),seg=document.getElementById('seg');const S=seg&&getComputedStyle(seg).position==='sticky'?seg.getBoundingClientRect():null;
   return {t:(a.getAttribute('aria-label')||a.textContent).trim().slice(0,14),hid:[tb&&getComputedStyle(tb).display!=='none'&&hit(tb.getBoundingClientRect())?'tabbar':'',hit(fab&&fab.getBoundingClientRect())?'fab':'',S&&q.top<S.bottom-1?'seg':''].filter(Boolean),name:!!(a.getAttribute('aria-label')||a.textContent.trim())}});
  if(!r)break;seen.push(r.t);ok(!r.hid.length,tag+' 焦点が隠れない '+r.t+' '+r.hid);ok(r.name,tag+' 名前がある '+r.t);await pg.keyboard.press('Tab');await pg.waitForTimeout(120)}
 ok(seen.length>=6,tag+' カード3つ・弱点・計算・ほかの型を Tab で回れる '+seen.length);
 await pg.focus('.dxk-fc[href="#/p/10309"]');await pg.keyboard.press('Enter');await pg.waitForTimeout(1000);
 const fk=await pg.evaluate(()=>({h:location.hash,a:document.activeElement&&document.activeElement.getAttribute('href'),cur:document.activeElement&&document.activeElement.getAttribute('aria-current')}));
 ok(fk.h==='#/p/10309'&&fk.a==='#/p/10309'&&fk.cur==='page',tag+' Enter で切りかえても焦点は新しいカード '+JSON.stringify(fk));await pg.close()}
/* 動きを減らす設定：切りかえで動きを出さない */
{const {pg}=await open('445',390,'dark',{rm:true});await pg.click('.dxk-fc[href="#/p/10309"]');await pg.waitForTimeout(80);
 const a=await pg.evaluate(()=>document.getAnimations().filter(x=>x.effect&&x.effect.target&&x.effect.target.closest&&x.effect.target.closest('.dxk')).length);
 ok(a===0,'動きを減らす設定で動かない '+a);await pg.close()}
/* 動きあり：選んだ姿が変わると速さの帯がのびる（選んだことが見て分かる） */
{const {pg}=await open('445',390,'dark');await pg.click('.dxk-fc[href="#/p/10309"]');await pg.waitForTimeout(150);
 const a=await pg.evaluate(()=>document.getAnimations().filter(x=>x.effect&&x.effect.target&&x.effect.target.closest&&x.effect.target.closest('.dxk-pl')).length);
 ok(a>=1,'切りかえで帯と印が動く '+a);await pg.close()}
/* 文字を2倍：はみ出さない・図の名前が重ならない */
for(const no of GC)for(const W of [390,1280]){const {pg,errs}=await open(no,W,'dark',{k:2}),r=await scan(pg),tag=`文字2倍 ${no} ${W}`;
 ok(!errs.length,tag+' error');ok(!r.out.length,tag+' はみ出し '+r.out);ok(!r.ov.length,tag+' 図の名前が重ならない '+r.ov);ok(r.minF>=24,tag+' 図の文字も大きくなる '+r.minF);await pg.close()}
await b.close();
console.log(fail?`dexgraph: NG ${fail}/${n}`:`dexgraph: OK（${n}項目）`);process.exit(fail?1:0);
