// ダメージ計算：お気に入りのメガ・マイポケモン（保存した育成）・推定の型を、攻撃側・受ける側のどちらからでも（2026/11/30 依頼主）
// ①お気に入りのメガを選ぶと、元の姿ではなくメガの姿（メガストーン・特性・タイプ・実数値）で計算する（前は favList を元の姿に直していた）
// ②マイポケモン＝3つのパーティの育成を、受ける側（相手役）にも使える。姿・実数値・特性・持ち物・技・能力ポイント・性格がそのまま
// ③出どころの言い方（あなたの育成／推定の型）が分かれている ④計算の画面で変えても保存した育成は変わらない
// ⑤攻守の入れかえ・シングル/ダブルの切りかえでも、姿と出どころが変わらない ⑥画面の％＝計算した値 ⑦前の保存データ（at の無いパーティ）も読める
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let n=0;const ok=(c,m,x)=>{n++;if(!c){console.error('NG',m,x===undefined?'':JSON.stringify(x).slice(0,600));process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
/* 保存したパーティ（前の版の形：at なし）。パーティ1＝ガブリアス（メガストーン・技・能力ポイント・性格つき）とカイリュー（育成なし）、
   パーティ2（いま選んでいない）＝バンギラス（メガストーン）とミミッキュ（メガなし） */
const GAR={no:445,sel:true,set:{ab:{n:'さめはだ',k:'rough-skin'},it:{n:'ガブリアスナイト',k:'garchompite'},mv:[{n:'じしん',id:89},{n:'げきりん',id:200},{n:'ほのおのキバ',id:424},{n:'つるぎのまい',id:14}],sp:[2,32,0,0,0,32],up:1,dn:3,src:'manual'}};
const TTAR={no:248,sel:true,set:{ab:{n:'すなおこし',k:'sand-stream'},it:{n:'バンギラスナイト',k:'tyranitarite'},mv:[{n:'ストーンエッジ',id:444},{n:'かみくだく',id:242},{n:'じしん',id:89}],sp:[32,2,32,0,0,0],up:2,dn:3,src:'manual'}};
const MIMI={no:778,sel:false,set:{ab:{n:'ばけのかわ',k:'disguise'},it:{n:'いのちのたま',k:'lifeorb'},mv:[{n:'じゃれつく',id:583},{n:'シャドークロー',id:421}],sp:[2,32,0,0,0,32],up:1,dn:4,src:'manual'}};
const TEAMS0={cur:0,list:[{name:'',team:[GAR,{no:149,sel:true}]},{name:'砂パ',team:[TTAR,MIMI]},{name:'',team:[]}]};
for(const W of [390,1280]){
  const ctx=await b.newContext({viewport:{width:W,height:W<700?844:900},locale:'ja-JP',hasTouch:W<700,isMobile:W<700});
  await ctx.addInitScript(t=>{try{if(sessionStorage.getItem('t0'))return;sessionStorage.setItem('t0','1');localStorage.setItem('pcstart','1');
    localStorage.setItem('pcteams',t);localStorage.setItem('pcfavs',JSON.stringify({10058:{on:1,at:3},10049:{on:1,at:2},445:{on:1,at:1}}))}catch(e){}},JSON.stringify(TEAMS0));
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));await pg.route(/^https?:/,r=>r.abort());
  await pg.goto(URL0+'#/calc');await pg.waitForSelector('#calc-root .cv-vs');await pg.waitForTimeout(300);
  const W8=(t=250)=>pg.waitForTimeout(t);
  const pick=async(side,cat,sel)=>{await pg.click(`#calc-root .cv-side:nth-of-type(${side==='a'?1:2}) .mpick`);await pg.waitForSelector('.mpsheet.on');
    await pg.click(`.mp-cat[data-cat="${cat}"]`);await W8(150);await pg.click(`#mp-list ${sel}`);await W8(500)};
  /* 計算に使った姿と値（画面の表示も） */
  const st=s=>pg.evaluate(s=>{const R=calcResult(),X=CS[s],m=s==='a'?R.a:R.d,q=byNo[m.p.no];
    const exp=calcStats(q,X.sp,X.up,X.dn);
    const box=document.querySelectorAll('#calc-root .cv-side')[s==='a'?0:1];
    return{no:X.no,src:X.src,ref:X.ref,item:X.item,ab:m.ab,form:m.p.no,formN:m.p.n,t:m.p.t,
      stats:[m.max,m.st&&m.st[1],m.st&&m.st[2],m.st&&m.st[3],m.st&&m.st[4],m.st&&m.st[5]],exp,
      sp:X.sp,up:X.up,dn:X.dn,mv:X.moves.map(v=>v.id),
      field:box.querySelector('.mpick-n').textContent,lab:box.querySelector('.cv-sum').textContent}},s);
  const shown=()=>pg.evaluate(()=>{const R=calcResult();const lo=Math.min(...R.r),hi=Math.max(...R.r),pc=v=>(v/R.d.max*100).toFixed(1);
    return{want:`${pc(lo)}% 〜 ${pc(hi)}%`,txt:document.querySelector('.cres-big').textContent.replace(/\s+/g,' ').trim()}});

  /* 1. お気に入りのメガ（攻撃側） */
  await pg.click('#calc-root .cv-side:nth-of-type(1) .mpick');await pg.waitForSelector('.mpsheet.on');
  const c=await pg.$$eval('.mp-cat',a=>a.map(x=>x.dataset.cat).join());await pg.click('.mpsheet .mp-x, .mpsheet .psheet-x');await W8(300);
  await pick('a','fav','[data-no="10058"]');
  let s=await st('a');
  ok(s.no===445&&s.item==='garchompite'&&s.form===10058,W+'：お気に入りのメガガブリアス→元の姿の番号＋ガブリアスナイト、計算はメガの姿',s);
  ok(s.ab==='sand-force'&&s.formN==='メガガブリアス',W+'：特性はメガの特性（すなのちから）',[s.ab,s.formN]);
  ok(JSON.stringify(s.stats.slice(1))===JSON.stringify(s.exp.slice(1))&&s.stats[0]===s.exp[0],W+'：実数値はメガの種族値から計算した値',[s.stats,s.exp]);
  ok(/ガブリアス.*メガ/.test(s.field),W+'：欄の名前もメガの姿（名前＋メガの札）',s.field);
  /* いまのパーティに同じメガの姿の育成があれば、前と同じく攻撃側はその育成（あなたの育成と書く） */
  ok(s.src==='mine'&&/あなたの育成（パーティ1）/.test(s.lab),W+'：いまのパーティに同じ姿の育成があれば、あなたの育成と書く',s.lab);
  let d=await shown();ok(d.txt.startsWith(d.want),W+'：画面の％は計算した値',d);
  /* 2. 受ける側にもお気に入りのメガ（バンギラス） */
  await pick('d','fav','[data-no="10049"]');s=await st('d');
  ok(s.no===248&&s.item==='tyranitarite'&&s.form===10049&&s.t.join()==='いわ,あく',W+'：受ける側にお気に入りのメガバンギラス',s);
  ok(s.src==='common'&&/推定の型|提案/.test(s.lab)&&!/あなたの育成/.test(s.lab)&&/バンギラス.*メガ/.test(s.field),W+'：お気に入りから選んだ受ける側は推定の型と書く・欄はメガ',[s.lab,s.field]);
  /* 3. 元の姿のお気に入りは元の姿のまま（いまのパーティのガブリアス＝あなたの育成。前と同じ） */
  await pick('a','fav','[data-no="445"]');s=await st('a');
  ok(s.src==='mine'&&s.ref&&s.ref.t===0&&s.form===10058,W+'：元の姿のガブリアス（いまのパーティにいる）は、前と同じくあなたの育成',s);
  /* 4. マイポケモン（いま選んでいないパーティ2のバンギラス）を受ける側＝相手役に */
  await pick('d','mine','[data-ref="1:0:248"]');s=await st('d');
  ok(s.src==='mine'&&s.ref.t===1&&s.ref.i===0&&s.item==='tyranitarite'&&s.form===10049,W+'：パーティ2のバンギラスを受ける側に（メガストーンも）',s);
  ok(s.ab==='sand-stream'&&JSON.stringify(s.sp)==='[32,2,32,0,0,0]'&&s.up===2&&s.dn===3,W+'：能力ポイント・性格・特性（メガバンギラスはすなおこし）がそのまま',s);
  ok(JSON.stringify(s.mv)==='[444,242,89]',W+'：技がそのまま',s.mv);
  ok(JSON.stringify(s.stats.slice(1))===JSON.stringify(s.exp.slice(1))&&s.stats[0]===s.exp[0],W+'：受ける側の実数値も保存した育成どおり',[s.stats,s.exp]);
  ok(/あなたの育成（砂パ）/.test(s.lab),W+'：受ける側の言い方は「あなたの育成（パーティの名前）」',s.lab);
  /* マイポケモンの一覧：3つのパーティの育成を登録した匹だけ（育成なしのカイリューは出ない）。メガの姿・あなたの育成の札 */
  await pg.click('#calc-root .cv-side:nth-of-type(1) .mpick');await pg.waitForSelector('.mpsheet.on');await pg.click('.mp-cat[data-cat="mine"]');await W8(150);
  const rows=await pg.$$eval('#mp-list .mp-mine',a=>a.map(x=>[x.dataset.ref,x.querySelector('.row-t').textContent,x.querySelector('.mp-mine-k').textContent]));
  ok(rows.length===3&&rows.every(r=>r[2]==='あなたの育成')&&/ガブリアス.*メガ/.test(rows[0][1])&&rows.some(r=>r[0]==='1:1:778'),W+'：マイポケモンは育成を登録した3匹（いまのパーティを先に、メガはメガの姿）',rows);
  await pg.click('#mp-list [data-ref="1:1:778"]');await W8(500);s=await st('a');
  ok(s.src==='mine'&&s.ref.t===1&&s.no===778&&s.item==='lifeorb'&&s.form===10058===false,W+'：攻撃側にもマイポケモン（パーティ2のミミッキュ）',s);
  await pick('a','mine','[data-ref="0:0:445"]');
  /* 5. 計算の画面で変えても、保存した育成は変わらない */
  const saved0=await pg.evaluate(()=>[localStorage.getItem('pcteams'),JSON.stringify(TEAMS.list),JSON.stringify(team)]);
  await pg.evaluate(()=>{document.querySelector('details[data-more="d"]').open=true});
  await pg.fill('#calc-root input[data-c="d.sp0"]','0');await pg.dispatchEvent('#calc-root input[data-c="d.sp0"]','change');await W8(300);
  await pg.evaluate(()=>{const e=document.querySelector('#calc-root select[data-c="d.item"]');e.value='leftovers';e.dispatchEvent(new Event('change'))});await W8(300);
  s=await st('d');
  ok(s.sp[0]===0&&s.item==='leftovers'&&s.form===248,W+'：計算の画面では変えられる（メガストーンを外すと元の姿で計算）',s);
  ok(/この画面だけの変更/.test(s.lab),W+'：変えたら「この画面だけの変更」',s.lab);
  const saved1=await pg.evaluate(()=>[localStorage.getItem('pcteams'),JSON.stringify(TEAMS.list),JSON.stringify(team)]);
  ok(JSON.stringify(saved0)===JSON.stringify(saved1),W+'：保存したパーティ（端末・TEAMS・いまのパーティ）は変わらない');
  /* 選び直すと保存したとおりに戻る */
  await pick('d','mine','[data-ref="1:0:248"]');s=await st('d');
  ok(s.item==='tyranitarite'&&s.sp[0]===32&&!/この画面だけ/.test(s.lab),W+'：選び直すと保存した育成に戻る',s);
  /* 6. 攻守の入れかえ：姿・出どころもいっしょに */
  const pre=await pg.evaluate(()=>JSON.stringify([CS.a,CS.d]));
  await pg.click('#c-swap');await W8(500);
  const sw=await pg.evaluate(()=>JSON.stringify([CS.d,CS.a]));
  ok(pre===sw,W+'：攻守の入れかえで、2匹の育成・出どころ・姿がそのまま入れかわる');
  s=await st('a');ok(s.form===10049&&s.src==='mine'&&/あなたの育成（砂パ）/.test(s.lab),W+'：入れかえたあと、攻撃側はパーティ2のメガバンギラス',s);
  d=await shown();ok(d.txt.startsWith(d.want),W+'：入れかえたあとも画面の％は計算した値',d);
  /* 7. シングル→ダブル→シングル：姿と出どころ・育成はそのまま */
  for(const f of ['double','single']){await pg.click(`#calc-root [data-fmtsw="${f}"]`);await W8(500);
    const a=await st('a'),dd=await st('d');
    ok(a.form===10049&&a.src==='mine'&&a.ref.t===1&&JSON.stringify(a.sp)==='[32,2,32,0,0,0]'&&dd.form===10058&&dd.src==='mine',W+`：${f}に切りかえても姿・出どころ・育成はそのまま`,[a,dd]);
    d=await shown();ok(d.txt.startsWith(d.want),W+`：${f}でも画面の％は計算した値`,d)}
  /* 8. 推定の型のメガ（お気に入り）も形式を切りかえてメガのまま */
  await pick('d','fav','[data-no="10058"]');await pg.click('#calc-root [data-fmtsw="double"]');await W8(400);s=await st('d');
  ok(s.form===10058&&s.src==='common',W+'：推定の型のメガもダブルでメガのまま',s);
  await pg.click('#calc-root [data-fmtsw="single"]');await W8(300);
  /* 9. 前と同じ：見えない select の値を変える（ほかのテスト・前の作り）。受ける側は推定の型、攻撃側はいまのパーティの育成 */
  await pg.evaluate(()=>{const e=document.querySelector('#calc-root select[data-c="d.no"]');e.value='445';e.dispatchEvent(new Event('change'))});await W8(400);
  s=await st('d');ok(s.src==='common'&&s.no===445,W+'：select から選んだ受ける側は前と同じく推定の型',s);
  ok(c==='mine,fav,hist,top,all',W+'：計算の画面の選ぶ画面は マイポケモン・お気に入り・履歴・環境上位・すべて',c);
  ok(!errs.length,W+'：エラーなし',errs);await ctx.close();
}
/* 10. 計算の外：ほかの画面の選ぶ画面（パーティに追加）は前のまま（お気に入りのメガは元の姿、カテゴリ5つ・マイポケモンなし） */
{const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
  await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1');localStorage.setItem('pcfavs',JSON.stringify({10058:{on:1,at:3}}))}catch(e){}});
  const pg=await ctx.newPage();await pg.route(/^https?:/,r=>r.abort());await pg.goto(URL0+'#/dex');await pg.waitForTimeout(400);
  const r=await pg.evaluate(async()=>{const p=pickMon(0,{});await new Promise(r=>setTimeout(r,200));document.querySelector('.mp-cat[data-cat="fav"]').click();await new Promise(r=>setTimeout(r,150));
    const o=[...document.querySelectorAll('#mp-list [data-no]')].map(x=>+x.dataset.no),cats=[...document.querySelectorAll('.mp-cat')].map(x=>x.dataset.cat);document.querySelector('#mp-list [data-no]').click();return{o,cats,v:await p}});
  ok(JSON.stringify(r.o)==='[445]'&&r.v===445&&!r.cats.includes('mine'),'ほかの画面の選ぶ画面は前のまま（元の姿の番号を返す）',r);
  await ctx.close()}
await b.close();
console.log(process.exitCode?'calcsrc: NG':`calcsrc: OK（${n}項目）`);
