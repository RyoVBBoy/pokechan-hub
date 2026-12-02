// 使う画面でだけ読む部品（2026/12/01、src/js/lazy.json）：管理画面の部品は app.js に入れず、#/admin を開いたときに1回だけ読む。読めなければ知らせて、もう一度で読める
import {chromium} from 'playwright';
import path from 'node:path';
import fs from 'node:fs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const A=path.join(ROOT,'dist/assets'),app=fs.readdirSync(A).find(f=>/^app\..*\.js$/.test(f)),ch=fs.readdirSync(A).find(f=>/^chunk-admin\./.test(f));
ok(!!ch,'管理画面の部品の chunk がある');
ok(!fs.readFileSync(path.join(A,app),'utf8').includes('function adminView')&&fs.readFileSync(path.join(A,ch),'utf8').includes('function adminView'),'管理画面の部品は app.js に入れない');
ok(fs.readFileSync(path.join(ROOT,'out/single.html'),'utf8').includes('function adminView'),'1ファイル版には全部を入れる');
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const ctx=await b.newContext({locale:'ja-JP'});await ctx.addInitScript(()=>{try{localStorage.setItem('pcstart','1')}catch(e){}});
const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));const loads=[];
let fail=true;
await pg.route('**/*',r=>{const u=new URL(r.request().url());if(u.pathname.includes('/chunk-admin.')){loads.push(u.pathname);if(fail)return r.abort()}
  return u.protocol==='file:'?r.continue():r.fulfill({status:404,body:''})});
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/tools');await pg.waitForFunction(()=>typeof lazyLoad==='function');
ok(!loads.length&&await pg.evaluate(()=>typeof adminView==='undefined'),'はじめは読まない');
await pg.evaluate(()=>{location.hash='#/admin'});await pg.waitForSelector('#lazy-re',{timeout:8000});
ok(await pg.$eval('#view',e=>e.textContent.includes('読み込めませんでした')),'読めなければ知らせる');
fail=false;await pg.click('#lazy-re');await pg.waitForFunction(()=>typeof adminView==='function'&&!document.getElementById('lazy-re'),null,{timeout:8000}).catch(()=>{});
ok(await pg.evaluate(()=>typeof adminView==='function')&&!await pg.$('#lazy-re'),'「もう一度」で読めて管理画面を出す');
const k=loads.length;await pg.evaluate(()=>{location.hash='#/tools'});await pg.waitForTimeout(200);await pg.evaluate(()=>{location.hash='#/admin'});await pg.waitForTimeout(500);
ok(loads.length===k,'2回目は読み直さない');
ok(!errs.length,'エラーなし '+errs.join(' / '));
await b.close();
console.log(process.exitCode?'lazy: NG':`lazy: OK（${n}項目）`);
