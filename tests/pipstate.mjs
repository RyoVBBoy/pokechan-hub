// PiP が本当に開いた・閉じたを端末の合図で確かめてから書く（2026/12/01 監査）
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();
await pg.route('**/*',r=>new URL(r.request().url()).protocol==='file:'?r.continue():r.fulfill({status:404,body:''}));
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/');await pg.waitForFunction(()=>typeof pipStart==='function');
const run=(mode)=>pg.evaluate(async mode=>{
  document.getElementById('pip-msg')?.remove();const m=document.createElement('p');m.id='pip-msg';document.body.append(m);
  const v=document.createElement('video');v.play=()=>Promise.resolve();
  if(mode==='std')v.requestPictureInPicture=()=>Promise.resolve();
  if(mode==='stdfail')v.requestPictureInPicture=()=>Promise.reject(Object.assign(new Error('x'),{name:'NotAllowedError'}));
  if(mode.startsWith('webkit')){v.webkitSupportsPresentationMode=()=>true;v.webkitSetPresentationMode=x=>{if(mode==='webkit-ok')setTimeout(()=>{Object.defineProperty(v,'webkitPresentationMode',{value:x,configurable:true});v.dispatchEvent(new Event('webkitpresentationmodechanged'))},50)}}
  PIP.state='ready';PIP.vid=v;PIP.on=false;
  const out=[];pipStart();out.push(m.textContent);
  await new Promise(r=>setTimeout(r,1700));out.push(m.textContent);
  if(mode==='std'){v.dispatchEvent(new Event('leavepictureinpicture'));out.push(m.textContent)}
  if(mode==='webkit-ok'){Object.defineProperty(v,'webkitPresentationMode',{value:'inline',configurable:true});v.dispatchEvent(new Event('webkitpresentationmodechanged'));out.push(m.textContent)}
  return out},mode);
let r=await run('std');ok(r[1].includes('表示中')&&r[2].includes('閉じました'),'開けたら「表示中」、閉じたら「閉じました」 '+JSON.stringify(r));
r=await run('stdfail');ok(r[1].includes('開けませんでした')&&r[1].includes('NotAllowedError'),'断られたら理由 '+r[1]);
r=await run('webkit-silent');ok(r[0].includes('開いています')&&!r[1].includes('表示中')&&r[1].includes('確かめられませんでした'),'iPhone の方法で合図が来なければ「表示中」と書かない '+JSON.stringify(r));
r=await run('webkit-ok');ok(r[1].includes('表示中')&&r[2].includes('閉じました'),'iPhone の方法で合図が来れば「表示中」 '+JSON.stringify(r));
await b.close();
console.log(process.exitCode?'pipstate: NG':`pipstate: OK（${n}項目）`);
