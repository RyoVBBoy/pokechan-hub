// G09：検索欄・取り込み欄に入れた文字が、画面の部品（HTML）として読まれない
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let ng=0,n=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'ja-JP'});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
const EVIL='"><img id="pwn" src=x><b id="pwn2">x</b>\'';
const check=async(label,sel)=>{
  const r=await pg.evaluate(()=>({pwn:!!document.getElementById('pwn'),pwn2:!!document.getElementById('pwn2')}));
  ok(!r.pwn&&!r.pwn2,label+'：入れた文字が部品として読まれました '+JSON.stringify(r));
  if(sel){const v=await pg.evaluate(s=>{const e=document.querySelector(s);return e&&e.value},sel);ok(v===EVIL,label+'：入れた文字がそのまま残らない（'+v+'）')}
};
/* 比較の検索欄：打つ → 別の画面に行って戻る（cmpQ が入力欄の value に入り直される） */
await pg.goto(URL0+'#/cmp');await pg.waitForTimeout(700);
await pg.fill('#cq',EVIL);await pg.waitForTimeout(100);
await pg.evaluate(()=>{location.hash='#/dex'});await pg.waitForTimeout(400);
await pg.evaluate(()=>{location.hash='#/cmp'});await pg.waitForTimeout(500);
await check('比較の検索欄','#cq');
/* 図鑑の検索欄と、条件の文（dxCond） */
await pg.goto(URL0+'#/dex');await pg.waitForTimeout(700);
await pg.fill('#dq',EVIL);await pg.waitForTimeout(200);
await check('図鑑の件数の横の条件の文');
await pg.evaluate(()=>{location.hash='#/cmp'});await pg.waitForTimeout(300);
await pg.evaluate(()=>{location.hash='#/dex'});await pg.waitForTimeout(500);
await check('図鑑の検索欄','#dq');
/* 取り込みの確認欄：読み取った名前・特性・持ち物・技が悪意のある文字でも、そのまま文字として出る */
await pg.goto(URL0+'#/team');await pg.waitForTimeout(700);
const html=await pg.evaluate(E=>{
  const sl={nameRaw:E,nameConf:.1,ab:{n:E,c:.1},it:{n:E,k:null,c:.1},mv:[{n:E,id:0,c:.1}],vals:null};
  try{return typeof imCard==='function'?imCard(sl,0):null}catch(e){return 'ERR '+e.message}},EVIL);
if(html===null){console.log('SKIP 取り込みの部品の関数が見つからない（imCard）')}
else{
  ok(!String(html).startsWith('ERR'),'取り込みの部品を作れる '+String(html).slice(0,120));
  const bad=await pg.evaluate(h=>{const d=document.createElement('div');d.innerHTML=h;return !!d.querySelector('#pwn,#pwn2')},html);
  ok(!bad,'取り込みの確認欄：読み取った文字が部品として読まれました');
}
/* T52：いろいろな文字（引用符・不等号・&・絵文字・日本語・空白）を入れても、部品の形が変わらない */
await pg.goto(URL0+'#/cmp');await pg.waitForTimeout(600);
for(const q of ['a&b<c>"d\'e','&lt;b&gt;','🐉ドラゴン','　メガ　','<svg onload=alert(1)>','${1}`x`','‮abc']){
  await pg.fill('#cq',q);await pg.waitForTimeout(60);
  await pg.evaluate(()=>{location.hash='#/dex'});await pg.waitForTimeout(250);await pg.evaluate(()=>{location.hash='#/cmp'});await pg.waitForTimeout(350);
  const r=await pg.evaluate(()=>({v:document.getElementById('cq').value,n:document.querySelectorAll('#cmproot input').length,svg:document.querySelectorAll('#cmproot .srch svg').length}));
  ok(r.v===q&&r.n===1&&r.svg===1,'比較の検索欄に「'+q+'」：値がそのまま・部品が増えない '+JSON.stringify(r));
}
/* T53：元の姿とメガ（X・Y の両方）を探して選べる */
await pg.fill('#cq','リザードン');await pg.waitForTimeout(150);
const hits=await pg.$$eval('#csg [data-no]',a=>a.map(x=>+x.dataset.no));
const want=await pg.evaluate(()=>[6,...megasOf(6).map(m=>m.no)]);
ok(want.length>=3&&want.every(n=>hits.includes(n)),'「リザードン」で元の姿とメガX・メガYが出る '+JSON.stringify({hits,want}));
await pg.click(`#csg [data-no="${want[1]}"]`);await pg.fill('#cq','リザードン');await pg.waitForTimeout(150);await pg.click(`#csg [data-no="${want[2]}"]`);await pg.waitForTimeout(150);
const sel=await pg.evaluate(()=>({a:cmp.a,b:cmp.b,txt:document.getElementById('cout').textContent,sA:byNo[cmp.a].s.join(),sB:byNo[cmp.b].s.join()}));
ok(sel.a===want[1]&&sel.b===want[2]&&sel.txt.includes(sel.sA.split(',')[1])&&sel.sA!==sel.sB,'メガX とメガY を選んで、それぞれの種族値で比べる '+JSON.stringify({a:sel.a,b:sel.b}));
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();
console.log(ng?'xssinput: NG':'xssinput: OK（'+n+'項目）');process.exit(ng?1:0);
