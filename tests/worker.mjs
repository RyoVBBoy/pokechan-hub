// サーバーの動作確認：画像読み取り（Gemini）と集計データをまねた応答で、通知の文章が作られるかを確かめる
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
globalThis.fetch=async(url)=>{url=String(url);
  if(url.includes('models?'))return new Response(JSON.stringify({models:[{name:'models/gemini-3.8-flash',supportedGenerationMethods:['generateContent']}]}));
  if(url.includes('generateContent'))return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({opponent:[
   {name:'オニシズクモ',types:['みず','むし'],confidence:.9},{name:'ルカリオ',types:['かくとう','はがね'],confidence:.9},{name:'ソウブレイズ',types:['ほのお','ゴースト'],confidence:.8},
   {name:'ガブリアス',types:['ドラゴン','じめん'],confidence:.9},{name:'ジャローダ',types:['くさ'],confidence:.9},{name:'ピクシー',types:['フェアリー'],confidence:.9}]})}]}}]}));
  return new Response('',{status:404})};
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const {makeD1}=await import('./d1mock.mjs');const LDB=makeD1();
const img=new Uint8Array(4096);img.set([137,80,78,71,13,10,26,10]);
let bad=0;
// Exercise the actual generated Worker, not a browser-side copy.
const {__ai:engine}=await import(path.join(ROOT,'worker/dist/worker_test.js'));
for(const id of [480,524,870,89])for(const ab of ['pressure','mold-breaker'])for(const armor of ['pressure','shell-armor','battle-armor'])for(const requested of [false,true]){
  const expected=(requested||id!==89)&&(ab==='mold-breaker'||armor==='pressure');
  const actual=engine.reviewedCritical({ab},{id},{ab:armor},requested);
  if(actual!==expected){bad++;console.error('NG worker critical resolution',{id,ab,armor,requested,expected,actual})}
}
if(engine.REVIEWED_ALWAYS_CRIT.size!==3){bad++;console.error('NG worker guaranteed critical move registry')}

for(const team of ['130,3,6,547,983,1000','D!130,3,6,547,983,1000']){
  const r=await w.fetch(new Request('https://x.dev/',{method:'POST',headers:{'content-type':'image/png','x-app-token':'t','x-team':team},body:img}),{APP_TOKEN:'t',GEMINI_API_KEY:'k',LEGACY_TAP:'1',DB:LDB,EXT_AI_CONTRACT_OK:'1',EXT_AI_LEGACY:'1'},{waitUntil(){}});
  const t=await r.text();if(!/選出/.test(t)||!/予想/.test(t)){bad++;console.error('NG',team,t.slice(0,200))}
}
/* G05：AI の切りかえが入っていなければ、背面タップの受け口（開いていても）は AI を呼ばない */
{let calls=0;const f0=globalThis.fetch;globalThis.fetch=async(u,o)=>{if(String(u).includes('generateContent'))calls++;return f0(u,o)};
  const r=await w.fetch(new Request('https://x.dev/',{method:'POST',headers:{'content-type':'image/png','x-app-token':'t','x-team':'130,3,6,547,983,1000'},body:img}),{APP_TOKEN:'t',GEMINI_API_KEY:'k',LEGACY_TAP:'1',DB:LDB},{waitUntil(){}});
  await r.text();if(calls!==0){bad++;console.error('NG 切りかえなしで、背面タップの受け口が AI を呼んだ',calls)}globalThis.fetch=f0}
const r2=await w.fetch(new Request('https://x.dev/',{method:'POST',headers:{'x-app-token':'wrong'},body:img}),{APP_TOKEN:'t',LEGACY_TAP:'1'},{waitUntil(){}});
if(r2.status!==401){bad++;console.error('NG 合言葉が違うのに通りました',r2.status)}
/* セキュリティ対策（2026/11/05）：背面タップの受け口は閉じている・見出し・呼び出してよいサイトだけに答える */
const r3=await w.fetch(new Request('https://x.dev/',{method:'POST',headers:{'content-type':'image/png','x-app-token':'t'},body:img}),{APP_TOKEN:'t',GEMINI_API_KEY:'k'},{waitUntil(){}});
if(r3.status!==410){bad++;console.error('NG 背面タップの受け口が開いています',r3.status)}
for(const k of ['x-content-type-options','x-frame-options','content-security-policy','strict-transport-security'])if(!r3.headers.get(k)){bad++;console.error('NG 見出しがありません',k)}
const pre=async o=>(await w.fetch(new Request('https://x.dev/api/tl',{method:'OPTIONS',headers:{origin:o}}),{},{waitUntil(){}})).headers.get('access-control-allow-origin');
if(await pre('https://pokechan-hub.pages.dev')!=='https://pokechan-hub.pages.dev'){bad++;console.error('NG 本番のサイトから呼べません')}
if(await pre('https://abc123.pokechan-hub.pages.dev')!=='https://abc123.pokechan-hub.pages.dev'){bad++;console.error('NG 試し公開から呼べません')}
if(await pre('https://evil.example')){bad++;console.error('NG ほかのサイトから呼べてしまいます')}
if(await pre('https://pokechan-hub.pages.dev.evil.example')){bad++;console.error('NG 似せたアドレスから呼べてしまいます')}
console.log(bad?'worker: NG':'worker: OK');if(bad)process.exitCode=1;
