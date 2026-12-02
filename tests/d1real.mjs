// G02・G03・G05：D1 互換の実行環境（Miniflare＝Cloudflare の workerd と D1 の実装）で、同時に送ったときに上限・1回の保存が守られるか。
// 本番の Cloudflare D1 そのものではない（同じ作りの手元の実装）。Miniflare は npm audit の指摘があるので package.json に入れない：
//   mkdir -p /tmp/mf && (cd /tmp/mf && npm init -y && npm i miniflare@4.20260730.0)
//   python3 worker/build.py && MINIFLARE_DIR=/tmp/mf node tests/d1real.mjs
// 入っていなければ「未実行」と書いて失敗で終える（合格にしない）。AI の会社にはつながない（outboundService でまねる）
import {createRequire} from 'node:module';
import path from 'node:path';
import {ROOT,PID,makeSigner} from './ai-helpers.mjs';
const dir=process.env.MINIFLARE_DIR;let Miniflare;
try{Miniflare=createRequire(path.join(dir||'/nonexistent','index.js'))('miniflare').Miniflare}catch(e){console.error('d1real: 未実行（MINIFLARE_DIR に miniflare がありません）');process.exit(1)}
const S=await makeSigner();let n=0,bad=0;const ok=(c,m,i)=>{n++;if(!c){bad++;console.error('NG',m,i!==undefined?JSON.stringify(i).slice(0,300):'')}};
let aiCalls=0;
const mkMf=extra=>new Miniflare({modules:true,scriptPath:path.join(ROOT,'worker/dist/worker.js'),compatibilityDate:'2025-06-01',d1Databases:['DB'],
  bindings:{FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123',GEMINI_API_KEY:'test-key',GEMINI_MODEL:'gemini-2.5-flash',
    EXT_AI_CONTRACT_OK:'1',EXT_AI_OPP:'1',EXT_AI_OPP_USER:'5',EXT_AI_OPP_TRIES:'100',EXT_AI_OPP_GLOBAL:'1000',EXT_AI_DAY_CALLS:'100000',EXT_AI_MONTH_CALLS:'100000',EXT_AI_CONCURRENCY:'100',...extra},
  outboundService:async req=>{const u=req.url;
    if(u.includes('securetoken@system.gserviceaccount.com'))return new Response(JSON.stringify({keys:[S.jwk]}),{headers:{'content-type':'application/json'}});
    if(u.includes('/models?'))return new Response(JSON.stringify({models:[{name:'models/gemini-2.5-flash',supportedGenerationMethods:['generateContent']}]}));
    if(u.includes(':generateContent')){aiCalls++;await new Promise(r=>setTimeout(r,40));return new Response(JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({opponent:[{name:'ガブリアス',types:['ドラゴン','じめん'],confidence:.9}]})}]}}]}))}
    return new Response('',{status:404})}});
/* 1つ目：2秒に1件の決まりを止めて（DM_RATE_MS=0）、20人の上限だけを見る。2つ目：ふだんの決まり（2秒に1件）を見る */
let mf=mkMf({DM_RATE_MS:'0'});
const toks=new Map();const tok=async u=>{if(!toks.has(u))toks.set(u,await S.sign(u));return toks.get(u)};
let ip=0;
const call=async(p,{method='GET',uid,body,raw,ct}={})=>{const h={'content-type':ct||'application/json','cf-connecting-ip':'10.20.'+((++ip>>8)&255)+'.'+(ip&255),origin:'null'};if(uid)h.authorization='Bearer '+await tok(uid);
  const r=await mf.dispatchFetch('https://w.example'+p,{method,headers:h,body:raw||(body?JSON.stringify(body):undefined)});return[r.status,await r.json().catch(()=>({}))]};
