// 端末に保存できないとき（空き容量・保存の止め、2026/12/01 監査）：黙って失敗せず知らせる。画面は止まらない
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/dex');await pg.waitForSelector('#dl .row [data-fav]');
await pg.evaluate(()=>{window.__set=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw Object.assign(new Error('quota'),{name:'QuotaExceededError'})}});
for(const [lab,f] of [['お気に入り',()=>{document.querySelector('#dl .row [data-fav]').click()}],['パーティ',()=>{team=[{no:445}];return saveTeam()}],['ゲームごとの保存',()=>gsSet('testgame','favs','x',1)],['戦術メモ',()=>memoSave()]]){
  await pg.evaluate(()=>{STORE_WARN_AT=0;const t=document.getElementById('toast');if(t){t.classList.remove('on');t.textContent=''}});
  const r=await pg.evaluate(f);
  await pg.waitForFunction(()=>/保存できませんでした/.test(document.getElementById('toast')?.textContent||''),null,{timeout:3000}).catch(()=>{});
  ok(await pg.evaluate(()=>/保存できませんでした/.test(document.getElementById('toast')?.textContent||'')),lab+'：保存できないと知らせる');
  if(lab==='パーティ'||lab==='ゲームごとの保存')ok(r===false,lab+'：失敗を返す')}
await pg.evaluate(()=>{Storage.prototype.setItem=window.__set});
/* G02（2026/12/02）：保存できなかったのに「保存しました」と出さない・書いた文を消さない */
const fail=()=>pg.evaluate(()=>{window.__t=[];window.__toast0=window.__toast0||toast;window.toast=m=>{__t.push(m);__toast0(m)};STORE_WARN_AT=Date.now();
  Storage.prototype.setItem=function(k,v){if(/^pc(memo|teams|team)$/.test(k))throw Object.assign(new Error('quota'),{name:'QuotaExceededError'});return window.__set.call(this,k,v)}});
const okStore=()=>pg.evaluate(()=>{Storage.prototype.setItem=window.__set});
/* ① 相手ごとのメモ */
await pg.evaluate(()=>{location.hash='#/memo/445'});await pg.waitForSelector('#mm-t');await fail();
await pg.fill('#mm-t','たいせつなメモ');await pg.click('#mm-save');await pg.waitForTimeout(300);
let st=await pg.evaluate(()=>({t:__t,h:location.hash,v:document.getElementById('mm-t')&&document.getElementById('mm-t').value}));
ok(!st.t.includes('メモを保存しました')&&st.t.some(x=>/保存できませんでした/.test(x)),'メモ：保存できないとき「保存しました」と出さない '+JSON.stringify(st.t));
ok(st.h==='#/memo/445'&&st.v==='たいせつなメモ','メモ：書いた文を残したまま、画面を閉じない '+JSON.stringify(st));
await okStore();await pg.click('#mm-save');await pg.waitForTimeout(300);
st=await pg.evaluate(()=>({t:__t.slice(-1)[0],h:location.hash,m:JSON.parse(localStorage.getItem('pcmemo')||'{}')}));
ok(st.t==='メモを保存しました'&&st.h==='#/memo'&&JSON.stringify(st.m).includes('たいせつなメモ'),'メモ：保存できるようになれば保存して閉じる '+JSON.stringify(st.t));
/* ② メモを消す */
await pg.evaluate(()=>{location.hash='#/memo/445'});await pg.waitForSelector('#mm-del');await fail();
await pg.evaluate(()=>{window.askConfirm=async()=>true});await pg.click('#mm-del');await pg.waitForTimeout(300);
st=await pg.evaluate(()=>({t:__t,h:location.hash}));
ok(!st.t.includes('消しました')&&st.h==='#/memo/445','メモを消す：保存できないとき「消しました」と出さない '+JSON.stringify(st));
await okStore();
/* ③ パーティの操作の「〜しました」（teamSaveToast） */
await fail();
const tr=await pg.evaluate(()=>{team=[{no:445,sel:true}];const r=teamSaveToast('パーティを保存しました');return{r,t:__t.slice(-1)[0]}});
ok(tr.r===false&&tr.t!=='パーティを保存しました'&&/保存できませんでした/.test(tr.t),'パーティ：保存できないとき成功の知らせを出さない '+JSON.stringify(tr));
await okStore();
ok(await pg.evaluate(()=>{const r=teamSaveToast('パーティを保存しました');return r===true&&__t.slice(-1)[0]==='パーティを保存しました'}),'パーティ：保存できれば成功の知らせ');
/* ④ 戦い方（パーティの戦術メモ）の保存：stSaveOwn が失敗を返す */
await fail();
ok(await pg.evaluate(()=>typeof stSaveOwn==='function'&&stSaveOwn({arch:'テスト'})===false),'戦い方：保存できないと false を返す（呼んだ側は成功を出さない）');
await okStore();
/* 成功の知らせを直接出していた呼び出しが残っていないか（ソースを読む） */
ok(!errs.length,'画面のエラーなし '+errs.join(' / '));
await b.close();
console.log(process.exitCode?'storefail: NG':`storefail: OK（${n}項目）`);
// ソースの確かめ：保存のすぐあとに成功の知らせを出す書き方（saveTeam();toast( / memoSave();toast(）が残っていない
import fs from 'node:fs';
{const src=fs.readdirSync(path.join(ROOT,'src/js')).filter(f=>f.endsWith('.js')).map(f=>[f,fs.readFileSync(path.join(ROOT,'src/js',f),'utf8')]);
  const left=src.filter(([f,t])=>/saveTeam\(\);toast\(|memoSave\(\);\s*toast\(|saveTeam\(\)\}toast\(/.test(t)).map(([f])=>f);
  if(left.length){console.error('NG 保存の失敗を見ずに成功を出す書き方が残っている',left);process.exitCode=1}}
