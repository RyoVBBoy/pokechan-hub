// 試し公開（preview）が本番に触れないことの確かめ（2026/12/02 最終点検 4）。
//   ① 設定の決まり：本番の値・欠けた値・形のおかしい値は、組み立てを止める（fail-closed）
//   ② 試し公開のサイトの組み立て：試し専用の設定・API・Firebase・CSP・ログインの窓口、本番の資源の文字が1つも残らない、本番の dist は上書きしない
//   ③ 試し公開の Worker：本番のサイトの入口・本番の Firebase の利用者を受けない、AI（EXT_AI_*・AI_ENABLED）・通知・毎日の処理・外への通信を止める
//   ④ 実際のブラウザ：試し公開のサイトを開いて操作し、本番の API・認証への通信が0件であること（試し用の API へは出ていること）
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {chromium} from 'playwright';
import {makeD1} from './d1mock.mjs';
import {PROD,previewConfig,prodHits,scanDir,prodFirebase} from '../tools/target.mjs';

const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const fail=m=>{console.error('NG',m);process.exitCode=1};const ok=(c,m)=>{n++;if(!c)fail(m)};
const PV_ENV={PREVIEW_API_URL:'https://pokechan-tap-preview.acct.workers.dev',PREVIEW_WORKER_NAME:'pokechan-tap-preview',PREVIEW_PAGES_PROJECT:'pokechan-hub-preview',
  PREVIEW_FIREBASE_API_KEY:'AIzaSyPREVIEWKEY0000000000000000000000X',PREVIEW_FIREBASE_AUTH_DOMAIN:'gamekids-preview.firebaseapp.com',PREVIEW_FIREBASE_PROJECT_ID:'gamekids-preview',PREVIEW_FIREBASE_APP_ID:'1:111111111111:web:abcdef0123456789'};
const prodFb=prodFirebase(ROOT);
const throws=(env,re,m)=>{let e=null;try{previewConfig(env,ROOT)}catch(x){e=x}ok(e&&re.test(e.message),m+(e?'':'（通ってしまった）'))};

