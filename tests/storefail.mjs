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
ok(!errs.length,'画面のエラーなし '+errs.join(' / '));
await b.close();
console.log(process.exitCode?'storefail: NG':`storefail: OK（${n}項目）`);
