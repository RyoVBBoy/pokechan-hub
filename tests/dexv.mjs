/* 図鑑：入口としての概要（案V、96-dexv.js、?dxdir=v。別のブランチだけ）
   見本のページ（ガブリアス・メガ・メガZ・マリルリ・ペリッパー）：
   ① 3つの層（知る・使う・調べる）の順。最初の画面（390×844）に 役わりの一文・弱点のタイプ・おすすめの型（たたみ）・計算のボタン
   ② そのポケモンだけの図：ガブリアス＝3つの姿の表（種族値・元の姿との差はデータと同じ）／マリルリ＝種族値→実数値112→224→896・HP 207→104（相手との比べは出さない）／
      ペリッパー＝あめは両方の場・ダメージの補正と技の威力の変化と命中を分ける・はじまりと終わり・仲間は「理由とは限らない」（メガはメガの特性で）
   ③ 出どころは札をくり返さず、まとまりごとの1行と「前提」のたたみ（前提の文は消さない）。使用率の順位は最初の層に出さない
   ④ 計算への受けわたし：型のボタン・帯の「計算」・右の列（PC）＝画面の型そのまま、積んだあと＝ランク、スカーフ＝持ち物だけ、あめ＝天気だけ、苦手な相手＝相手の型
   ⑤ 幅320/390/430/1280×明暗・文字200%・キーボード・動きを減らす設定・部品の数：はみ出しなし・明るさの比4.5以上・押す所44px以上（文の中は24px）・文字12px以上・ずれ0.1未満・エラーなし
   ⑥ ほかの案（U・S）は変わらない
   案X（2026/12/05）：ひとこと＋事実の一文／相棒はプロフィールの相棒だけ（お気に入りでは出ない）／あなたの型とおすすめの型（おすすめにあなたの型を使わない・違いの表）／
      触って理解する図：マリルリ＝224→896・207→104・ちからもちを外すと112、ペリッパー＝あめを降らせると「あめの中」の列・計算へ、ガブリアス＝姿を選ぶと種族値・差・計算（メガストーン） */
import {chromium} from 'playwright';
import {fileURLToPath} from 'url';import path from 'path';
const dist=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..','dist');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
let fail=0,n=0;const ok=(c,m)=>{n++;if(!c){fail++;console.log('NG',m)}};
const open=async(no,W,th,fmt,dir='v')=>{const pg=await b.newPage({viewport:{width:W,height:W===320?640:W<700?844:900},locale:'ja-JP',colorScheme:th,isMobile:W<700,hasTouch:W<700});
  const errs=[];pg.on('pageerror',e=>errs.push(String(e)));
  await pg.addInitScript(([th,f,d])=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir',d);localStorage.setItem('pctheme',th);if(f)localStorage.setItem('pcfmt',f);
    window.__ls=[];window.__t0=0;
    new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.__ls.push([e.startTime,e.value])}).observe({type:'layout-shift',buffered:true});
    new MutationObserver(()=>{if(!window.__t0&&document.querySelector('#view .dxd-h'))window.__t0=performance.now()}).observe(document,{childList:true,subtree:true})},[th,fmt||'',dir]);
  await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/'+no);
  await pg.waitForSelector('#ovpanel .du-x',{timeout:20000}).catch(()=>{});await pg.waitForTimeout(500);return {pg,errs}};
