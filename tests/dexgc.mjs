/* ガブリアスの最初の画面：2つの案（94-dexgc.js、?dxdir=f＝姿の切りかえ先頭・t＝対戦の取捨先頭。別のブランチだけ）
   3つの姿×幅320/390/1280×明暗：はみ出し・明るさの比4.5以上・押す所・エラーなし／計算のボタンと弱点が最初の画面に／
   図の中で姿を切りかえると、変わったこと（F）・図の印（T）・計算する型が新しい姿になる／その型をそのまま計算へ（持ち物・特性・性格・能力ポイント・技）／
   計算から戻ると同じ位置・途中の位置が見えない／キーボードで切りかえても焦点が新しい姿に／ほかのポケモンでは f・t でもしくみ先頭のまま。 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const open=async(d,no,W,th)=>{const pg=await b.newPage({viewport:{width:W,height:W===320?640:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
 const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
 await pg.addInitScript(d=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir',d)},d);
 await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForTimeout(1300);return {pg,errs}};
for(const d of ['f','t'])for(const W of [320,390,1280])for(const th of ['dark','light'])for(const no of ['445','10058','10309']){
 const {pg,errs}=await open(d,no,W,th),tag=`${d} ${no} ${W} ${th}`;
 const r=await pg.evaluate(()=>{const V=document.getElementById('view'),vr=V.getBoundingClientRect(),out=[],lo=[],sm=[];
  const lum=c=>{const m=c.match(/[\d.]+/g);if(!m)return null;const k=/^color\(/.test(c)?1:255;const [r,g,b]=m.slice(0,3).map(v=>{v/=k;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:m[3]===undefined?1:+m[3]}};
  const bgOf=el=>{for(let e=el;e;e=e.parentElement){const c=getComputedStyle(e).backgroundColor;const l=lum(c);if(l&&l.a>.85)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
  for(const el of V.querySelectorAll('.dxg *')){if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('.dxo-rest'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;
   if(R.right>vr.right+1||R.left<vr.left-1)out.push(el.className.baseVal??el.className??el.tagName);
   if(el instanceof SVGElement&&el.tagName!=='text')continue;
   if([...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())){if(el.closest('.chip,.ftag,.dxo-sr'))continue;const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;const f=lum(el.tagName==='text'?cs.fill:cs.color);if(!f)continue;const bg=bgOf(el);const cr=(Math.max(f.L,bg)+.05)/(Math.min(f.L,bg)+.05);if(cr<4.5)lo.push((el.className.baseVal??el.className)+':'+cr.toFixed(2)+':'+el.textContent.trim().slice(0,8))}}
  for(const el of V.querySelectorAll('.dxg a,.dxg button,.dxg summary,.dxd-h a,.dxd-h button')){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;if(el.closest('.dxo-rest,.dxo-ev,.dxg-fn'))continue;/* 文の中のリンク（出典）は押す所の大きさの対象外 */const R=el.getBoundingClientRect();if(!R.width)continue;if(R.height<38||R.width<38)sm.push((el.className.baseVal??el.className??'')+'/'+el.tagName+'/'+el.textContent.trim().slice(0,6)+':'+Math.round(R.width)+'x'+Math.round(R.height))}
  const tb=document.querySelector('.tabbar'),fold=innerWidth<700&&tb&&getComputedStyle(tb).display!=='none'?tb.getBoundingClientRect().top:innerHeight;
  const c=document.querySelector('.dxg-cta [data-dxacalc]').getBoundingClientRect(),w=document.querySelector('.dxg-wk').getBoundingClientRect();
  const fab=[...document.querySelectorAll('#fab')].map(e=>e.getBoundingClientRect()).filter(q=>q.width);
  const hit=fab.some(q=>!(q.right<=c.left||q.left>=c.right||q.bottom<=c.top||q.top>=c.bottom));
  return {out:[...new Set(out)].slice(0,5),lo:[...new Set(lo)].slice(0,5),sm:[...new Set(sm)].slice(0,5),cta:c.bottom<=fold+1&&c.top>=0,wk:w.top<fold,hit,cur:document.querySelector('.dxg-cta').dataset.form,
   focal:document.querySelectorAll('.dxg-top .dxg-swf,.dxg-top .dxg-pl').length,pills:[...document.querySelectorAll('.dxd-h .fam-pills')].filter(e=>e.offsetWidth).length}});
 ok(!errs.length,tag+' error '+errs[0]);ok(!r.out.length,tag+' はみ出し '+r.out);ok(!r.lo.length,tag+' 明るさ '+r.lo);ok(!r.sm.length,tag+' 小さい '+r.sm);
 ok(r.cta,tag+' 計算のボタンが最初の画面に');ok(!r.hit,tag+' 計算のボタンが⚡と重ならない');ok(W===390?r.wk:true,tag+' 弱点が最初の画面に');ok(r.cur===no,tag+' 計算する型がいまの姿 '+r.cur);
 ok(r.focal===1,tag+' 主役の図が1つ');ok(d==='f'?r.pills===0:r.pills===1,tag+' 姿の切りかえが1か所 '+r.pills);
 if(W===390&&th==='dark'&&d==='f'&&no==='445'){
  /* 直し：元の姿を開いたときも、メガ・メガZで変わることを最初の画面に（押す前に分かる） */
  const pv=await pg.evaluate(()=>{const e=document.querySelector('.dxg-pv'),tb=document.querySelector('.tabbar');return e?{t:e.textContent,in:e.getBoundingClientRect().bottom<=tb.getBoundingClientRect().top,n:e.querySelectorAll('a[href^="#/p/"]').length}:null});
  ok(pv&&pv.in&&pv.n===2&&/攻撃\+40/.test(pv.t)&&/特攻\+61/.test(pv.t)&&/じめんがなくなる/.test(pv.t)&&/ふゆう/.test(pv.t),tag+' F：元の姿でもメガ・メガZで変わることが最初の画面に '+JSON.stringify(pv));
 }
 if(W===390&&th==='dark'){
  /* 図の中で姿を切りかえる（F＝大きなボタン、T＝図の点）：その場で、変わったこと・計算する型が新しい姿に */
  const to=no==='10309'?'10058':'10309',sel=d==='f'?`.dxg-swf a[href="#/p/${to}"]`:`.dxg-pl a[href="#/p/${to}"] circle`;
  const y0=await pg.evaluate(()=>scrY());
  await pg.click(sel);await pg.waitForTimeout(1000);
  const s=await pg.evaluate(()=>({h:location.hash,cta:document.querySelector('.dxg-cta').dataset.form,ctx:document.querySelector('.dxg-cta small').textContent,dh:(document.querySelector('.dxg-dh')||{}).textContent||'',cur:(document.querySelector('.dxg-pp.is-cur .dxg-pn,.dxg-fo.is-cur b')||{}).textContent||'',pill:(document.querySelector('.dxd-h .fam-pills [aria-pressed="true"]')||{}).textContent||'',y:scrY(),sub:(document.querySelector('.dxg-sub')||{}).textContent||''}));
  const nm={10058:'メガ',10309:'メガ Z',445:'元の姿'};
  ok(s.h==='#/p/'+to&&s.cta===to&&s.ctx.startsWith(nm[to])&&s.cur.trim()===nm[to]&&s.pill.trim()===nm[to],tag+' 切りかえで姿・計算する型・見出しがそろう '+JSON.stringify(s));
  ok(Math.abs(s.y-y0)<=2,tag+' 切りかえでスクロールしない '+[y0,s.y]);
  if(d==='f')ok(new RegExp(`${nm[no]}\\s*→\\s*${nm[to]}で変わること`).test(s.dh),tag+' F：前の姿から変わったことを出す '+s.dh);
  if(d==='t')ok(s.sub.includes(nm[to]),tag+' T：速さの一文も新しい姿 '+s.sub);
  if(d==='f'&&to==='10309'){const z=await pg.evaluate(()=>document.querySelector('.dxg-dx').textContent);ok(/じめんがなくなる/.test(z)&&/ふゆう/.test(z)&&/ガブリアスナイトZ/.test(z)&&/公式/.test(z),tag+' F：メガZで変わること（タイプ・特性・持ち物と公式の一覧） '+z)}
  /* その型をそのまま計算へ */
  const shown=await pg.evaluate(()=>{const b=document.querySelector('.dxg-cta [data-dxacalc]');return {sig:b.dataset.dxacalc,y:scrY(),title:document.querySelector('.dxg-cta span').textContent}});
  await pg.click('.dxg-cta [data-dxacalc]');await pg.waitForTimeout(900);
  const got=await pg.evaluate(()=>({h:location.hash,it:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.id),lab:(document.querySelector('.cv-src')||{}).textContent||''}));
  const [,title,it,ab,mv,sp,up,dn]=shown.sig.split('|');const atk=mv.split('.').filter(Boolean).map(Number);
  ok(/#\/calc/.test(got.h)&&got.it===it&&got.ab===ab&&got.sp===sp&&String(got.up)===up&&String(got.dn)===dn,tag+' 持ち物・特性・能力ポイント・性格がそのまま '+JSON.stringify([shown.sig,got]));
  ok(got.mv.length&&got.mv.every(id=>atk.includes(id)),tag+' 技は型の技だけ '+got.mv);ok(got.lab.includes(title),tag+' 計算の画面に型の名前 '+got.lab);
  ok(to!=='10309'||it==='garchompitez',tag+' メガZの型はガブリアスナイトZ '+it);ok(to!=='10058'||it==='garchompite',tag+' メガの型はガブリアスナイト '+it);
  await pg.evaluate(()=>{window.__F=[];const t0=performance.now();const f=()=>{window.__F.push([scrY(),!!document.querySelector('#view .dxd-h')]);if(performance.now()-t0<900)requestAnimationFrame(f)};requestAnimationFrame(f);history.back()});
  await pg.waitForTimeout(1300);
  const back=await pg.evaluate(()=>({h:location.hash,y:scrY(),F:window.__F,cta:(document.querySelector('.dxg-cta')||{dataset:{}}).dataset.form}));
  ok(back.h==='#/p/'+to&&back.cta===to&&Math.abs(back.y-shown.y)<=4,tag+' 計算から戻ると同じ姿・同じ位置 '+JSON.stringify([back.h,back.y,shown.y]));
  ok(!back.F.filter(x=>x[1]&&Math.abs(x[0]-shown.y)>4).length,tag+' 戻るとき途中の位置が見えない');
  /* キーボード：図の中の姿で Enter → 焦点が新しい姿の同じ場所に */
  const kb=d==='f'?`.dxg-swf a[href="#/p/445"]`:`.dxg-tr a[href="#/p/445"]`;
  await pg.focus(kb);await pg.keyboard.press('Enter');await pg.waitForTimeout(1000);
  const fk=await pg.evaluate(()=>({h:location.hash,a:document.activeElement&&document.activeElement.closest('.dxg')?document.activeElement.getAttribute('href')||document.activeElement.className:''}));
  ok(fk.h==='#/p/445'&&/#\/p\/445|dxg/.test(fk.a)&&fk.a!=='',tag+' キーボードで切りかえても焦点が図の中に '+JSON.stringify(fk));
 }
 await pg.close()}
/* ほかのポケモンでは f・t でもしくみ先頭 */
for(const d of ['f','t']){const {pg,errs}=await open(d,'184',390,'dark');const x=await pg.evaluate(()=>({m:!!document.querySelector('.dxn-m'),g:!!document.querySelector('.dxg')}));ok(!errs.length&&x.m&&!x.g,d+' 184：しくみ先頭のまま '+JSON.stringify(x));await pg.close()}
await b.close();
console.log(fail?`dexgc: NG ${fail}/${n}`:`dexgc: OK（${n}項目）`);process.exit(fail?1:0);