/* ① 設定の決まり */
{const c=previewConfig(PV_ENV,ROOT);
  ok(c.api===PV_ENV.PREVIEW_API_URL&&c.firebase.projectId==='gamekids-preview'&&c.authHosts.includes('preview.pokechan-hub-preview.pages.dev')&&c.origins[0]==='https://pokechan-hub-preview.pages.dev','①正しい試し用の設定は通る');
  for(const k of Object.keys(PV_ENV)){const e={...PV_ENV};delete e[k];throws(e,new RegExp(k),'①'+k+' が欠けたら止まる');const e2={...PV_ENV,[k]:'  '};throws(e2,new RegExp(k),'①'+k+' が空なら止まる')}
  const bad=[['本番の Worker の API',{PREVIEW_API_URL:PROD.api}],['http の API',{PREVIEW_API_URL:'http://pokechan-tap-preview.acct.workers.dev'}],['パスつきの API',{PREVIEW_API_URL:PV_ENV.PREVIEW_API_URL+'/api'}],['試し用の Worker 名と合わない API',{PREVIEW_API_URL:'https://x-preview.acct.workers.dev'}],
    ['workers.dev でない API',{PREVIEW_API_URL:'https://pokechan-tap-preview.example.com'}],['本番の Worker 名',{PREVIEW_WORKER_NAME:PROD.worker}],['-preview でない Worker 名',{PREVIEW_WORKER_NAME:'pokechan-tap-test',PREVIEW_API_URL:'https://pokechan-tap-test.acct.workers.dev'}],
    ['本番の Pages 名',{PREVIEW_PAGES_PROJECT:PROD.pages}],['-preview でない Pages 名',{PREVIEW_PAGES_PROJECT:'pokechan-hub-test'}],
    ['本番の Firebase プロジェクト',{PREVIEW_FIREBASE_PROJECT_ID:prodFb.projectId}],['-preview でない Firebase プロジェクト',{PREVIEW_FIREBASE_PROJECT_ID:'gamekids-test',PREVIEW_FIREBASE_AUTH_DOMAIN:'gamekids-test.firebaseapp.com'}],
    ['本番の認証の窓口',{PREVIEW_FIREBASE_AUTH_DOMAIN:prodFb.authDomain}],['プロジェクトと合わない認証の窓口',{PREVIEW_FIREBASE_AUTH_DOMAIN:'other-preview.firebaseapp.com'}],
    ['本番の apiKey',{PREVIEW_FIREBASE_API_KEY:prodFb.apiKey}],['形のおかしい apiKey',{PREVIEW_FIREBASE_API_KEY:'abc'}],
    ['本番の appId',{PREVIEW_FIREBASE_APP_ID:prodFb.appId}],['本番と同じプロジェクト番号の appId',{PREVIEW_FIREBASE_APP_ID:'1:'+prodFb.appId.split(':')[1]+':web:abcdef012345'}],['形のおかしい appId',{PREVIEW_FIREBASE_APP_ID:'x'}]];
  for(const [lab,o] of bad)throws({...PV_ENV,...o},/PREVIEW_/,'①本番・おかしな値は止まる：'+lab);
  /* 組み立ての入口（build.mjs）も、同じ決まりで止まる＝本番の config/public.json に黙って落ちない */
  let st=0;try{execFileSync(process.execPath,['tools/build.mjs'],{cwd:ROOT,env:{...process.env,BUILD_TARGET:'preview',BUILD_DIST:'out/pv-none',PREVIEW_API_URL:'',PREVIEW_WORKER_NAME:'',PREVIEW_PAGES_PROJECT:'',PREVIEW_FIREBASE_API_KEY:'',PREVIEW_FIREBASE_AUTH_DOMAIN:'',PREVIEW_FIREBASE_PROJECT_ID:'',PREVIEW_FIREBASE_APP_ID:''},stdio:'pipe'})}catch(e){st=e.status||1}
  ok(st!==0&&!fs.existsSync(path.join(ROOT,'out/pv-none')),'①試し用の値が1つもなければ、本番の設定にはもどらず止まる');
  let st2=0;try{execFileSync(process.execPath,['tools/build.mjs'],{cwd:ROOT,env:{...process.env,BUILD_TARGET:'staging'},stdio:'pipe'})}catch(e){st2=e.status||1}ok(st2!==0,'①知らない BUILD_TARGET は止まる');
  let st3=0;try{execFileSync('python3',['worker/build.py'],{cwd:ROOT,env:{...process.env,WORKER_TARGET:'preview',PREVIEW_FIREBASE_PROJECT_ID:prodFb.projectId,WORKER_OUT:'out/pv-none-w'},stdio:'pipe'})}catch(e){st3=e.status||1}ok(st3!==0&&!fs.existsSync(path.join(ROOT,'out/pv-none-w/worker.js')),'①Worker も、本番の Firebase プロジェクトのままでは試し用に組み立てられない');
  let st4=0;try{execFileSync('python3',['worker/build.py'],{cwd:ROOT,env:{...process.env,WORKER_TARGET:'preview',PREVIEW_FIREBASE_PROJECT_ID:'',WORKER_OUT:'out/pv-none-w'},stdio:'pipe'})}catch(e){st4=e.status||1}ok(st4!==0,'①Worker は試し用の Firebase が無ければ組み立てを止める')}