const PAGES=['445','10058','10309','184','279'];
const SIG={'445':'forms','10058':'forms','10309':'forms','184':'power','279':'rain'};
/* ①〜③ 中身 */
for(const no of PAGES)for(const fmt of ['single','double']){
  const {pg,errs}=await open(no,390,'light',fmt);
  const pre=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .dvx-x');if(!X)return null;const d=document.getElementById('dvx-f-num');const o={nodes:X.querySelectorAll('*').length,numEmpty:!!d&&!d.querySelector('.dvx-foldb').childElementCount};if(d)d.open=true;return o});
  await pg.waitForTimeout(120);
  const r=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .dvx-x');if(!X)return null;
    const M=dxuCur(),A=dsArch(M),q=M.form||M.p,y=s=>{const e=X.querySelector(s);return e?e.getBoundingClientRect():null};
    const know=document.getElementById('dvx-know'),use=X.querySelector('.dvx-use'),ex=X.querySelector('.dvx-ex');
    const out={arch:X.dataset.arch,k:A.k,kind:dvxSigKind(M,A),head:X.querySelector('.dvx-head').textContent,headWant:dvxHead(M,A).replace(/<[^>]+>/g,''),voice:(X.querySelector('.dvx-voice')||{}).textContent||'',voiceWant:(dvxVoice(q)||[]).join(''),pt:X.querySelector('.dvx-pt').hidden,
      order:[know,use,ex].every(Boolean)&&know.compareDocumentPosition(use)&4&&use.compareDocumentPosition(ex)&4,
      knowTxt:[...know.querySelectorAll('*')].filter(e=>!e.closest('.dvx-prov,.dvx-ru,.dvx-sr')&&[...e.childNodes].some(t=>t.nodeType===3)).map(e=>[...e.childNodes].filter(t=>t.nodeType===3).map(t=>t.textContent).join('')).join(' '),role:y('.dvx-role'),qc:y('.dvx-b-calc'),qb:y('#dvx-bdd>summary'),bdOpen:document.getElementById('dvx-bdd').open,ru:(X.querySelector('.dvx-ru th')||{}).textContent||'',
      wk:[...X.querySelectorAll('.dvx-tc li:not(.dvx-tcx) span')].map(e=>e.textContent),wkWant:monDef(q).filter(x=>x.m>=2).sort((a,b)=>b.m-a.m).map(x=>x.t),
      S:X.querySelectorAll('.dvx-sw-g').length,W:X.querySelectorAll('.dvx-sw-b').length,
      badges:X.querySelectorAll('.ds-ev').length,prov:[...X.querySelectorAll('.dvx-prov')].map(e=>({d:e.tagName==='DETAILS',li:e.querySelectorAll('li').length,t:e.textContent})),
      tabs:[...X.querySelectorAll('.dvx-ex .dvx-rows > li > button[data-dpgo]')].map(e=>+e.dataset.dpgo),
      folds:[...X.querySelectorAll('.dvx-fold:not(#dvx-f-num)')].map(e=>({id:e.id,open:e.open})),
      past:(document.getElementById('dvx-f-past')||{}).textContent||'',
      sumTxt:(X.querySelector('#dvx-bdd>summary')||{}).textContent||'',roleWant:dvxCardName(M.p,M.sv),srcK:(X.querySelector('#dvx-bdd .dvx-src')||{}).textContent||'',srcWant:M.src.k==='data'?'集計から組んだ型':'当サイトの提案',
      dup:X.querySelectorAll('.dvx-b-calc').length,cta:X.querySelectorAll('.dvx-cta').length,
      altIn:(()=>{const a=X.querySelector('.dvx-b-alt');return a?(a.closest('.dvx-lab')?'lab':a.closest('.dvx-use')?'use':'?'):null})(),alts:X.querySelectorAll('.dvx-b-alt').length,
      addHidden:(()=>{const a=document.getElementById('addbtn');return !a||getComputedStyle(a).display==='none'})(),party:X.querySelectorAll('[data-duparty]').length,
      hdOut:document.querySelector('#view .dxd-h').classList.contains('dxd-out'),legacy:!!X.querySelector('.du-rest0')};
    if(out.kind==='forms'){const col=(c,i)=>[...X.querySelectorAll(`.dvx-rs-${c} td`)][i];
      out.forms=[...X.querySelectorAll('.dvx-fc')].map((a,i)=>({no:+a.getAttribute('href').split('/').pop(),cur:a.getAttribute('aria-current'),v:['a','c','s'].map(c=>+col(c,i).querySelector('.dvx-cv b').textContent),d:['a','c','s'].map(c=>(col(c,i).querySelector('.dvx-cv small')||{}).textContent||'')}));
      const b0=M.forms[0].q,sg=v=>v>0?'+'+v:v<0?'−'+(-v):'±0';
      out.formsWant=M.forms.map(({q})=>({no:q.no,cur:q.no===M.p.no?'page':'false',v:[q.s[1],q.s[3],q.s[5]],d:q.no===b0.no?['','','']:[1,3,5].map(i=>sg(q.s[i]-b0.s[i]))}));out.pills=!!X.querySelector('.dvx-forms.fam-pills');
      out.rowsH=[...X.querySelectorAll('.dvx-ct tbody th')].map(e=>e.textContent);out.diff=[...X.querySelectorAll('.dvx-diff li')].map(e=>e.textContent);out.textures=[...X.querySelectorAll('.dvx-fm')].map(e=>e.querySelector('span b').textContent+(e.querySelector('.dvx-m')?'|bar':''));}
    if(out.kind==='power'){const k=DS_STK[A.su.k],base=M.st[k],hp=A.ab==='huge-power'||A.ab==='pure-power',two=hp&&k===1?base*2:base,sig=X.querySelector('.dvx-sig');
      out.pow={got:[...X.querySelectorAll('.dvx-seq .dvx-qa b')].map(e=>+e.textContent),want:[q.s[k],base,...(hp&&k===1?[two]:[]),Math.floor(two*dsMul(A.su.st))],
        kinds:[...X.querySelectorAll('.dvx-seq tbody tr')].map(e=>e.className.replace(/ ?is-last/,'')),
        ref:!!X.querySelector('.dvx-ref')||M.mu.some(x=>sig.textContent.includes(x.op.n)),
        hp:[...X.querySelectorAll('.dvx-seq .dvx-qh b')].map(e=>+e.textContent),hpWant:[q.s[0],M.st[0],...(hp&&k===1?[M.st[0]]:[]),A.su.id===187?M.st[0]-Math.floor(M.st[0]/2):M.st[0]],
        cost:(X.querySelector('.dvx-qh.is-cost small')||{}).textContent||'',costWant:A.su.id===187?'−'+Math.floor(M.st[0]/2):'',note:/ダメージ/.test(X.querySelector('#dvx-f-num figcaption').textContent),
        lab:[...X.querySelectorAll('.dvx-lab .dvx-rdv')].map(e=>e.textContent.replace(/\s/g,'')),labWant:[String(two),`${M.st[0]}/${M.st[0]}`]}}
    if(out.kind==='rain'){const gain=WX_GAIN[A.w]||[],lab=X.querySelector('.dvx-lab');
      out.rain={w:A.w,mates:[...X.querySelectorAll('.dvx-mates a')].map(a=>{const x=byNo[+a.getAttribute('href').split('/').pop()];const abs=x.base?[x.ab]:(ABD[x.no]||[]).map(z=>z[0]);
        return {n:x.n,mega:!!x.base,chips:[...a.querySelectorAll('.dvx-gain')].map(e=>e.textContent),hasGain:abs.some(z=>gain.includes(z)),water:x.t.includes('みず')}}),
        want:(M.row.tm||[]).map(([id])=>dvxMateForm(M.f,id)).filter(Boolean).slice(0,3).map(x=>x.n),
        groups:[...lab.querySelectorAll('.dvx-wxt tbody th small')].map(e=>e.textContent),fx:lab.querySelector('.dvx-wxt').textContent,wb:mvInfo(311).pow,acc:[mvInfo(87).acc,mvInfo(542).acc],
        on:lab.classList.contains('is-on'),pressed:lab.querySelector('[data-lab-rain]').getAttribute('aria-pressed'),
        sides:lab.querySelector('.dvx-fld2').textContent,cond:[...X.querySelectorAll('#dvx-f-num .dvx-cond dt')].map(e=>e.textContent),sig:X.querySelector('#dvx-lab').textContent}}
    if(out.kind==='forms'){const lab=X.querySelector('.dvx-lab');
      out.lab={btn:[...lab.querySelectorAll('[data-lab-form]')].map(e=>[+e.dataset.labForm,e.getAttribute('aria-pressed')]),v:[...lab.querySelectorAll('.dvx-fmv')].map(e=>e.firstChild.textContent),vWant:[q.s[1],q.s[3],q.s[5]].map(String)}}
    return out});
  const k=`${no} ${fmt}`;
  ok(r,`${k}：概要が出る`);if(!r)continue;
  ok(r.k===r.arch&&r.kind===SIG[no],`${k}：役わり（${r.k}）・図の種類（${r.kind}）`);
  ok(r.order,`${k}：知る → 使う → 調べる の順`);
  ok(r.head===r.headWant,`${k}：役わりの一文（${r.head}）`);
  ok(r.voice&&r.voice===r.voiceWant,`${k}：ひとこと（${r.voice}）のすぐ下に事実の一文`);
  ok(r.pt,`${k}：相棒を選んでいなければ「あなたの相棒」は出ない`);
  ok(pre.numEmpty,`${k}：数字の内訳は開いたときに作る`);
  ok(r.role&&r.role.top>=0&&r.qc&&r.qc.bottom<=844&&r.qb&&r.qb.bottom<=844,`${k}：最初の画面に 役わり・おすすめの型・計算（計算の下端 ${r.qc&&Math.round(r.qc.bottom)}）`);
  ok(JSON.stringify(r.wk)===JSON.stringify(r.wkWant),`${k}：弱点のタイプ（${r.wk}）`);
  ok(!r.bdOpen&&r.sumTxt.includes(r.roleWant)&&r.srcK===r.srcWant,`${k}：おすすめの型はたたみ（見出しに型の名前・種類「${r.srcK}」）`);
  ok(r.dup===1&&r.cta===1,`${k}：塗りのボタンは「この型でダメージ計算」の1つ（${r.dup}・${r.cta}）`);
  ok(r.alts<=1&&(r.kind==='forms'||r.kind==='stat'?r.altIn!=='lab':r.alts===0),`${k}：2つ目の計算は1つまで。積み技・天気は図で試してから（はじめは出さない）（${r.altIn}）`);
  ok(r.party===1&&r.addHidden,`${k}：パーティに入れる所は1つ（ページの下の「パーティに追加」は出さない）`);
  ok(!r.hdOut,`${k}：はじめは上の帯に名前を重ねて出さない（名前は1回）`);
  ok(!r.legacy&&pre.nodes<1000,`${k}：前の概要を中に入れない・部品の数 ${pre.nodes}`);
  ok(r.S>=1&&r.S<=2&&r.W>=1&&r.W<=2,`${k}：強み・弱みは2つまで（${r.S}・${r.W}）`);
  ok(!/\d+位|使用率/.test(r.knowTxt)&&(r.kind!=='forms'||r.ru==='過去の使用率'),`${k}：知る層に順位を出さない（姿の表の「過去の使用率」だけ）`);
  ok(r.badges===0,`${k}：根拠の札をくり返さない（${r.badges}）`);
  ok(r.prov.length>=3&&r.prov.filter(p=>p.d).every(p=>p.li>=1),`${k}：まとまりごとの出どころ（${r.prov.length}）・前提は消さない`);
  ok(r.prov.some(p=>/M[-‑]C/.test(p.t)&&/2026年10月/.test(p.t)),`${k}：集計はいつのものか書く`);
  ok(JSON.stringify(r.tabs)==='[1,2,3,4,5]',`${k}：今あるタブへの行（${r.tabs}）`);
  ok(r.folds.length>=2&&r.folds.every(f=>!f.open)&&/M[-‑]C/.test(r.past),`${k}：くわしい分析はたたむ（${r.folds.map(f=>f.id)}）`);
  {const f=await pg.evaluate(async()=>{const out={};for(const id of ['dvx-f-mu','dvx-f-spd','dvx-f-past']){const d=document.getElementById(id);if(!d)continue;const b0=d.querySelector('.dvx-foldb').childElementCount;d.open=true;await new Promise(r=>setTimeout(r,60));out[id]=[b0,d.querySelector('.dvx-foldb').childElementCount,d.textContent.length];d.open=false}return out});
   ok(Object.values(f).length>=2&&Object.values(f).every(([a,b2])=>a===0&&b2>0),`${k}：たたみの中身は開いたときに作る ${JSON.stringify(f)}`);
   ok(!f['dvx-f-past']||await pg.evaluate(()=>/いまのルール/.test(document.getElementById('dvx-f-past').textContent)),`${k}：過去の使用データは「いまのルールとは別」と書く`)}
  if(r.forms){ok(r.pills&&JSON.stringify(r.forms)===JSON.stringify(r.formsWant),`${k}：姿の表＝データの種族値と元の姿との差 ${JSON.stringify(r.forms)}`);
    ok(/攻撃物理/.test(r.rowsH.join('|'))&&/特攻特殊/.test(r.rowsH.join('|'))&&r.rowsH.includes('素早さ'),`${k}：攻撃（物理）・特攻（特殊）・素早さを別の行 ${r.rowsH}`);
    ok(new Set(r.textures).size===3&&r.textures.every(t=>/^(攻撃|特攻|素早さ)\|bar$/.test(t)),`${k}：3つの棒は色でなく、それぞれの名前で見分ける ${r.textures}`);
    ok(JSON.stringify(r.lab.btn)===JSON.stringify(r.formsWant.map(f=>[f.no,f.cur==='page'?'true':'false']))&&JSON.stringify(r.lab.v)===JSON.stringify(r.lab.vWant),`${k}：姿の図＝いまの姿を選んだ状態・種族値 ${JSON.stringify(r.lab)}`);
    ok(r.diff.length===r.forms.length-1&&r.diff.every(t=>/得る/.test(t)&&/代わりに/.test(t)),`${k}：姿ごとに得るものと代わりに失うもの ${r.diff.join(' / ').slice(0,200)}`)}
  if(r.pow){ok(JSON.stringify(r.pow.got)===JSON.stringify(r.pow.want),`${k}：種族値→実数値→特性→ランク（${r.pow.got}/${r.pow.want}）`);
    ok(JSON.stringify(r.pow.kinds)==='["dvx-q-base","dvx-q-stat","dvx-q-ab","dvx-q-stage"]',`${k}：段階を分ける ${r.pow.kinds}`);
    ok(!r.pow.ref,`${k}：相手との比べは出さない`);ok(r.pow.note,`${k}：能力の値でダメージではないと書く`);
    ok(JSON.stringify(r.pow.hp)===JSON.stringify(r.pow.hpWant)&&r.pow.cost===r.pow.costWant,`${k}：はらだいこのHP（${r.pow.hp} ${r.pow.cost}）`);
    ok(JSON.stringify(r.pow.lab)===JSON.stringify(r.pow.labWant),`${k}：試す前の図＝攻撃${r.pow.lab[0]}・HP${r.pow.lab[1]}`)}
  if(r.rain){ok(r.rain.mates.length>0&&JSON.stringify(r.rain.mates.map(m=>m.n))===JSON.stringify(r.rain.want),`${k}：仲間は集計の順（メガはメガの姿）${r.rain.mates.map(m=>m.n)}`);
    ok(/こちら/.test(r.rain.sides)&&/あいて/.test(r.rain.sides)&&/味方にも相手にも/.test(r.rain.sig),`${k}：あめは両方の場に効く`);
    ok(!r.rain.on&&r.rain.pressed==='false'&&/天気なし/.test(r.rain.sides),`${k}：はじめは降っていない`);
    ok(JSON.stringify(r.rain.groups)==='["ダメージの補正","ダメージの補正","技が変わる","命中","素早さ"]',`${k}：ダメージの補正と技の威力を分ける ${r.rain.groups}`);
    ok(r.rain.fx.includes(`威力${r.rain.wb}・ノーマル`)&&r.rain.fx.includes(`威力${r.rain.wb*2}・みず`)&&r.rain.fx.includes(`${r.rain.acc[0]}%・${r.rain.acc[1]}%`)&&/必ず当たる/.test(r.rain.fx),`${k}：ウェザーボールの威力・命中の例外（データの値）`);
    ok(JSON.stringify(r.rain.cond.slice(0,2))==='["はじまり","終わり"]'&&!/\dターン/.test(r.rain.sig),`${k}：はじまりと終わりの条件（ターン数は書かない）${r.rain.cond}`);
    ok(/理由とは限りません/.test(r.rain.sig),`${k}：仲間は「一緒に使われた」だけと書く`);
    ok(r.rain.mates.every(m=>m.chips.some(c=>/すいすい|すなかき|ようりょくそ|ゆきかき|サンパワー|すなのちから|あめうけざら|かんそうはだ|うるおいボディ/.test(c))===m.hasGain&&m.chips.includes('みず技1.5倍')===m.water),`${k}：仲間の得は特性・タイプと合う ${JSON.stringify(r.rain.mates)}`)}
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* メガラグラージ：すいすいはメガの特性（前の案では元の姿にまとめて「変わらない」に見えた） */
{
  const {pg}=await open('279',390,'light','single');
  const m=await pg.evaluate(()=>{const x=dvxMateForm('single','swampertmega');return x?{n:x.n,ab:x.ab}:null});
  ok(m&&/メガラグラージ/.test(m.n)&&m.ab==='swift-swim',`メガの仲間はメガの姿に（${JSON.stringify(m)}）`);await pg.close();
}
/* 触って理解する：押すと正しい値に変わり、その状態のまま計算へ */
{
  const {pg,errs}=await open('184',390,'light');
  const st=()=>pg.evaluate(()=>{const L=document.querySelector('#ovpanel .dvx-lab');return {v:[...L.querySelectorAll('.dvx-rdv')].map(e=>e.textContent.replace(/\s/g,'')),cta:L.querySelectorAll('.dvx-b-alt').length,msg:L.querySelector('.dvx-msg').textContent,
    sw:(L.querySelector('[data-lab-ab]')||{}).getAttribute&&L.querySelector('[data-lab-ab]').getAttribute('aria-checked'),dr:L.querySelector('[data-lab-drum]').getAttribute('aria-pressed'),f:document.activeElement&&document.activeElement.matches('[data-lab-drum],[data-lab-ab]')}});
  const W=await pg.evaluate(()=>{const M=dxuCur();return {a:M.st[1],h:M.st[0]}});
  await pg.click('#ovpanel [data-lab-drum]');await pg.waitForTimeout(250);let x=await st();
  ok(x.v[0]===String(W.a*2*4)&&x.v[1]===`${W.h-Math.floor(W.h/2)}/${W.h}`&&x.dr==='true'&&x.cta===1&&/8倍/.test(x.msg)&&x.f,`マリルリ：はらだいこ＝攻撃${x.v[0]}・HP${x.v[1]}・焦点はそのまま ${JSON.stringify(x)}`);
  await pg.click('#ovpanel [data-lab-ab]');await pg.waitForTimeout(250);x=await st();
  ok(x.v[0]===String(W.a*4)&&x.sw==='false',`マリルリ：ちからもちを外す＋はらだいこ＝${x.v[0]}`);
  await pg.click('#ovpanel [data-lab-drum]');await pg.waitForTimeout(250);x=await st();
  ok(x.v[0]===String(W.a)&&x.v[1]===`${W.h}/${W.h}`&&x.cta===1&&/半分/.test(x.msg),`マリルリ：ちからもちなし＝${x.v[0]}`);
  await pg.click('#ovpanel [data-lab-ab]');await pg.waitForTimeout(250);x=await st();
  ok(x.v[0]===String(W.a*2)&&x.cta===0,`マリルリ：もとに戻すと計算のボタンは出さない（型のボタンと同じになるため）`);
  /* 計算へ：はらだいこのあと＝ランク+6、ちからもちを外す＝特性だけ */
  await pg.click('#ovpanel [data-lab-drum]');await pg.waitForTimeout(250);await pg.click('#ovpanel .dvx-lab .dvx-b-alt');await pg.waitForTimeout(400);
  let a=await pg.evaluate(()=>({h:location.hash,ab:CS.a.ab,stg:CS.a.stg.atk,lb:CS.a.guide.label}));
  ok(a.h==='#/calc'&&a.ab==='huge-power'&&a.stg===6&&/はらだいこのあと/.test(a.lb),`マリルリ：試した状態で計算（攻撃+6）${JSON.stringify(a)}`);
  await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-lab',{timeout:20000});await pg.waitForTimeout(300);
  x=await st();ok(x.dr==='true',`マリルリ：計算から戻ると試した状態のまま`);
  await pg.click('#ovpanel [data-lab-drum]');await pg.waitForTimeout(200);await pg.click('#ovpanel [data-lab-ab]');await pg.waitForTimeout(200);await pg.click('#ovpanel .dvx-lab .dvx-b-alt');await pg.waitForTimeout(400);
  a=await pg.evaluate(()=>({ab:CS.a.ab,stg:CS.a.stg.atk,it:CS.a.item}));
  ok(a.ab==='thick-fat'&&!a.stg,`マリルリ：ちからもちを外して計算＝特性あついしぼう（ランクはそのまま）${JSON.stringify(a)}`);
  ok(!errs.length,`マリルリの図：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
{
  const {pg,errs}=await open('279',390,'dark');
  await pg.click('#ovpanel [data-lab-rain]');await pg.waitForTimeout(300);
  let x=await pg.evaluate(()=>{const L=document.querySelector('#ovpanel .dvx-lab');return {on:L.classList.contains('is-on'),p:L.querySelector('[data-lab-rain]').getAttribute('aria-pressed'),t:L.querySelector('[data-lab-rain]').textContent,
    hl:getComputedStyle(L.querySelector('td.dvx-c1')).fontWeight,side:L.querySelector('.dvx-fld2').textContent,cta:(L.querySelector('.dvx-b-alt')||{}).dataset}});
  ok(x.on&&x.p==='true'&&/やませる/.test(x.t)&&+x.hl>=700&&/場全体/.test(x.side)&&x.cta&&x.cta.dvxcalc==='wx:rain',`ペリッパー：降らせると「あめの中」の列・計算のボタン ${JSON.stringify(x)}`);
  await pg.click('#ovpanel .dvx-lab .dvx-b-alt');await pg.waitForTimeout(400);
  const a=await pg.evaluate(()=>({h:location.hash,wx:CS.weather,stg:JSON.stringify(CS.a.stg)}));
  ok(a.h==='#/calc'&&a.wx==='rain'&&!/[1-6]/.test(a.stg),`ペリッパー：あめの中で計算 ${JSON.stringify(a)}`);
  ok(!errs.length,`ペリッパーの図：エラーなし`);await pg.close();
}
for(const no of ['445','10058']){
  const {pg,errs}=await open(no,390,'light');
  const F=await pg.evaluate(()=>dxuCur().forms.map(({q})=>({no:q.no,v:[q.s[1],q.s[3],q.s[5]],base:q.base||q.no,stone:q.stone||null})));
  for(const f of F){
    await pg.click(`#ovpanel [data-lab-form="${f.no}"]`);await pg.waitForTimeout(250);
    const x=await pg.evaluate(()=>{const L=document.querySelector('#ovpanel .dvx-lab');return {pr:[...L.querySelectorAll('[data-lab-form]')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>+b.dataset.labForm),
      v:[...L.querySelectorAll('.dvx-fmv')].map(e=>+e.firstChild.textContent),cta:(L.querySelector('.dvx-b-alt')||{dataset:{}}).dataset.dvxcalc||null,go:(L.querySelector('.dvx-fgo a')||{}).getAttribute&&L.querySelector('.dvx-fgo a').getAttribute('href'),hash:location.hash}});
    const cur=f.no===+no;
    ok(x.pr.join()===String(f.no)&&x.v.join()===f.v.join()&&x.hash==='#/p/'+no&&(cur?!x.cta&&!x.go:x.cta==='form:'+f.no&&x.go==='#/p/'+f.no),`${no}：姿の図で${f.no}を選ぶ（ページは変えない）${JSON.stringify(x)}`);
    if(!cur&&x.cta){const w=await pg.evaluate(n=>{const M=dxuCur(),x=byNo[n],sv=dvxFormSet(M.f,x);return sv&&sv.it?sv.it.k:''},f.no);await pg.click('#ovpanel .dvx-lab .dvx-b-alt');await pg.waitForTimeout(400);
      const a=await pg.evaluate(()=>({h:location.hash,no:CS.a.no,item:CS.a.item,form:CS.a.form}));
      ok(a.h==='#/calc'&&a.no===f.base&&a.item===w&&(f.stone?a.form===f.no:!a.form),`${no}→${f.no}：その姿の型で計算（${JSON.stringify(a)}）`);
      await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-lab',{timeout:20000});await pg.waitForTimeout(300)}
  }
  ok(!errs.length,`${no} 姿の図：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* ④ 計算への受けわたし */
{
  const {pg,errs}=await open('445',390,'dark');
  const go=async no=>{await pg.goto('file://'+dist+'/index.html#/p/'+no);await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300)};
  const back=async()=>{await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300)};
  const got=()=>pg.evaluate(()=>({h:location.hash,no:CS.a.no,item:CS.a.item,ab:CS.a.ab,sp:CS.a.sp.join('.'),up:CS.a.up,dn:CS.a.dn,mv:CS.a.moves.map(m=>m.n).join(','),src:CS.a.src,stg:JSON.stringify(CS.a.stg||{}),wx:CS.weather||'',d:CS.d&&CS.d.no}));
  const same=(a,w)=>a.h==='#/calc'&&a.item===w.item&&a.ab===w.ab&&a.sp===w.sp&&a.up===w.up&&a.dn===w.dn&&a.mv===w.mv;
  for(const no of PAGES){
    await go(no);
    const want=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv),A=dsArch(M);return {item:c.item||'',ab:c.ab||'',sp:M.sv.sp.join('.'),up:M.sv.up,dn:M.sv.dn,mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(','),
      alt:(dvxAlt(M,A)||{}).k||null,su:A.k==='setup'?{k:A.su.k,st:A.su.st}:null,w:A.w||null,
      op:M.lose.slice().sort((a,b)=>a.op.rank-b.op.rank).slice(0,1).map(x=>({key:x.op.key,no:x.op.no}))[0]||null}});
    for(const sel of ['.dvx-b-calc']){
      await pg.evaluate(s=>document.querySelector('#ovpanel '+s).click(),sel);await pg.waitForTimeout(400);
      const a=await got();
      ok(same(a,want)&&a.src==='guide'&&!/[1-6]/.test(a.stg),`${no}：型のボタン＝型そのまま（ランクは上げない）${JSON.stringify(a)}`);
      await back()}
    ok(await pg.evaluate(()=>document.querySelector('#seg [aria-selected=true]').textContent.trim()==='概要'),`${no}：計算から戻ると概要`);
    if(want.alt){await pg.evaluate(()=>document.querySelector('#ovpanel .dvx-b-alt').click());await pg.waitForTimeout(400);
      const a=await got(),g=JSON.parse(a.stg);
      if(want.alt==='setup')ok(same(a,want)&&g[want.su.k]===want.su.st,`${no}：積んだあと（${want.su.k}+${want.su.st}）＝ランクだけ足す ${JSON.stringify(a)}`);
      else if(want.alt.startsWith('item:'))ok(a.h==='#/calc'&&a.item===want.alt.slice(5)&&a.mv===want.mv&&a.sp===want.sp&&a.ab===want.ab&&a.up===want.up,`${no}：持ち物だけ入れかえ（${want.alt}）${JSON.stringify(a)}`);
      else if(want.alt.startsWith('wx:'))ok(same(a,want)&&a.wx===want.w&&!/[1-6]/.test(a.stg),`${no}：天気（${want.w}）だけ足す ${JSON.stringify(a)}`);
      await back()}
    ok(no!=='279'&&no!=='184'||!want.alt,`${no}：積み技・天気の計算は図で試してから（使ってみるの層には出さない）`);
    if(want.op){await pg.evaluate(k=>document.querySelector(`#dvx-th [data-ducalc="op:${k}"]`).click(),want.op.key);await pg.waitForTimeout(400);
      const a=await got();ok(same(a,want)&&a.d===want.op.no,`${no}：苦手な相手（${want.op.key}）を受ける側にして計算 ${JSON.stringify(a)}`);await back()}
  }
  ok(!errs.length,`受けわたし：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* PC：右の列の「この型で使う」は本文と同じ受けわたし */
for(const no of ['445','184','279']){
  const {pg,errs}=await open(no,1280,'dark');
  const want=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv);return {item:c.item||'',mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(','),sp:M.sv.sp.join('.')}});
  const s=await pg.evaluate(()=>{const t=document.getElementById('dvx-side');return t?{n:t.querySelectorAll('[data-dvxp]').length,alt:!!t.querySelector('[data-dvxp=alt]'),dead:[...t.querySelectorAll('.dvx-sdl a')].filter(a=>!document.querySelector(a.getAttribute('href'))).length,
    tools:document.getElementById('pcs-tools').getBoundingClientRect().height,top:t.getBoundingClientRect().top}:null});
  ok(s&&s.n>=2&&!s.dead&&s.tools===0&&s.top<900,`${no} 1280：右の列に「この型で使う」（${JSON.stringify(s)}）`);
  ok(await pg.evaluate(()=>getComputedStyle(document.querySelector('#ovpanel .dvx-bd .dvx-acts')).display==='none'),`${no} 1280：本文の同じボタンは出さない（右の列だけ）`);
  await pg.evaluate(()=>document.querySelector('#dvx-side [data-dvxp=calc]').click());await pg.waitForTimeout(400);
  const a=await pg.evaluate(()=>({h:location.hash,item:CS.a.item,mv:CS.a.moves.map(m=>m.n).join(','),sp:CS.a.sp.join('.')}));
  ok(a.h==='#/calc'&&a.item===want.item&&a.mv===want.mv&&a.sp===want.sp,`${no} 1280：右の列の計算＝本文と同じ ${JSON.stringify(a)}`);
  await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>!!document.getElementById('dvx-side')),`${no} 1280：戻っても右の列がある`);
  ok(!errs.length,`${no} 1280：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}

/* あなたの型：この型をパーティに入れる → あなたの型／おすすめの型。おすすめにはあなたの型を使わない・違いの表・どちらも計算へ */
{
  const {pg,errs}=await open('184',390,'light');
  const before=await pg.evaluate(()=>document.querySelectorAll('#ovpanel [data-dvxcalc^="mine:"],#ovpanel .dvx-bps').length);
  ok(before===0,`あなたの型：はじめは出ない（${before}）`);
  const rec=await pg.evaluate(()=>{const M=dxuCur(),c=savedToCalc(M.base,M.sv);return {item:c.item,mv:c.moves.filter(m=>!m.prot&&m.pow>0).map(m=>m.n).join(',')}});
  await pg.evaluate(()=>document.querySelector('#ovpanel .dvx-x [data-duparty]').click());await pg.waitForTimeout(500);
  /* 自分の型を変える（持ち物と技1つ） */
  await pg.evaluate(()=>{const T=JSON.parse(localStorage.getItem('pcteams'));const e=T.list[T.cur].team.find(x=>x.no===184);e.set.it={n:'いのちのたま',k:'lifeorb'};e.set.mv[2]={n:'たきのぼり',id:127};localStorage.setItem('pcteams',JSON.stringify(T))});
  await pg.goto('file://'+dist+'/index.html#/');await pg.waitForTimeout(300);await pg.reload();await pg.goto('file://'+dist+'/index.html#/p/184');await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(400);
  const v=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .dvx-x'),M=dxuCur();return {n:X.querySelectorAll('[data-dvxcalc^="mine:"]').length,seg:[...X.querySelectorAll('[data-bpsel]')].map(b=>b.getAttribute('aria-pressed')),
    vis:[...X.querySelectorAll('.dvx-bp')].map(p=>p.hidden),srcK:M.src.k,srcKind:M.src.e?M.src.e.kind:null,cmp:X.querySelector('.dvx-cmp').textContent,rows:[...X.querySelectorAll('.dvx-cmpt tbody th')].map(e=>e.firstChild.textContent)}});
  ok(v.n===1&&v.seg.join()==='true,false'&&v.vis.join()==='false,true',`あなたの型：はじめは「あなたの型」を開く ${JSON.stringify(v)}`);
  ok(v.srcKind!=='mine',`あなたの型：おすすめの型にあなたの型を使わない（${v.srcK}/${v.srcKind}）`);
  ok(/2か所/.test(v.cmp)&&v.rows.join()==='持ち物,技'&&/いのちのたま/.test(v.cmp)&&/たきのぼり/.test(v.cmp),`あなたの型：違いの表（あなた→おすすめ）${v.cmp}`);
  await pg.click('#ovpanel [data-dvxcalc="mine:0"]');await pg.waitForTimeout(400);
  let a=await pg.evaluate(()=>({h:location.hash,item:CS.a.item,mv:CS.a.moves.map(m=>m.n).join(','),lb:CS.a.guide&&CS.a.guide.label,stg:JSON.stringify(CS.a.stg||{})}));
  ok(a.h==='#/calc'&&a.item==='lifeorb'&&/たきのぼり/.test(a.mv)&&/あなたの育成/.test(a.lb)&&!/[1-6]/.test(a.stg),`あなたの型：パーティの育成そのまま ${JSON.stringify(a)}`);
  await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300);
  await pg.click('#ovpanel [data-bpsel="rec"]');await pg.waitForTimeout(200);
  const w=await pg.evaluate(()=>({seg:[...document.querySelectorAll('#ovpanel [data-bpsel]')].map(b=>b.getAttribute('aria-pressed')).join(),ls:localStorage.getItem('pcdvxbp'),cmp:!!document.querySelector('#ovpanel .dvx-cmpt')}));
  ok(w.seg==='false,true'&&w.ls==='rec'&&w.cmp,`あなたの型：おすすめに切りかえても違いの表は見える・選んだ方を覚える ${JSON.stringify(w)}`);
  await pg.click('#ovpanel .dvx-b-calc');await pg.waitForTimeout(400);
  a=await pg.evaluate(()=>({item:CS.a.item,mv:CS.a.moves.map(m=>m.n).join(',')}));
  ok(a.item===rec.item&&a.mv===rec.mv,`あなたの型：おすすめの型の計算はおすすめのまま ${JSON.stringify(a)}`);
  await pg.goBack();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(300);
  ok(await pg.evaluate(()=>document.querySelector('#ovpanel [data-bpsel="rec"]').getAttribute('aria-pressed')==='true'),'あなたの型：戻っても選んだ方のまま');
  ok(!errs.length,`あなたの型：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* 相棒：プロフィールで選んだ相棒だけ。お気に入り☆では出さない。メガの姿でも元の姿の相棒なら出す */
{
  const {pg,errs}=await open('184',390,'light');
  const pt=async(partner,no)=>{await pg.evaluate(([p,n])=>{AUTH.profile={handle:'tester'};window.authFetch=async()=>({user:{partner:p}});DVX_PARTNER={h:null,no:null,st:0};location.hash='#/'},[partner,no]);await pg.waitForTimeout(300);await pg.evaluate(n=>{location.hash='#/p/'+n},no);await pg.waitForSelector('#ovpanel .dvx-pt',{state:'attached'});
    await pg.waitForTimeout(700);return pg.evaluate(()=>document.querySelector('#ovpanel .dvx-pt').hidden)};
  await pg.evaluate(()=>favSet(184,true));await pg.waitForTimeout(100);
  ok(await pg.evaluate(()=>document.querySelector('#ovpanel .dvx-pt').hidden),'相棒：お気に入りに入れても「あなたの相棒」は出ない');
  ok(!(await pt(184,'184')),'相棒：プロフィールの相棒なら出す');
  ok(await pt(445,'184'),'相棒：ほかのポケモンが相棒なら出さない');
  ok(!(await pt(445,'10058')),'相棒：メガの姿でも、元の姿が相棒なら出す');
  await pg.evaluate(()=>{AUTH.profile=null});
  ok(!errs.length,`相棒：エラーなし ${errs.join('|').slice(0,200)}`);await pg.close();
}
/* 文字200%（設定の文字サイズと同じしくみ --fsk）：はみ出さない・切れない */
for(const no of PAGES)for(const W of [320,390]){
  const {pg,errs}=await open(no,W,'light');
  await pg.evaluate(()=>document.documentElement.style.setProperty('--fsk','2'));await pg.waitForTimeout(300);
  const m=await pg.evaluate(()=>{const X=document.querySelector('#ovpanel .dvx-x'),vr=document.getElementById('view').getBoundingClientRect(),out=[],clip=[];
    for(const el of X.querySelectorAll('*')){if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('svg,.dvx-cmpw,.dvx-sr'))continue;const R=el.getBoundingClientRect();if(!R.width)continue;
      if(R.right>vr.right+1||R.left<vr.left-1)out.push((el.className||el.tagName)+':'+el.textContent.trim().slice(0,8));
      if([...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim())&&el.scrollWidth>el.clientWidth+1&&getComputedStyle(el).overflowX==='hidden')clip.push(el.textContent.trim().slice(0,8))}
    const fs=parseFloat(getComputedStyle(X.querySelector('.dvx-voice')).fontSize);
    return {sw:document.documentElement.scrollWidth,iw:innerWidth,out,clip,fs}});
  const k=`${no} ${W} 文字200%`;
  ok(m.fs>=W*0.064*2-1,`${k}：ひとことの文字も大きくなる（${m.fs}px）`);ok(m.sw<=m.iw&&!m.out.length,`${k}：横にはみ出さない ${m.out.slice(0,4).join(',')}`);ok(!m.clip.length,`${k}：文字が切れない ${m.clip.slice(0,4)}`);
  ok(!errs.length,`${k}：エラーなし`);await pg.close();
}
/* キーボード：Tab で「この型でダメージ計算」に届く・Enter で計算へ。おすすめの型のたたみも Enter で開く */
{
  const {pg,errs}=await open('445',1000,'light');
  let hit=0,sum=0;for(let i=0;i<80&&!hit;i++){await pg.keyboard.press('Tab');const w=await pg.evaluate(()=>{const a=document.activeElement;return a?(a.matches('.dvx-b-calc')?2:a.matches('#dvx-bdd>summary')?1:0):0});if(w===1&&!sum){sum=1;await pg.keyboard.press('Enter');ok(await pg.evaluate(()=>document.getElementById('dvx-bdd').open),'キーボード：Enter でおすすめの型が開く')}if(w===2)hit=i+1}
  ok(sum&&hit,`キーボード：Tab で計算のボタンへ（${hit}回）`);
  const fv=await pg.evaluate(()=>getComputedStyle(document.activeElement).outlineStyle);ok(fv!=='none',`キーボード：焦点が見える（${fv}）`);
  await pg.keyboard.press('Enter');await pg.waitForTimeout(400);ok(await pg.evaluate(()=>location.hash==='#/calc'),'キーボード：Enter で計算の画面へ');
  ok(!errs.length,'キーボード：エラーなし');await pg.close();
}
/* 動きを減らす設定：概要の中で動くものがない */
{
  const pg=await b.newPage({viewport:{width:390,height:844},locale:'ja-JP',reducedMotion:'reduce'});
  await pg.addInitScript(()=>{localStorage.setItem('pctoolsguide','1');localStorage.setItem('pchowto','{"all":1}');localStorage.setItem('pcdxdir','v')});
  await pg.route(/^https?:/,r=>r.abort());await pg.goto('file://'+dist+'/index.html#/p/184');await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});
  const n=await pg.evaluate(()=>document.querySelector('#ovpanel .dvx-x').getAnimations({subtree:true}).filter(a=>a.playState==='running').length);
  ok(n===0,`動きを減らす設定：動くものなし（${n}）`);
  await pg.goto('file://'+dist+'/index.html#/p/279');await pg.waitForSelector('#ovpanel .dvx-lab',{timeout:20000});await pg.click('#ovpanel [data-lab-rain]');await pg.waitForTimeout(300);
  const n2=await pg.evaluate(()=>document.querySelector('#ovpanel .dvx-x').getAnimations({subtree:true}).filter(a=>a.playState==='running').length);
  ok(n2===0,`動きを減らす設定：あめを降らせても動かない（${n2}）`);await pg.close();
}
const MEASURE=()=>{
    const X=document.querySelector('#ovpanel .dvx-x'),H=document.querySelector('#view .dxd-h'),vr=document.getElementById('view').getBoundingClientRect();
    const lum=c=>{const f=/^color\(srgb/.test(c),a=c.replace(/^color\(srgb/,'').match(/[\d.]+/g);if(!a)return null;const [r,g,b]=a.slice(0,3).map(v=>{v=f?+v:v/255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return {L:.2126*r+.7152*g+.0722*b,a:a[3]===undefined?1:+a[3]}};
    const bgOf=el=>{for(let e=el;e;e=e.parentElement){const cs=getComputedStyle(e);if(cs.backgroundImage!=='none'&&e!==document.body)return null;const l=lum(cs.backgroundColor);if(l&&l.a>.85)return l.L}return lum(getComputedStyle(document.body).backgroundColor).L};
    const low=[],small=[],out=[],tiny=[],inl=[];
    const side=document.getElementById('dvx-side');
    for(const el of [...H.querySelectorAll('*'),...X.querySelectorAll('*'),...(side?side.querySelectorAll('*'):[])]){
      if(el.closest('details:not([open])')&&!el.closest('summary'))continue;if(el.closest('svg'))continue;
      const R=el.getBoundingClientRect();if(!R.width||!R.height)continue;
      if(!el.closest('#dvx-side')&&(R.right>vr.right+1||R.left<vr.left-1))out.push(el.className||el.tagName);
      if(![...el.childNodes].some(t=>t.nodeType===3&&t.textContent.trim()))continue;
      const cs=getComputedStyle(el);if(cs.visibility==='hidden'||+cs.opacity<.5)continue;
      const fs=parseFloat(cs.fontSize);if(fs<12)tiny.push(el.textContent.trim().slice(0,10)+':'+fs);
      const bg=bgOf(el);if(bg==null)continue;/* 色の帯（グラデーション）の上の文字は目で確かめる */
      const f=lum(cs.color).L,cr=(Math.max(f,bg)+.05)/(Math.min(f,bg)+.05);
      if(cr<4.5)low.push(el.textContent.trim().slice(0,14)+':'+cr.toFixed(2))}
    for(const el of [...X.querySelectorAll('a,button,summary'),...H.querySelectorAll('a,button'),...(side?side.querySelectorAll('a,button'):[])]){if(el.closest('details:not([open])')&&!el.matches('summary'))continue;
      const R=el.getBoundingClientRect();if(!R.width)continue;
      const inline=!!el.closest('.du-fn,.du-src,.du-srcl2,.du-warn,p');
      if(inline){if(R.height<23.5)inl.push(el.textContent.trim().slice(0,12)+':'+Math.round(R.height));continue}
      if(R.height<43.5||R.width<43.5)small.push((el.textContent||el.getAttribute('aria-label')||'').trim().slice(0,12)+':'+Math.round(R.width)+'x'+Math.round(R.height))}
    const shift=window.__ls.filter(([t])=>t>window.__t0+50).reduce((a,[,v])=>a+v,0);
    return {sw:document.documentElement.scrollWidth,iw:innerWidth,low,small,out,tiny,inl,shift}};
/* ⑤ 見た目の決まり・ずれ */
for(const no of PAGES)for(const W of [320,390,430,1280])for(const th of ['dark','light']){
  const {pg,errs}=await open(no,W,th);
  const m=await pg.evaluate(MEASURE);
  /* 図で試したあと（はらだいこ・あめ・2つ目の姿）も同じ決まり */
  await pg.evaluate(()=>{const L=document.querySelector('#ovpanel .dvx-lab');const b=L&&(L.querySelector('[data-lab-drum],[data-lab-rain]')||L.querySelectorAll('[data-lab-form]')[1]);if(b)b.click()});await pg.waitForTimeout(700);
  const m2=await pg.evaluate(MEASURE);for(const x of ['low','small','out','tiny','inl'])m[x].push(...m2[x].map(t=>'試したあと '+t));
  const k=`${no} ${W} ${th}`;
  ok(m.sw<=m.iw,`${k}：はみ出しなし（${m.sw}）`);ok(!m.out.length,`${k}：中身が画面の外に出ない ${m.out.slice(0,4).join(',')}`);
  ok(!m.low.length,`${k}：明るさの比4.5以上 ${m.low.slice(0,4).join(' ')}`);
  ok(!m.small.length,`${k}：押す所44px以上 ${m.small.slice(0,4).join(' ')}`);
  ok(!m.inl.length,`${k}：文の中のリンクも24px以上 ${m.inl.join(' ')}`);
  ok(!m.tiny.length,`${k}：文字12px以上 ${m.tiny.slice(0,4).join(' ')}`);
  ok(m.shift<0.1,`${k}：中身が入ったあとに画面がずれない（${m.shift.toFixed(3)}）`);
  ok(!errs.length,`${k}：エラーなし ${errs.join('|').slice(0,200)}`);
  await pg.close();
}
/* ⑥ ほかの案に影響しない */
for(const d of ['u','s']){
  const {pg}=await open('445',1280,'dark','',d);
  const u=await pg.evaluate(()=>({v:!!document.querySelector('.dvx-x,#dvx-side'),x:!!document.querySelector(document.querySelector('#ovpanel .ds-x')?'#ds-toc':'#du-toc')}));
  ok(!u.v&&u.x,`案${d.toUpperCase()} はそのまま（${JSON.stringify(u)}）`);await pg.close();
}
/* 案Z：紋章と景色。形はデータから（丸み＝耐久の割合・石の印＝いちばん高い種族値・模様＝タイプ）。公式の絵は使わない */
{const Z={};for(const no of [445,184,279,10058]){const {pg}=await open(no,390,'dark');
  Z[no]=await pg.evaluate(no=>{const p=byNo[no],h=document.querySelector('#view .dxd-h'),e=h.querySelector('.dvz-env'),por=document.querySelector('#ovpanel .dvz-por'),cap=por.querySelector('.dvz-cap');
    const mx=Math.max(...p.s),i=[0,1,2,5,4,3].map(k=>p.s[k]).indexOf(mx);
    return {e1:e.dataset.e1,e2:e.dataset.e2||'',t:p.t,hid:e.getAttribute('aria-hidden'),kids:[e.querySelectorAll('.dvz-e1 *').length,(e.querySelector('.dvz-e2')||{childElementCount:0}).childElementCount],
      capB:+cap.querySelector('b').textContent,mx,capT:cap.textContent,sn:SN[[0,1,2,5,4,3][i]],jw:por.querySelectorAll('.dvz-jw').length,img:document.querySelectorAll('#view .dxd-h img,#ovpanel img').length,
      rim:por.querySelector('.dvz-rim').getAttribute('d'),w:por.getBoundingClientRect().width,fs:parseFloat(getComputedStyle(cap).fontSize),pe:getComputedStyle(e).pointerEvents,
      mark:(e.dataset.sig||'')+[...e.querySelectorAll('.dvz-e1 *')].map(c=>c.tagName).join('').slice(0,40),bulk:(p.s[0]+p.s[2]+p.s[4])/p.s.reduce((a,b)=>a+b,0)}},no);await pg.close()}
  for(const [no,z] of Object.entries(Z)){ok(z.e1===z.t[0]&&z.e2===(z.t[1]||'')&&z.hid==='true'&&z.pe==='none'&&z.kids[0]>3,`${no} 景色にタイプの印（${z.e1}・${z.e2}）・飾りなので読み上げない・押せない`);
    ok(z.capB===z.mx&&z.capT.includes(z.sn)&&z.jw===1,`${no} 紋章の印＝いちばん高い種族値（${z.capT}）`);ok(z.img===0,`${no} 画像を使っていない`);ok(z.fs>=12&&z.w>=88,`${no} 紋章の大きさ・文字（${z.w}px・${z.fs}px）`)}
  ok(Z[184].rim!==Z[445].rim&&Z[184].bulk>Z[445].bulk,'紋章の枠：耐久の割合が高いマリルリは丸く、ガブリアスは角ばる');
  ok(Z[184].mark!==Z[445].mark&&Z[184].e2!==Z[279].e2,'景色はポケモンごとに模様がちがう（色だけの違いではない）');
  ok(Z[445].e1===Z[10058].e1,'メガシンカの姿にも同じ決まりで景色が付く')}
/* そのポケモンだけの景色：見本の3匹（とメガシンカの姿）は1匹ずつ作った景色。色のちがいではなく、描いてある形がちがう */
{const O={};for(const no of [445,10058,184,279]){const {pg}=await open(no,390,'light');
  O[no]=await pg.evaluate(()=>{const e=document.querySelector('#view .dxd-h .dvz-env'),tags=g=>[...e.querySelectorAll(g+' *')].map(c=>c.tagName).sort().join(',');
    return {own:e.classList.contains('dvz-own'),id:e.dataset.id,sig:e.dataset.sig,k:[...e.classList].find(c=>c.startsWith('dvz-k-')),far:tags('.dvz-far'),s:tags('.dvz-sig'),near:tags('.dvz-near'),
      layers:['.dvz-far','.dvz-sig','.dvz-near'].map(q=>e.querySelector(q)?e.querySelector(q).childElementCount:0),img:e.querySelectorAll('image,use').length,txt:e.textContent.trim().length}});await pg.close()}
  for(const [no,o] of Object.entries(O)){ok(o.own&&o.sig&&o.layers.every(n=>n>0),`${no} 自分だけの景色（${o.sig}）＝奥・主役・手前の3層 ${o.layers}`);ok(o.img===0&&o.txt===0,`${no} 景色に画像・文字を使っていない`)}
  ok(new Set([O[445].k,O[184].k,O[279].k]).size===3&&new Set([O[445].s,O[184].s,O[279].s]).size===3&&new Set([O[445].near,O[184].near,O[279].near]).size===3,'3匹の景色は主役の形も手前の形もちがう（色だけの違いではない）');
  ok(O[10058].id==='445'&&O[10058].k===O[445].k,'メガシンカの姿は元の姿と同じ景色');
  {const {pg}=await open(184,390,'light');await pg.emulateMedia({reducedMotion:'reduce'});const an=await pg.evaluate(()=>[...document.querySelectorAll('#view .dvz-env *')].filter(x=>getComputedStyle(x).animationName!=='none').length);ok(an===0,`動きを減らす設定では景色が動かない（${an}）`);await pg.close()}}
/* 景色と言葉（17匹）：動き方・主役の形がすべてちがう、3層とも中身がある、絵や文字を入れていない。ふだん（?dxstudy なし）は見本の3匹だけ */
{const {pg}=await open(445,390,'dark');const r=await pg.evaluate(()=>{const ids=Object.keys(DVZ_ID).map(Number),out=ids.map(n=>{const I=DVZ_ID[n],L=I.draw('#111','#222','#000',[309,288],'t'+n);return {n,k:I.k,sig:I.sig,comp:I.comp,ok:L.length===3&&L.every(x=>x.length>40),bad:/<image|<text|<use|href/.test(L.join('')),grad:/Gradient/.test(L[0]),mat:/fe(Diffuse|Specular)Lighting|feDisplacementMap|feTurbulence/.test(L.join('')),mats:['Diffuse','Specular','Displacement','turbulence"','fractalNoise'].map(t=>(L.join('').match(new RegExp(t,'g'))||[]).length).join('-'),animMat:/class="dvz-(breath|zz|hop|bob|sway|slip|vent|rise|ember|wob|flow|spin|fall|sand|thud|ring|beat|rainf)[^"]*"[^>]*filter="url\(#t\d+[MSLW]\)/.test(L.join(''))}});
  /* 言葉：17匹×2形式。役わり・事実の一文が出る。文に出てくる技・特性・持ち物は、その型に本当に入っている。今の形式で使える */
  const ed=[];for(const n0 of ids)for(const p of [byNo[n0],...MEGAP.filter(m=>m.base===n0)]){const n=n0,mega=p.no!==n0,g=monGuide(p,{parts:true}),E=DVX_ED[p.no]||DVX_ED[n0];for(const f of ['single','double']){const sv=FMT;FMT=f;if(typeof DPF!=='undefined')DPF=f;const M=dxuModel(p,g);FMT=sv;if(typeof DPF!=='undefined')DPF=sv;
      if(!M.sv){ed.push({n,f,none:1});continue}const A=dsArch(M),h=dvxHead(M,A),ro=dvxRole(M,A),own=!!(E&&E.head&&(()=>{try{return E.head(dvxB(M))}catch(e){return null}})());
      const mv=(M.sv.mv||[]).filter(x=>x&&x.id!=null).map(x=>mName(x.id)),ls=((LSD[n]||[0,[]])[1]||[]).map(i=>mName(i)).filter(x=>x&&x.length>=3);
      const wrongMv=ls.filter(x=>h.includes(x)&&!mv.includes(x)&&!mv.some(m=>m.includes(x)&&h.includes(m))),abs=(ABD[n]||[]).map(a=>ABN[a[0]]).filter(Boolean),wrongAb=abs.filter(x=>h.includes(x)&&!(M.sv.ab&&M.sv.ab.n===x));
      const its=['きあいのタスキ','こだわりスカーフ','たべのこし','オボンのみ','いのちのたま'],wrongIt=its.filter(x=>h.includes(x)&&!(M.sv.it&&M.sv.it.n===x));
      const K=dvxKindM(M),sp=M.sv.sp||[],P=bgMvParts(M.sv,bgTy(M.p,M.sv));
      /* 戦術の整合：役わりと型の名前は同じ判定 K から。文の言いすぎを数字で確かめる */
      const claim=[];if(/先に動/.test(h)&&!/先に動け(る|ば)|先に出せる/.test(h)&&(sp[5]||0)<=4&&!P.prio.length&&!/スカーフ|いたずらごころ|おいかぜ|トリックルーム/.test(h+(M.sv.it?M.sv.it.n:'')+(M.sv.ab?M.sv.ab.n:'')))claim.push('素早さに振っていないのに「先に動く」');
      if(/高い特攻/.test(h)&&M.st[3]<M.st[1])claim.push('特攻が攻撃より低いのに「高い特攻」');if(/高い攻撃/.test(h)&&M.st[1]<M.st[3])claim.push('攻撃が特攻より低いのに「高い攻撃」');
      if(/必ず|確実に|絶対/.test(h))claim.push('言い切り（必ず・確実に・絶対）');
      if(/きあいのタスキ/.test(h)&&!/満タン/.test(h))claim.push('きあいのタスキの条件（HP満タン）が無い');if(/ばけのかわ/.test(h)&&!/8分の1/.test(h))claim.push('ばけのかわで減るHPが無い');
      if(/いたずらごころ/.test(h)&&!/あく/.test(h))claim.push('いたずらごころが あくタイプに効かないことが無い');if(/はらだいこ/.test(h)&&!/半分/.test(h))claim.push('はらだいこのHP半分が無い');
      if(/かげふみ/.test(h)&&!/ゴースト/.test(h))claim.push('かげふみがゴーストに効かないことが無い');
      ed.push({n:p.no,base:n0,mega,f,h,ro,own,k:K.k,card:dvxCardName(M.p,M.sv),kRole:K.role,kCard:K.card,claim,v:(E&&E.v)||null,wrong:[...wrongMv,...wrongAb,...wrongIt],legal:mvpLegal(n).st})}}
  return {out,ed,study:DVZ_STUDY.slice(),ref:DVZ_STUDY.filter(n=>DXREF.has(n)).length,all:DVZ_STUDY.every(n=>byNo[n]&&DVZ_ID[n]&&DVX_ED[n])}});await pg.close();
  ok(r.out.length===17&&r.all&&r.study.length===14,`景色と言葉のあるポケモン＝見本3匹＋検証14匹（${r.out.length}）`);ok(new Set(r.out.map(x=>x.k)).size===17&&new Set(r.out.map(x=>x.sig)).size===17,'17匹とも動き方と主役の形がちがう');
  ok(r.out.every(x=>x.ok&&!x.bad&&x.grad),'17匹とも3層に中身があり、光のぼかし（グラデーション）を使い、絵・文字を入れていない');ok(new Set(r.out.map(x=>x.comp)).size===4,'構図は4種類（紋章のまわり・包みこむ・景色・状態で変わる）');
  ok(r.out.every(x=>x.mat),`17匹とも、主役に素材（光で照らした表面）を使っている ${r.out.filter(x=>!x.mat).map(x=>x.n).join(' ')}`);ok(new Set(r.out.map(x=>x.mats)).size>=9,`素材の組み合わせは ${new Set(r.out.map(x=>x.mats)).size} 通り`);ok(r.out.every(x=>!x.animMat),'動かす部品には素材の計算を付けていない（重くしない）');
  ok(r.ref===0,'検証の14匹は、ふだんは新しいページに出さない（?dxstudy=1 のときだけ）');
  const EA=r.ed.filter(x=>!x.none);ok(EA.length>=48,`17匹とメガシンカの姿×2形式を調べた（${EA.length}）`);
  ok(EA.every(x=>x.ro===x.kRole&&x.card===x.kCard&&x.k),'役わりの札と型の名前は、同じ1つの判定から出ている（メガシンカの姿・ダブルも）');
  {const m={};EA.forEach(x=>{(m[x.k]=m[x.k]||new Set()).add(x.kRole.replace(/（.*?）/,'')+'|'+x.kCard.replace(/^(あめ|はれ|すなあらし|ゆき|物理|特殊|両刀|タスキ|スカーフ|耐久振り)+/,''))});ok(Object.keys(m).length>=8,`型の種類 ${Object.keys(m).length}：${Object.keys(m).join('・')}`)}
  {const c=EA.filter(x=>x.claim.length);ok(!c.length,`文の言いすぎ・条件の書きもれが無い ${c.map(x=>x.n+x.f+':'+x.claim.join('/')).join(' ')}`)}
  {const w=EA.filter(x=>x.wrong.length);ok(!w.length,`メガシンカの姿・ダブルでも、文に出る技・特性・持ち物は型に入っている ${w.map(x=>x.n+x.f+':'+x.wrong.join('/')).join(' ')}`)}
  const E=EA.filter(x=>!x.mega);ok(E.length>=32&&E.every(x=>x.h&&x.ro&&x.v&&x.v.length===2),`17匹×2形式に、ひとこと・役わり・事実の一文がある（${E.length}）`);
  const bad=E.filter(x=>x.wrong.length);ok(!bad.length,`事実の一文に出てくる技・特性・持ち物は、その型に入っている ${bad.map(x=>x.n+x.f+':'+x.wrong.join('/')).join(' ')}`);
  ok(E.every(x=>x.legal==='ok'),'17匹とも、今のルールで使えると確認できた');
  const sg=E.filter(x=>x.f==='single');ok(new Set(sg.map(x=>x.h)).size===sg.length&&new Set(sg.map(x=>x.v.join(''))).size===sg.length,'17匹の事実の一文・ひとことは、すべてちがう（使い回さない）');
  const gen=E.filter(x=>/高い(攻撃|特攻)で、重い一撃を入れる|先に動いて大きく削る/.test(x.h));ok(!gen.length,`どのポケモンにも当てはまる自動の文が残っていない ${gen.map(x=>x.n+x.f).join(' ')}`);
  ok(E.filter(x=>x.own).length>=E.length-4,`編集部の文が型に合って出ている数 ${E.filter(x=>x.own).length}/${E.length}`)}
/* 紋章と景色の中心が合う（スマホ・PC、メガシンカの切りかえやスイッチのあるポケモンも）。ひとことは3行まで。動きは止まる（ずっと動かさない） */
for(const [no,W] of [[445,390],[445,1280],[681,390],[143,390],[94,1280],[132,320]]){const {pg,errs}=await open(no,W,'dark');
  if(!(await pg.$('#ovpanel .dvx-x'))){await pg.addInitScript(()=>{localStorage.setItem('pcdxstudy','1')});await pg.reload();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.waitForTimeout(900)}
  const m=await pg.evaluate(()=>{const el=document.querySelector('#view .dvz-env.dvz-own'),em=document.querySelector('#view .dvz-por .dvz-em'),r=el.getBoundingClientRect(),e=em.getBoundingClientRect(),k=Math.max(r.width/400,r.height/520),F=el.dataset.f.split(',').map(Number);
    const cx=r.right-400*k+F[0]*k,cy=r.top+F[1]*k,v=document.querySelector('#view .dvx-voice'),lh=parseFloat(getComputedStyle(v).lineHeight);
    return {dx:Math.abs(cx-(e.left+e.width/2)),dy:Math.abs(cy-(e.top+e.height/2)),lines:Math.round(v.getBoundingClientRect().height/lh),inf:[...el.querySelectorAll('*')].filter(x=>getComputedStyle(x).animationIterationCount==='infinite').length,sw:document.documentElement.scrollWidth,iw:innerWidth}});
  ok(m.dx<6&&m.dy<6,`${no} ${W}：景色の中心が紋章に合う（ずれ ${m.dx.toFixed(1)}・${m.dy.toFixed(1)}）`);ok(m.lines<=3,`${no} ${W}：ひとことは3行まで（${m.lines}）`);ok(m.inf===0,`${no} ${W}：ずっと動き続ける部品がない`);ok(m.sw<=m.iw+1&&!errs.length,`${no} ${W}：はみ出し・エラーなし ${errs.join(' ')}`);await pg.close()}
/* ギルガルド：スイッチで景色が変わる（盾の壁がうすく、剣が濃く） */
{const {pg}=await open(445,390,'dark');await pg.addInitScript(()=>{localStorage.setItem('pcdxstudy','1')});await pg.evaluate(()=>{location.hash='#/p/681'});await pg.reload();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});await pg.emulateMedia({reducedMotion:'reduce'});
  const g=()=>pg.evaluate(()=>[+getComputedStyle(document.querySelector('#view .dvz-blade')).opacity,+getComputedStyle(document.querySelector('#view .dvz-ward')).opacity]);
  const a=await g();await pg.locator('#bsw').click();await pg.waitForTimeout(300);const c=await g();ok(a[0]<a[1]&&c[0]>c[1],`ギルガルド：スイッチで剣と盾の強さが入れかわる ${a} → ${c}`);await pg.close()}
/* 構図（17匹）：景色の見せ方が3種類。どの構図でも、紋章と景色の中心が合い、横にはみ出さず、スマホでは「ダメージ計算」が最初の画面に入る */
for(const W of [390,1280]){const {pg}=await open(445,W,'dark');await pg.addInitScript(()=>{localStorage.setItem('pcdxstudy','1')});await pg.reload();await pg.waitForSelector('#ovpanel .dvx-x',{timeout:20000});
  const ids=await pg.evaluate(()=>Object.keys(DVZ_ID).map(Number)),R=[];
  for(const no of ids){await pg.evaluate(no=>{location.hash='#/p/'+no},no);await pg.waitForFunction(no=>{const x=document.querySelector('#ovpanel .dvx-x');return x&&x.dataset.du==String(no)},no,{timeout:20000});await pg.waitForTimeout(700);
    R.push(await pg.evaluate(no=>{const X=document.querySelector('#view .dvx-x'),b=X.querySelector('.dvx-b-calc'),el=document.querySelector('#view .dvz-env.dvz-own'),em=document.querySelector('#view .dvz-por .dvz-em'),F=(el.dataset.f||'').split(',').map(Number),r=el.getBoundingClientRect(),e=em.getBoundingClientRect(),k=Math.max(r.width/400,r.height/520),x0=r.right-400*k,sc=document.scrollingElement;
      return {no,lay:(X.className.match(/dvx-l-(\w+)/)||[])[1],want:dvzLay(byNo[no]),tight:X.classList.contains('dvx-tight'),back:X.dataset.lay0||'',calc:b?Math.round(b.getBoundingClientRect().bottom):0,d:Math.round(Math.max(Math.abs((e.left+e.width/2-x0)/k-F[0]),Math.abs((e.top+e.height/2-r.top)/k-F[1]))),
        over:Math.max(document.body.scrollWidth,sc.scrollWidth)-window.innerWidth,vo:(()=>{const v=X.querySelector('.dvx-voice');return v?Math.round(v.getBoundingClientRect().height/parseFloat(getComputedStyle(v).lineHeight)):0})()}},no))}
  await pg.close();
  ok(R.length===17&&new Set(R.map(x=>x.want)).size===3,`幅${W}：構図は3種類（${[...new Set(R.map(x=>x.want))].join('・')}）`);
  const al=R.filter(x=>x.d>=6);ok(!al.length,`幅${W}：どの構図でも紋章と景色の中心が合う ${al.map(x=>x.no+':'+x.d).join(' ')}`);
  const ov=R.filter(x=>x.over>1);ok(!ov.length,`幅${W}：横にはみ出さない ${ov.map(x=>x.no).join(' ')}`);
  ok(R.every(x=>x.vo>=1&&x.vo<=3),`幅${W}：ひとことは3行まで ${R.filter(x=>x.vo>3).map(x=>x.no).join(' ')}`);
  if(W===390){const c=R.filter(x=>x.no!==681&&!(x.calc>0&&x.calc<=844));ok(!c.length,`スマホ：どの構図でも「ダメージ計算」が最初の画面に入る（ギルガルドは姿の切りかえの欄があるので前から対象外） ${c.map(x=>x.no+':'+x.calc).join(' ')}`);
    ok(R.filter(x=>x.lay!=='side').length>=8,`スマホ：景色の帯の上に紋章を置く構図が ${R.filter(x=>x.lay!=='side').length}匹で保てている（入らないときだけ今までの形に戻す）`)}
  else ok(R.every(x=>x.lay===x.want&&!x.tight),'PC：決めた構図のまま（低くしない）')}
await b.close();
console.log(`dexv: ${n-fail}/${n} OK`);if(fail)process.exit(1);
