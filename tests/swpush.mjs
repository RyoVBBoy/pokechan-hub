// G04：Service Worker（dist/sw.js）の通知の受け取り。この端末でいまログインしている人の印と違う・ログアウト中なら、名前・本文を出さない
// sw.js を Node の vm で動かし、self・caches・showNotification をまねる。サーバーの印の作り（pushOwner）とページの印の作り（pushOwnerOf）も一致を確かめる
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0,bad=0;const ok=(c,m)=>{n++;if(!c){bad++;console.error('NG',m)}};
const code=fs.readFileSync(path.join(ROOT,'dist/sw.js'),'utf8');
const store=new Map();
const caches={open:async name=>({match:async k=>{const v=store.get(name+'|'+k);return v?{json:async()=>JSON.parse(v)}:undefined},put:async(k,r)=>store.set(name+'|'+k,await r.text()),addAll:async()=>{},keys:async()=>[]}),keys:async()=>[],delete:async()=>true};
const shown=[],L={};
const self={addEventListener:(t,f)=>L[t]=f,registration:{scope:'https://x/',showNotification:async(t,o)=>shown.push({t,...o})},clients:{claim:async()=>{}},skipWaiting:()=>{},location:{origin:'https://x'}};
vm.runInNewContext(code,{self,caches,URL,Response,fetch:async()=>({}),console});
const push=async m=>{let p;L.push({data:{json:()=>m,text:()=>JSON.stringify(m)},waitUntil:x=>p=x});await p;return shown[shown.length-1]};
const own=async uid=>{const h=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('gkpush|'+uid)));return Buffer.from(h).toString('base64url').slice(0,16)};
const A=await own('pa'),B=await own('pb');
const M={title:'ボブさんからメッセージ',body:'ひみつ',url:'#/messages/3',tag:'dm-3',o:A};
let s=await push(M);ok(s.t==='ボブさんからメッセージ'&&s.body==='ひみつ','印の記録がない（前の版のページだけ）の端末は前と同じに出す');
store.set('gk-push-owner|/__gk_push_owner',JSON.stringify({o:A}));
s=await push(M);ok(s.t==='ボブさんからメッセージ'&&s.body==='ひみつ'&&s.data.url==='#/messages/3','本人がログイン中なら中身を出す');
store.set('gk-push-owner|/__gk_push_owner',JSON.stringify({o:''}));
s=await push(M);ok(s.t==='Game Kid/s'&&!/ひみつ|ボブ/.test(s.t+s.body)&&s.data.url==='#/notif','ログアウト中（オフラインのログアウト・待っていた通知も）は名前・本文・行き先を出さない '+JSON.stringify(s));
store.set('gk-push-owner|/__gk_push_owner',JSON.stringify({o:B}));
s=await push(M);ok(s.t==='Game Kid/s'&&!/ひみつ/.test(s.body),'別の人がログイン中なら、前の人宛ての通知の中身を出さない');
s=await push({title:'お知らせ',body:'x'});ok(s.t==='お知らせ','印のない通知（前の版のサーバー）は前と同じ');
/* サーバーの印の作りと同じか（worker の pushOwner） */
const w=fs.readFileSync(path.join(ROOT,'worker/src/push.js'),'utf8'),pg=fs.readFileSync(path.join(ROOT,'src/js/35-push.js'),'utf8');
ok(/te\('gkpush\|'\+uid\)/.test(w)&&/'gkpush\|'\+uid/.test(pg)&&/slice\(0,16\)/.test(w),'サーバーとページで同じ印の作り');
console.log(bad?`swpush: NG（${bad}件）`:`swpush: OK（${n}項目）`);if(bad)process.exitCode=1;