/* ② 試し公開のサイトの組み立て */
const PVD='out/pvtest-dist',PVDIR=path.join(ROOT,PVD);
const prodVer=fs.existsSync(path.join(ROOT,'dist/version.json'))?fs.readFileSync(path.join(ROOT,'dist/version.json'),'utf8'):null;
execFileSync(process.execPath,['tools/build.mjs'],{cwd:ROOT,env:{...process.env,...PV_ENV,BUILD_TARGET:'preview',BUILD_DIST:PVD},stdio:'pipe'});
{const idx=fs.readFileSync(path.join(PVDIR,'index.html'),'utf8'),hd=fs.readFileSync(path.join(PVDIR,'_headers'),'utf8'),ver=JSON.parse(fs.readFileSync(path.join(PVDIR,'version.json'),'utf8'));
  const cfg=JSON.parse(idx.match(/window\.PC_CONFIG=(\{.*?\});<\/script>/)[1]);
  ok(cfg.target==='preview'&&cfg.api===PV_ENV.PREVIEW_API_URL&&cfg.firebase.projectId==='gamekids-preview'&&cfg.firebase.apiKey===PV_ENV.PREVIEW_FIREBASE_API_KEY&&cfg.firebase.appId===PV_ENV.PREVIEW_FIREBASE_APP_ID&&cfg.firebase.authDomain==='gamekids-preview.firebaseapp.com','②PC_CONFIG は試し用の API・Firebase だけ '+JSON.stringify(cfg).slice(0,160));
  ok(cfg.ai.enabled===false&&cfg.ai.partyConsult===false&&cfg.ai.auditHold===true&&cfg.ai.adminPreview===false&&cfg.apple===false,'②試し公開は AI・Apple ログインを止める（設定ファイルから読まない）');
  ok(ver.target==='preview','②version.json に試し公開の印');
  const csp=hd.match(/Content-Security-Policy: (.*)/)[1];
  ok(csp.includes(`connect-src 'self' ${PV_ENV.PREVIEW_API_URL} `)&&csp.includes(`img-src 'self' data: blob: ${PV_ENV.PREVIEW_API_URL}`)&&csp.includes('frame-src \'self\' https://gamekids-preview.firebaseapp.com '),'②CSP の通信先・画像・ログインの窓口は試し用');
  ok(!csp.includes(PROD.apiHost)&&!csp.includes(PROD.firebaseHost),'②CSP に本番の Worker・Firebase の窓口がない');
  const hits=scanDir(PVDIR,ROOT);ok(hits.length===0,'②試し公開のサイトに本番の資源の文字が残っていない '+hits.join(' / '));
  const js=fs.readdirSync(path.join(PVDIR,'assets')).filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync(path.join(PVDIR,'assets',f),'utf8')).join('\n');
  ok(!js.includes(PROD.apiHost)&&js.includes(PV_ENV.PREVIEW_API_URL),'②JS の初期値の API も試し用（PC_CONFIG が欠けても本番へ行かない）');
  ok(!fs.existsSync(path.join(PVDIR,'single.html'))&&!fs.existsSync(path.join(ROOT,'out/preview/single.html')),'②試し公開に1ファイル版を作らない');
  ok(prodHits(`{"projectId":"pokechan-hub"}`,ROOT).length&&prodHits('x '+PROD.apiHost,ROOT).length&&prodHits('k '+prodFb.apiKey,ROOT).length&&prodHits('a '+prodFb.appId,ROOT).length&&prodHits('f '+PROD.firebaseHost,ROOT).length&&!prodHits('gamekids-preview.firebaseapp.com '+PV_ENV.PREVIEW_API_URL,ROOT).length,'②本番の資源の検出器は5種類を見つけ、試し用の値は見つけない（検出器自身の確かめ）')
  ok((prodVer===null)||fs.readFileSync(path.join(ROOT,'dist/version.json'),'utf8')===prodVer,'②試し公開の組み立てが本番の dist を書きかえない')}
/* ログインの窓口（functions）の取り次ぎ先も試し用に */
execFileSync(process.execPath,['tools/preview-package.mjs'],{cwd:ROOT,env:{...process.env,...PV_ENV,BUILD_DIST:PVD},stdio:'pipe'});
{const f=fs.readFileSync(path.join(ROOT,'out/preview-pkg/functions/__/[[path]].js'),'utf8');
  ok(f.includes(`const FIREBASE_HOST='gamekids-preview.firebaseapp.com';`)&&!f.includes(PROD.firebaseHost),'②ログインの窓口の取り次ぎ先は試し用の Firebase');
  ok(scanDir(path.join(ROOT,'out/preview-pkg'),ROOT).length===0,'②公開する一式（サイト＋functions）に本番の資源が残っていない');
  ok(/const FIREBASE_HOST='pokechan-hub\.firebaseapp\.com'/.test(fs.readFileSync(path.join(ROOT,'functions/__/[[path]].js'),'utf8')),'②もとの functions（本番用）は書きかえない')}
{let st=0;try{execFileSync(process.execPath,['tools/preview-package.mjs'],{cwd:ROOT,env:{...process.env,...PV_ENV,BUILD_DIST:'dist'},stdio:'pipe'})}catch(e){st=e.status||1}ok(st!==0,'②本番の組み立て（dist）は試し公開の一式に入れられない')}