let db=await mf.getD1Database('DB');
const c1=async q=>(await db.prepare(q).first()).c;
const names=['snd',...Array.from({length:25},(_,i)=>'rc'+i),'pty','ai1','dup'];
for(const h of names){const r=await call('/api/me',{method:'POST',uid:'u_'+h,body:{handle:h,name:h,bio:'',agree:true}});ok(r[0]===200,'プロフィール '+h,r)}
/* 1. G03 知らない人への最初のメッセージ：25人に同時に送っても、通るのは20人だけ */
const rs=await Promise.all(Array.from({length:25},(_,i)=>call('/api/dm/send',{method:'POST',uid:'u_snd',body:{to:'rc'+i,body:'はじめまして'+i}})));
const okN=rs.filter(r=>r[0]===200).length;
ok(okN===20&&rs.filter(r=>r[0]===429).length===5,'G03 同時の25人のうち、通るのは20人（D1 互換） '+rs.map(r=>r[0]).join(','));
ok(await c1(`SELECT COUNT(*) AS c FROM dm_convs WHERE owner='u_snd'`)===20,'G03 断った分の会話を残さない '+await c1(`SELECT COUNT(*) AS c FROM dm_convs WHERE owner='u_snd'`));
ok(await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE uid='u_snd'`)===20,'G03 断った分のメッセージを残さない');
/* 2. G03 同じ送信番号（cid）を同時に10回：保存は1件 */
const cid='cid-same-xxxxxxxxxxxx';
const d=await Promise.all(Array.from({length:10},()=>call('/api/dm/send',{method:'POST',uid:'u_dup',body:{to:'rc0',body:'1回だけ',cid}})));
ok(d.every(r=>r[0]===200||r[0]===429||r[0]===409)&&await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE uid='u_dup' AND cid='${cid}'`)===1,'G03 同じ送信番号の同時10回でも保存は1件 '+d.map(r=>r[0]).join(','));
/* 3. G02 パーティ：同じ版から同時に10回保存 → 入るのは1回だけ */
const L=no=>({cur:0,list:[{name:'',team:[{no}],at:1},{name:'',team:[],at:0},{name:'',team:[],at:0}]});
ok((await call('/api/me/teams',{method:'POST',uid:'u_pty',body:{teams:L(1),updated_at:1000,base:0}}))[0]===200,'最初の保存');
const ps=await Promise.all(Array.from({length:10},(_,i)=>call('/api/me/teams',{method:'POST',uid:'u_pty',body:{teams:L(100+i),updated_at:2000+i,base:1000}})));
ok(ps.filter(r=>r[0]===200).length===1&&ps.filter(r=>r[0]===409).length===9,'G02 同じ版からの同時10回のうち、入るのは1回（D1 互換） '+ps.map(r=>r[0]).join(','));
/* 4. G05 外部 AI：同時に20回読ませても、1人の1日の上限5回だけ AI に送る */
const JPG=new Uint8Array([0xFF,0xD8,0xFF,0xE0,...Array(300).fill(7)]);
aiCalls=0;
const ar=await Promise.all(Array.from({length:20},()=>call('/api/opp-read',{method:'POST',uid:'u_ai1',raw:JPG,ct:'image/jpeg'})));
ok(ar.filter(r=>r[0]===200).length===5&&aiCalls===5,'G05 同時の20回のうち、AI に送るのは5回（D1 互換） '+ar.map(r=>r[0]).join(',')+' calls='+aiCalls);
/* 5. G03 2秒に1件：ふだんの決まりで、同じ人が同時に10件送っても通るのは1件（前の作りでは数える段を複数が通った） */
await mf.dispose();mf=mkMf({});db=await mf.getD1Database('DB');toks.clear();
for(const h of['rat','rb0','rb1','rb2','rb3','rb4','rb5','rb6','rb7','rb8','rb9'])await call('/api/me',{method:'POST',uid:'u_'+h,body:{handle:h,name:h,bio:'',agree:true}});
for(let i=0;i<10;i++)await call('/api/follow',{method:'POST',uid:'u_rb'+i,body:{handle:'rat'}});
const rr=await Promise.all(Array.from({length:10},(_,i)=>call('/api/dm/send',{method:'POST',uid:'u_rat',body:{to:'rb'+i,body:'こんにちは'+i}})));
ok(rr.filter(r=>r[0]===200).length===1&&await c1(`SELECT COUNT(*) AS c FROM dm_msgs WHERE uid='u_rat'`)===1,'G03 同時の10件のうち通るのは1件（2秒に1件、D1 互換） '+rr.map(r=>r[0]).join(','));
/* 6. G08 対戦の記録の1日200件：残り3件のところへ同時に10件 → 3件だけ入る（D1 互換） */
await call('/api/me',{method:'POST',uid:'u_btl',body:{handle:'btl',name:'btl',bio:'',agree:true}});
await call('/api/battles',{uid:'u_btl'});
for(let i=0;i<197;i++)await db.prepare(`INSERT INTO battles(uid,fmt,result,my,opp,my_sel,opp_sel,opp_info,created_at) VALUES('u_btl','single','win','[]','[1]','[]','[]','{}',?)`).bind(Date.now()).run();
const br=await Promise.all(Array.from({length:10},(_,i)=>call('/api/battles',{method:'POST',uid:'u_btl',body:{fmt:'single',result:'win',opp:[445+i],my:[1],opp_sel:[],my_sel:[]}})));
ok(br.filter(r=>r[0]===200).length===3&&await c1(`SELECT COUNT(*) AS c FROM battles WHERE uid='u_btl'`)===200,'G08 同時の10件のうち3件だけ（1日200件、D1 互換） '+br.map(r=>r[0]).join(','));
await mf.dispose();
console.log(bad?`d1real: NG（${bad}件）`:`d1real: OK（${n}項目・Miniflare の D1。本番の D1 そのものではない）`);process.exit(bad?1:0);
