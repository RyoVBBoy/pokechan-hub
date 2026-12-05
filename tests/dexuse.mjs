/* 図鑑：使う人の目的から作り直す案（96-dexuse.js、?dxdir=u。別のブランチだけ）
   見本のページ（ガブリアス・メガ・メガZ・マリルリ・ペリッパー）×シングル/ダブル：
   ① 立ち位置に出典（Showdown・前のレギュレーションM-C・月）／前の案の「〇匹中〇匹より速い」（種族値などで選んだ相手）の見出しが無い
   ② 型：集計の行があれば項目ごとの1位（持ち物・特性）、筋が通らない組み合わせ（マリルリ）は当サイトの提案に切りかえて理由を書く
   ③ 1対1の相手＝mvpOpps の上位20匹そのまま（名前・順位）・3つの組の数の合計＝相手の数・結果は dgMatch と同じ
   ④ 素早さ：型の実数値と、相手の実数値の順（攻撃・特攻は混ぜない）
   ⑤ 計算への受けわたし：型のボタン＝画面の型そのまま（持ち物・特性・振り方・性格・攻撃技）、相手のボタン＝その相手の型。戻ると概要
   ⑥ 幅320/390/1280×明暗：はみ出しなし・明るさの比4.5以上・押す所44px以上・文字12px以上・エラーなし。1280 は右の列に目次 */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const open=async(no,W,th,fmt)=>{const pg=await b.newPage({viewport:{width:W,height:W===320?640:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
  const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.addInitScript(([th,f])=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir','u');localStorage.setItem('pctheme',th);if(f)localStorage.setItem('pcfmt',f)},[th,fmt||'']);
  await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);
  await pg.waitForSelector('#ovpanel .du-x',{timeout:20000}).catch(()=>{});await pg.waitForTimeout(500);return {pg,errs}};
const PAGES=['445','10058','10309','184','279'];
/* ①〜④：中身 */
for(const no of PAGES)for(const fmt of ['single','double']){
  const {pg,errs}=await open(no,390,'dark',fmt);
  const r=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .du-x');if(!X)return null;
    const M=dxuCur(),O=mvpOpps(M.f).list.slice(0,20);
    /* 同じ型・同じ条件で dgMatch を数え直す（画面の結果と同じか） */
    const again=mvpCtx([{no:M.base,set:M.sv}],()=>{const keep=WX_MEGA;WX_MEGA=M.stone?M.base:null;try{const a=mkMon(byNo[M.base],'me',savedToCalc(M.base,M.sv));return O.map(op=>dgMatch(a,op.o).k)}finally{WX_MEGA=keep}});
    return {txt:X.innerText,src:(X.querySelector('.du-src')||{}).innerText||'',fmt:M.f,isData:M.src.k==='data',mixed:M.mixed,
      it:M.sv.it&&M.sv.it.k,rowIt:M.row&&M.row.it[0][0],ab:M.sv.ab&&M.sv.ab.k,
      names:M.mu.map(x=>x.op.n),onames:O.map(o=>o.n),ranks:M.mu.map(x=>x.op.rank),ks:M.mu.map(x=>x.k),again,
      groups:[...X.querySelectorAll('.du-g .du-gh b')].map(e=>+e.textContent),rows:X.querySelectorAll('.du-mu-r').length,
      spe:M.spe,st5:calcStats(M.form||byNo[M.p.no],M.sv.sp,M.sv.up,M.sv.dn)[5],lad:[...X.querySelectorAll('.du-lad li:not(.du-ladx) b')].map(e=>+e.textContent),
      side:!!document.getElementById('du-toc')}});
  const k=`${no} ${fmt}`;
  ok(r,`${k}：概要が出る`);if(!r)continue;
  ok(/Pokémon Showdown/.test(r.src)&&/M[-\u2011]C/.test(r.src)&&/2026年10月/.test(r.src),`${k}：立ち位置に出典（${r.src}）`);
  ok(!/\d+匹中\d+匹より速い|29匹/.test(r.txt),`${k}：種族値などで選んだ相手の「〇匹中〇匹」を使わない`);
  if(r.isData){ok(r.it===(r.rowIt==='leek'?'stick':r.rowIt)||no==='10058'||no==='10309'||!r.rowIt,`${k}：持ち物は集計の1位（${r.it}/${r.rowIt}）`)}
  if(no==='184'&&fmt==='single')ok(!r.isData&&r.mixed!=null&&/使い方の違う型/.test(r.txt),`${k}：筋の通らない組み合わせは当サイトの提案に切りかえて理由を書く`);
  ok(r.names.length===r.onames.length&&r.names.every((x,i)=>x===r.onames[i]),`${k}：相手＝使用率の上位20匹そのまま`);
  ok(r.ranks.every((x,i)=>i===0||x>r.ranks[i-1]),`${k}：相手は使用率の順`);
  ok(r.ks.every((x,i)=>x===r.again[i]),`${k}：結果が dgMatch と同じ`);
  ok(r.groups.reduce((a,c)=>a+c,0)===r.names.length,`${k}：3つの組の数の合計＝相手の数`);
  ok(r.rows===r.names.length,`${k}：相手の行がすべてある（${r.rows}）`);
  ok(r.spe===r.st5,`${k}：素早さは型の実数値（${r.spe}/${r.st5}）`);
  ok(r.lad.every((x,i)=>i===0||x<=r.lad[i-1]),`${k}：素早さのはしごは速い順`);
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* ⑤ 計算への受けわたし */
{
  const {pg,errs}=await open('10309',390,'dark');
  for(const no of PAGES){
    await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForSelector('#ovpanel .du-x',{timeout:20000});await pg.waitForTimeout(300);
    const want=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv);return {item:c.item||'',ab:c.ab||'',sp:M.sv.sp.join('.'),up:M.sv.up,dn:M.sv.dn,mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(','),
      shownIt:(document.querySelector('.du-spec dd b')||{}).textContent,itn:ITEMN[c.item]||'なし',opSv:(()=>{const id=document.querySelector('.du-mu-r [data-ducalc]').dataset.ducalc.slice(3);const r=mvpRows(M.f).rows.find(r=>r.id===id);const S=mvpSetRaw(M.f,r);const c2=savedToCalc(r.no,S);return {no:r.no,item:c2.item||'',mv:c2.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(',')}})()}});
    ok(want.shownIt===want.itn,`${no}：画面の持ち物＝計算に渡す持ち物（${want.shownIt}/${want.itn}）`);
    await pg.evaluate(()=>document.querySelector('.du-act .du-btn').click());await pg.waitForTimeout(400);
    const a=await pg.evaluate(()=>({h:location.hash,item:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.n).join(','),src:CS.a.src}));
    ok(a.h==='#/calc'&&a.item===want.item&&a.ab===want.ab&&a.sp===want.sp&&a.up===want.up&&a.dn===want.dn&&a.mv===want.mv&&a.src==='guide',`${no}：型をそのまま計算へ ${JSON.stringify(a)} / ${JSON.stringify(want)}`);
    await pg.goBack();await pg.waitForSelector('#ovpanel .du-x',{timeout:20000});await pg.waitForTimeout(300);
    ok(await pg.evaluate(()=>document.querySelector('#seg [aria-selected=true]').textContent.trim()==='概要'),`${no}：計算から戻ると概要`);
    await pg.evaluate(()=>{const d=document.querySelector('.du-mu-r');d.open=true;d.querySelector('[data-ducalc]').click()});await pg.waitForTimeout(400);
    const d=await pg.evaluate(()=>({h:location.hash,no:CS.d.no,item:CS.d.item,mv:CS.d.moves.map(m=>m.n).join(',')}));
    ok(d.h==='#/calc'&&d.no===want.opSv.no&&d.item===want.opSv.item&&d.mv===want.opSv.mv,`${no}：相手の行から、その相手の型を受ける側へ ${JSON.stringify(d)}`);
    await pg.goBack();await pg.waitForTimeout(300);
  }
  ok(!errs.length,`受けわたし：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* ⑥ 見た目の決まり */
for(const no of PAGES)for(const W of [320,390,1280])for(const th of ['dark','light']){
  const {pg,errs}=await open(no,W,th);
  const m=await pg.evaluate(()=>{
    const X=document.querySelector('#ovpanel .du-x'),H=document.querySelector('#view .dxd-h'),vr=document.getElementById('view').getBoundingClientRect();
    const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&!e.closest('details:not([open])')||e.matches('summary')};
    const lum=c=>{const a=c.match(/[\d.]+/g);if(!a)return null;const [r,g,b]=a.slice(0,3).map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:a[3]===undefined?1:+a[3]}};
    const bgOf=el=>{for(let e=el;e;e=e.parentElement){const l=lum(getComputedStyle(e).backgroundColor);if(l&&l.a>.85)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
    const low=[],small=[],out=[],tiny=[];
    for(const el of [...H.querySelectorAll('*'),...X.querySelectorAll('*')]){
      if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('.du-rest0,svg'))continue;
      const R=el.getBoundingClientRect();if(!R.width||!R.height)continue;
      if(R.right>vr.right+1||R.left<vr.left-1)out.push(el.className||el.tagName);
      if(![...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim()))continue;if(el.closest('.chip'))continue;
      const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;
      const f=lum(cs.color).L,bg=bgOf(el),cr=(Math.max(f,bg)+.05)/(Math.min(f,bg)+.05),fs=parseFloat(cs.fontSize);
      if(cr<4.5)low.push(el.textContent.trim().slice(0,14)+':'+cr.toFixed(2));if(fs<12)tiny.push(el.textContent.trim().slice(0,10)+':'+fs)}
    for(const el of [...X.querySelectorAll('a,button,summary'),...H.querySelectorAll('a,button')]){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;if(el.closest('.du-rest0,.du-fn,.du-src,.du-srcl2,.du-warn'))continue;
      const R=el.getBoundingClientRect();if(!R.width)continue;if(R.height<43.5||R.width<43.5)small.push((el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,12)+':'+Math.round(R.width)+'x'+Math.round(R.height))}
    const toc=document.getElementById('du-toc');
    return {sw:document.documentElement.scrollWidth,iw:innerWidth,low,small,out,tiny,toc:!!toc&&toc.getBoundingClientRect().width>0,tocN:toc?toc.querySelectorAll('a').length:0};
  });
  const k=`${no} ${W} ${th}`;
  ok(m.sw<=m.iw,`${k}：はみ出しなし（${m.sw}）`);ok(!m.out.length,`${k}：中身が画面の外に出ない ${m.out.slice(0,4).join(',')}`);
  ok(!m.low.length,`${k}：明るさの比4.5以上 ${m.low.slice(0,4).join(' ')}`);
  ok(!m.small.length,`${k}：押す所44px以上 ${m.small.slice(0,4).join(' ')}`);
  ok(!m.tiny.length,`${k}：文字12px以上 ${m.tiny.slice(0,4).join(' ')}`);
  if(W===1280)ok(m.toc&&m.tocN>=5,`${k}：右の列に目次（${m.tocN}）`);
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
await b.close();
console.log(`dexuse: ${n-fail}/${n} OK`);if(fail)process.exit(1);