/* ③ 試し公開の Worker */
const WOUT='out/pvtest-worker';
execFileSync('python3',['worker/build.py'],{cwd:ROOT,env:{...process.env,WORKER_TARGET:'preview',PREVIEW_FIREBASE_PROJECT_ID:'gamekids-preview',WORKER_OUT:WOUT},stdio:'pipe'});
{const src=fs.readFileSync(path.join(ROOT,WOUT,'worker.js'),'utf8');
  ok(!fs.existsSync(path.join(ROOT,WOUT,'worker_test.js')),'③試し公開の組み立てに、AI の止めを外したテスト用の版を作らない');
  ok(src.includes("const WORKER_TARGET='preview',PREVIEW=true;")&&!src.includes('__PREVIEW_PRELUDE__')&&!src.includes('__WORKER_TARGET__'),'③Worker は組み立ての段階で試し公開に固定される（変数では切りかえられない）');
  ok(!/const FB_PID='pokechan-hub'/.test(src)&&/const FB_PID='gamekids-preview'/.test(src),'③Worker の Firebase の projectId は試し用');
  /* 外への通信の入口（fetch）を、組み立てた文そのままで確かめる */
  const pre=src.slice(src.indexOf("const WORKER_TARGET='preview'"),src.indexOf("return globalThis.fetch(i,init)};")+"return globalThis.fetch(i,init)};".length);
  const calls=[];const gf=async(i,init)=>{calls.push(String(i&&i.url||i));return{ok:true}};
  const F=new Function('globalThis',pre+';return fetch')({fetch:gf});
  const deny=['https://api.openai.com/v1/responses','https://generativelanguage.googleapis.com/v1beta/models','https://api.anthropic.com/v1/messages','https://fcm.googleapis.com/fcm/send/abc','https://updates.push.services.mozilla.com/wpush/v2/x',PROD.api+'/api/tl','https://game-kids.app/assets/tier.json','https://www.pokemonchampions.jp/news/ja.json','https://champions-news.pokemon-home.com/ja/json/list.json','http://championsbattledata.com/x.csv','https://evil.example/https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com','https://www.googleapis.com/oauth2/v4/token','not a url'];
  for(const u of deny){let r='';try{await F(u);r='通った'}catch(e){r=''}ok(r==='','③外への通信は止める：'+u)}
  for(const [u,init] of [['https://championsbattledata.com/pokemon_champions_assets/battle_data/Singles/Garchomp.csv',{cf:{cacheTtl:1}}],['https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',undefined]]){let r='';try{await F(u,init);r='通った'}catch(e){r=String(e)}ok(r==='通った','③ログインの公開鍵・公開の集計データの読み取りは通す：'+u+' '+r)}
  let pm='';try{await F('https://championsbattledata.com/x',{method:'POST'});pm='通った'}catch(e){pm=''}ok(pm==='','③公開の集計データでも、GET 以外は止める');
  ok(calls.length===2,'③止めた通信は、実際の fetch まで届かない（届いたのは許可した2件だけ） '+calls.length)}
{
  /* ログインの公開鍵をまねる（attach.mjs と同じ作り）。試し用の projectId と本番の projectId の2つの印で試す */
  const PIDV='gamekids-preview',PIDP=prodFb.projectId;
  const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',use:'sig',alg:'RS256'};
  const T0=Math.floor(Date.now()/1000);
  const tok=async(uid,pid)=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),p=enc({iss:'https://securetoken.google.com/'+pid,aud:pid,sub:uid,iat:T0-10,exp:T0+3600,auth_time:T0-10,email:uid+'@example.com'});
    return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
  const outbound=[];globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
  globalThis.fetch=async u=>{const s=String(u&&u.url||u);outbound.push(s);return s.includes('securetoken@system.gserviceaccount.com')?new Response(JSON.stringify({keys:[jwk]})):new Response('',{status:404})};
  const w=(await import(path.join(ROOT,WOUT,'worker.js'))).default;
  const env={DB:makeD1(),APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123',ALLOWED_ORIGINS:'https://pokechan-hub-preview.pages.dev,https://game-kids.app,http://localhost:3000',
    FIREBASE_PROJECT_ID:PIDP,AI_ENABLED:'1',AI_B1_ENABLED:'1',EXT_AI_CONTRACT_OK:'1',EXT_AI_OPP:'1',EXT_AI_REPLAY:'1',EXT_AI_OPERATOR:'1',EXT_AI_LEGACY:'1',GEMINI_API_KEY:'g',ANTHROPIC_API_KEY:'a',OPENAI_API_KEY:'o',AI_ALLOWED_ORIGINS:'https://game-kids.app',AI_DB:makeD1(),AI_HASH_KEY:'x'.repeat(40)};
  let ip=0;const call=async(p,{method='GET',body,auth,origin}={})=>{const h={'content-type':'application/json','cf-connecting-ip':'10.9.'+(++ip>>8&255)+'.'+(ip&255)};if(auth)h.authorization='Bearer '+auth;if(origin)h.origin=origin;
    const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({})),r.headers]};
  {const [s,j]=await call('/api/version');ok(s===200&&j.target==='preview','③/api/version が試し公開と答える '+JSON.stringify(j))}
  /* 呼んでよいサイト：試し用の入口だけ。本番の入口は ALLOWED_ORIGINS に書かれていても、localhost も許さない */
  {const acao=async o=>(await call('/api/version',{origin:o}))[2].get('access-control-allow-origin');
    ok(await acao('https://pokechan-hub-preview.pages.dev')==='https://pokechan-hub-preview.pages.dev','③試し用のサイトは呼べる');
    for(const o of ['https://game-kids.app','https://www.game-kids.app','https://pokechan-hub.pages.dev','https://x.pokechan-hub.pages.dev','http://localhost:3000','http://127.0.0.1:8787','https://evil.example'])ok(!(await acao(o)),'③本番・手元・知らないサイトは呼べない：'+o)}
  /* ログイン：本番の Firebase の利用者は受けない（変数 FIREBASE_PROJECT_ID で本番に向けても） */
  {const mk=async(pid,uid)=>(await call('/api/me',{method:'POST',auth:await tok(uid,pid),body:{handle:uid,name:uid,bio:'',agree:true}}))[0];
    ok(await mk(PIDV,'uvv')===200,'③試し用の Firebase のログインは通る');
    ok(await mk(PIDP,'upp')===401,'③本番の Firebase のログインは、変数で本番の projectId に向けられていても受けない')}
  /* AI：変数をすべて入れても動かない・外へ出ない */
  {const before=outbound.length;
    const r1=await call('/api/ai/v1/context',{method:'POST',auth:await tok('uvv',PIDV),body:{},origin:'https://game-kids.app'});ok(r1[0]===503,'③Game Kid/s AI は AI_ENABLED を入れても止まる（'+r1[0]+'）');
    const jpg=Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe0]),Buffer.alloc(400,1)]);
    const r2x=await w.fetch(new Request('https://x.dev/api/opp-read?fmt=single',{method:'POST',headers:{authorization:'Bearer '+await tok('uvv',PIDV),'content-type':'image/jpeg','cf-connecting-ip':'10.8.0.1'},body:jpg}),env,{waitUntil(){}});const r2=[r2x.status];ok(r2[0]===503,'③選出画面の読み取りは EXT_AI_* を入れても止まる（'+r2[0]+'）');
    const r3=await call('/api/replay-read',{method:'POST',auth:await tok('uvv',PIDV),body:{frames:[]}});ok(r3[0]===503||r3[0]===400||r3[0]===404,'③振り返りの読み取りも止まる、またはそもそも動かない（'+r3[0]+'）');
    const bad=outbound.slice(before).filter(u=>!/googleapis\.com\/service_accounts\/v1\/jwk|championsbattledata\.com/.test(u));ok(bad.length===0,'③AI・通知・お知らせなど外への通信は0件 '+bad.join(' '))}
  /* 毎日の処理（cron）は何もしない */
  {const before=outbound.length;let thrown=null;try{await w.scheduled({scheduledTime:Date.now(),cron:'23 18 * * *'},env,{waitUntil(p){}})}catch(e){thrown=e}ok(!thrown&&outbound.length===before,'③毎日の処理は、呼ばれても何もしない・外へ出ない '+(thrown&&thrown.message||''))}
}

/* ④ 実際のブラウザ：本番への通信が0件 */
{const hdr={};let on=false;for(const l of fs.readFileSync(path.join(PVDIR,'_headers'),'utf8').split('\n')){if(!l.startsWith(' ')){on=l.trim()==='/*';continue}if(on){const i=l.indexOf(':');hdr[l.slice(0,i).trim()]=l.slice(i+1).trim()}}
  const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.webp':'image/webp'};
  const srv=http.createServer((req,res)=>{let p=decodeURIComponent(new URL(req.url,'http://x').pathname);if(p.endsWith('/'))p+='index.html';const f=path.join(PVDIR,p);if(!f.startsWith(PVDIR)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){res.writeHead(404);return res.end()}res.writeHead(200,{'Content-Type':MIME[path.extname(f)]||'application/octet-stream',...hdr});fs.createReadStream(f).pipe(res)}).listen(0);
  const BASE=`http://localhost:${srv.address().port}/`;
  const PROD_HOSTS=new Set([PROD.apiHost,PROD.firebaseHost,...PROD.pagesHosts]);
  const seen={prod:[],api:[],other:[],local:0};
  const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
  const ctx=await b.newContext({locale:'ja-JP',serviceWorkers:'block'});
  /* Firebase の部品（gstatic）は、渡された設定を記録するだけの見本に置きかえる（本物の Firebase へ出ない） */
  const FB_APP=`export function initializeApp(c){globalThis.__fbCfg=c;return{}}`,FB_AUTH=`export function getAuth(){return{}} export function onAuthStateChanged(a,cb){setTimeout(()=>cb(null),0);return()=>{}} export function getRedirectResult(){return Promise.resolve(null)}`;
  await ctx.route(/^https?:/,r=>{const req=r.request(),u=new URL(req.url());
    if(u.origin===new URL(BASE).origin){seen.local++;return r.continue()}
    const full=req.url();
    if(PROD_HOSTS.has(u.hostname)||full.includes(prodFb.apiKey)||full.includes(prodFb.appId)||/projects\/pokechan-hub\b/.test(full)){seen.prod.push(req.method()+' '+full);return r.abort()}
    if(u.origin===PV_ENV.PREVIEW_API_URL){seen.api.push(req.method()+' '+u.pathname);return r.fulfill({status:200,headers:{'access-control-allow-origin':'*','content-type':'application/json'},body:JSON.stringify({notes:[],users:[],items:[],seasons:[],teams:[],ok:true})})}
    if(/gstatic\.com\/firebasejs\/.*firebase-app\.js/.test(full))return r.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:FB_APP});
    if(/gstatic\.com\/firebasejs\/.*firebase-auth\.js/.test(full))return r.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:FB_AUTH});
    seen.other.push(u.hostname);return r.abort()});
  const pg=await ctx.newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message+' '+String(e.stack).split('\n').slice(1,3).join(' ')));pg.on('console',m=>{if(/Content Security Policy/.test(m.text()))errs.push(m.text().slice(0,200))});
  /* 以前の手動の向き先変更（localStorage pccomm）が残っていても、本番へ向かないこと */
  await pg.addInitScript(p=>{try{localStorage.setItem('pccomm',p)}catch(e){}},PROD.api);
  for(const h of ['#/','#/tl','#/community','#/ai','#/search/ガブ','#/tier','#/news','#/season','#/account']){await pg.goto(BASE+h);await pg.waitForTimeout(700)}
  const cfg=await pg.evaluate(async()=>{await fbLoad();return{fb:globalThis.__fbCfg,api:COMM_API,ai:AI_API,hosts:AUTH_HOSTS}});
  ok(cfg.fb&&cfg.fb.projectId==='gamekids-preview'&&cfg.fb.apiKey===PV_ENV.PREVIEW_FIREBASE_API_KEY&&cfg.fb.appId===PV_ENV.PREVIEW_FIREBASE_APP_ID&&cfg.fb.authDomain==='gamekids-preview.firebaseapp.com','④ログインの部品に渡る設定は試し用 '+JSON.stringify(cfg.fb));
  ok(cfg.api===PV_ENV.PREVIEW_API_URL&&cfg.ai===PV_ENV.PREVIEW_API_URL,'④API の向き先は試し用（pccomm が本番を指していても使わない） '+cfg.api);
  ok(cfg.hosts.join()===['pokechan-hub-preview.pages.dev','preview.pokechan-hub-preview.pages.dev'].join()&&!cfg.hosts.includes('game-kids.app'),'④ログインの窓口をサイトの中に置けるアドレスは試し用だけ '+cfg.hosts);
  ok(seen.prod.length===0,'④本番の API・認証への通信が0件 '+seen.prod.join(' | '));
  ok(seen.api.length>0,'④試し用の API へは通信している（0件の確かめが空振りでない） '+seen.api.length+'件');
  ok(!seen.other.some(h=>/pokechan|game-kids|workers\.dev|firebaseapp\.com/.test(h)),'④ほかの自分の資源（試し用以外）へも出ていない '+[...new Set(seen.other)].join(','));
  ok(errs.length===0,'④ページのエラー・CSP の違反がない '+errs.slice(0,3).join(' | '));
  await b.close();srv.close()}
fs.rmSync(path.join(ROOT,'out/pv-none'),{recursive:true,force:true});
console.log(process.exitCode?'preview-isolation: NG':`preview-isolation: OK（${n}項目）`);
