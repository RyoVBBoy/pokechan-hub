// ゲームのデータの添付（2026/12/01、多ゲームの段取り3）：形の確かめ・変えられない写し・メッセージ・ブロック・テスト用の2つ目のゲーム
import path from 'node:path';
import {makeD1} from './d1mock.mjs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
const PID='pokechan-test',SHOT=process.env.SHOT||'';
const enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...(await crypto.subtle.exportKey('jwk',kp.publicKey)),kid:'k1',use:'sig',alg:'RS256'};
const T0=Math.floor(Date.now()/1000);
const tok=async uid=>{const h=enc({alg:'RS256',kid:'k1',typ:'JWT'}),p=enc({iss:'https://securetoken.google.com/'+PID,aud:PID,sub:uid,iat:T0-10,exp:T0+3600,auth_time:T0-10,email:uid+'@example.com'});
  return h+'.'+p+'.'+Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url')};
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
const realFetch=globalThis.fetch;
globalThis.fetch=async u=>String(u).includes('securetoken@system.gserviceaccount.com')?new Response(JSON.stringify({keys:[jwk]})):new Response('',{status:404});
const w=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
const env={DB:makeD1(),FIREBASE_PROJECT_ID:PID,APP_TOKEN:'t',ADMIN_TOKEN:'admin-secret-123'};
let clock=Date.now()-6e4;const realNow=Date.now;Date.now=()=>clock;
const call=async(p,t,body)=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.1.0.1',origin:'null'};if(t)h.authorization='Bearer '+t;
  const r=await w.fetch(new Request('https://x.dev'+p,{method:body?'POST':'GET',headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
let n=0;const fail=m=>{console.error('NG',m);process.exitCode=1};const ok=(c,m)=>{n++;if(!c)fail(m)};

let ipN=0;
/* 管理用の合言葉の総当たり止め（同じ接続元で8回）に当たらないよう、呼ぶたびに接続元を変える */
const raw=async(p,{method='GET',body,auth,admin}={})=>{clock+=3e3;const h={'content-type':'application/json','cf-connecting-ip':'10.7.'+((++ipN>>8)&255)+'.'+(ipN&255),origin:'null'};
  if(auth)h.authorization='Bearer '+auth;if(admin)h['x-admin-token']=admin;
  const r=await w.fetch(new Request('https://x.dev'+p,{method,headers:h,body:body?JSON.stringify(body):undefined}),env,{waitUntil(){}});return[r.status,await r.json().catch(()=>({}))]};
const TK={};
for(const [id,h] of [['uA','alice'],['uB','bob'],['uC','carol']]){TK[h]=await tok(id);ok((await raw('/api/me',{method:'POST',auth:TK[h],body:{handle:h,name:h,bio:'',agree:true}}))[0]===200,'プロフィール '+h)}
const team={game:'pokechamp',kind:'team',v:1,data:{name:'ガブ軸',mons:[{no:445,set:{ab:'rough-skin',it:'choicescarf',mv:[89,200],sp:[2,32,0,0,0,32],up:1,dn:3}},{no:6}]}};
const post=async(body,who='alice')=>{clock+=16e3;return raw('/api/notes',{method:'POST',auth:TK[who],body})};
/* 1. 投稿に付けて、そのまま返る */
{const [s,j]=await post({body:'パーティを共有します',att:team});ok(s===200,'添付つきで投稿 '+JSON.stringify(j));
  const n=(await raw('/api/notes/'+j.id,{}))[1].note;ok(JSON.stringify(n.att)===JSON.stringify(team),'添付がそのまま返る '+JSON.stringify(n.att));
  const [s2,j2]=await post({body:'',att:team});ok(s2===200,'本文なしでも添付だけで投稿できる');
  clock+=3e3;await raw(`/api/notes/${j.id}/repost`,{method:'POST',auth:TK.bob,body:{on:true}});
  const tl=(await raw('/api/tl',{}))[1].notes;ok(tl.some(x=>x.rp&&x.id===j.id&&x.att&&x.att.kind==='team'),'リポストにも元の添付が出る')}
/* 2. 形の確かめ（だめなものは400） */
const bad=[['知らないゲーム',{...team,game:'efootball'}],['知らない種類',{...team,kind:'build'}],['知らない版',{...team,v:2}],['中身なし',{...team,data:{mons:[]}}],
  ['図鑑にない番号',{...team,data:{mons:[{no:99998}]}}],['番号が数でない',{...team,data:{mons:[{no:'445'}]}}],['能力ポイントの合計が66を超える',{...team,data:{mons:[{no:445,set:{sp:[32,32,32,0,0,0]}}]}}],
  ['配列',[1,2]],['文字',"x"],['__proto__ のゲーム',JSON.parse('{"game":"__proto__","kind":"team","v":1,"data":{}}')],['toString の種類',{...team,kind:'toString'}]];
for(const [lab,a] of bad){const [s]=await post({body:'x',att:a});ok(s===400,'だめな添付は断る：'+lab+'（'+s+'）')}
{const big={...team,data:{name:'x',mons:Array.from({length:6},()=>({no:445,set:{ab:'a'.repeat(30),it:'b'.repeat(30),mv:[1,2,3,4],sp:[11,11,11,11,11,11],up:1,dn:2}}))}};
  const [s,j]=await post({body:'大きい',att:big});ok(s===200||s===400,'大きさの上限で落ちない');
  const pad={...team,data:{name:'あ'.repeat(500),mons:team.data.mons}};const [s3,j3]=await post({body:'名前が長い',att:pad});
  ok(s3===200&&(await raw('/api/notes/'+j3.id,{}))[1].note.att.data.name.length<=20,'パーティの名前は20字まで')}
{const extra={...team,data:{...team.data,evil:'<script>',mons:[{no:445,set:{ab:'rough-skin',it:'choicescarf',mv:[89],sp:null},hack:1}]}};
  const [s,j]=await post({body:'余計なもの',att:extra});const a=(await raw('/api/notes/'+j.id,{}))[1].note.att;
  ok(s===200&&!JSON.stringify(a).includes('script')&&!JSON.stringify(a).includes('hack')&&a.data.mons[0].set.ab==='rough-skin','知らない項目は捨てる '+JSON.stringify(a))}
/* G07：合法性の共通の決まり（pcLegal）。決まりに反する育成は、黙って直さずに断る（2026/12/02、前は「おかしな特性の文字は捨てて受け付ける」だった＝期待値を変えた） */
{const T=set=>({...team,data:{name:'x',mons:[{no:445,set}]}});
  const ill=[['特性の欄におかしな文字',{ab:'<img src=x>'}],['ゲームにない特性',{ab:'levitate'}],['ゲームにない持ち物',{it:'choiceband'}],['ほかの種族のメガストーン',{it:'charizarditex'}],
    ['同じ技2つ',{mv:[89,89]}],['覚えない技（キノコのほうし）',{mv:[147]}],['HPを上げる性格',{up:0,dn:2}],['上がると下がるの片方だけ',{up:1,dn:-1}],['性格の値がおかしい',{up:9,dn:2}],['メガストーンなしでメガシンカ後の特性',{ab:'sand-force'}]];
  for(const [lab,set] of ill){const [st]=await post({body:'x',att:T(set)});ok(st===400,'決まりに反する育成は断る：'+lab+'（'+st+'）')}
  const fine=[['まだ決めていない育成',{mv:[89]}],['補正なしの性格',{up:3,dn:3,sp:[0,0,0,0,0,0]}],['正しいメガストーン',{it:'garchompite'}],['メガストーンとメガシンカ後の特性（メガシンカ前の特性は未決定として受ける）',{it:'garchompite',ab:'sand-force'}]];
  for(const [lab,set] of fine){const [st]=await post({body:'x',att:T(set)});ok(st===200,'決まりに合う（または未決定の）育成は受け付ける：'+lab+'（'+st+'）')}}
/* 3. メッセージ：添付だけで送れる・一覧の最後の文・ブロックでは中身を返さない */
/* 受け取る人が送る人をフォロー（フォローしていない人からはリクエストに入るため） */
await raw('/api/follow',{method:'POST',auth:TK.bob,body:{handle:'alice'}});await raw('/api/follow',{method:'POST',auth:TK.carol,body:{handle:'alice'}});
{const [s,j]=await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'bob',body:'',att:team}});ok(s===200&&j.msg.att&&j.msg.att.kind==='team','添付だけのメッセージ');
  const m=(await raw('/api/dm/with/alice',{auth:TK.bob}))[1].msgs.find(x=>x.id===j.msg.id);ok(m&&JSON.stringify(m.att)===JSON.stringify(team),'相手に添付が届く');
  const c=(await raw('/api/dm?kind=dm',{auth:TK.bob}))[1].convs[0];ok(c.last==='（ゲームのデータを送りました）','一覧の最後の文 '+c.last);
  ok((await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'bob',body:'x',att:{...team,v:9}}}))[0]===400,'メッセージでもだめな添付は断る');
  await raw('/api/me/relation',{method:'POST',auth:TK.bob,body:{handle:'alice',kind:'block'}});
  const m2=(await raw('/api/dm/with/alice',{auth:TK.bob}))[1].msgs.find(x=>x.id===j.msg.id);ok(m2&&m2.hid&&!m2.att,'ブロックの関係では添付も送らない');
  await raw('/api/me/relation',{method:'POST',auth:TK.bob,body:{handle:'alice',kind:'none'}})}
/* 4. テスト用の2つ目のゲーム（GK_TEST_GAME）：共通の部品がポケモンに結びついていないか */
{const tg={game:'testgame',kind:'card',v:1,data:{id:'abc123'}};
  ok((await post({body:'テストゲーム',game:'testgame',att:tg}))[0]===400,'テスト用のゲームは、ふだんは受けない');
  env.GK_TEST_GAME='1';
  const [s,j]=await post({body:'テストゲームの投稿',game:'testgame',att:tg});ok(s===200,'テスト用のゲームを有効にすると投稿できる '+JSON.stringify(j));
  ok((await post({body:'ずれ',game:'pokechamp',att:tg}))[0]===400,'ゲームの違う添付は断る');
  ok((await post({body:'共通',game:'',att:tg}))[0]===200,'共通の投稿にはどのゲームの添付も付けられる');
  const pc=(await raw('/api/tl?game=pokechamp',{}))[1].notes,t2=(await raw('/api/tl?game=testgame',{}))[1].notes;
  ok(!pc.some(x=>x.game==='testgame')&&t2.length>0&&t2.every(x=>x.game==='testgame'),'ゲームごとのタイムラインは混ざらない');
  const d=await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'carol',body:'',att:tg}});ok(d[0]===200&&d[1].msg.att.game==='testgame','メッセージは共通（どのゲームの添付も）');
  delete env.GK_TEST_GAME}
/* 5. 1匹の育成・比較・ダメージ計算の結果（2026/12/02） */
{const mon={no:445,set:{ab:'rough-skin',it:'choicescarf',mv:[89,200],sp:[2,32,0,0,0,32],up:1,dn:3}};
  const calc={a:mon,d:{no:149},mv:89,fmt:'single',res:{lo:61.2,hi:72.4,ko:'確定2発'}};
  for(const [lab,att] of [['育成',{game:'pokechamp',kind:'build',v:1,data:{mon}}],['比較',{game:'pokechamp',kind:'cmp',v:1,data:{a:445,b:149}}],['計算',{game:'pokechamp',kind:'calc',v:1,data:calc}]]){
    const [s,j]=await post({body:lab+'を共有',att});ok(s===200,lab+'を付けて投稿');
    const got=(await raw('/api/notes/'+j.id,{}))[1].note.att;ok(got&&got.kind===att.kind&&got.v===1,lab+'がそのまま返る '+JSON.stringify(got))}
  const g=(await raw('/api/tl',{}))[1].notes.find(x=>x.att&&x.att.kind==='calc').att.data;
  ok(g.res.lo===61.2&&g.res.hi===72.4&&g.res.ko==='確定2発'&&g.mv===89&&g.fmt==='single','計算の結果の写し（送った時点の数）');
  const bad=[['計算：最小が最大より大きい',{kind:'calc',data:{...calc,res:{lo:80,hi:20}}}],['計算：技なし',{kind:'calc',data:{...calc,mv:'89'}}],['計算：受ける側なし',{kind:'calc',data:{...calc,d:null}}],
    ['計算：％が数でない',{kind:'calc',data:{...calc,res:{lo:'a',hi:2}}}],['比較：図鑑にない',{kind:'cmp',data:{a:445,b:99999}}],['比較：番号が文字',{kind:'cmp',data:{a:'445',b:149}}],
    ['育成：1つ33の能力ポイント',{kind:'build',data:{mon:{no:445,set:{sp:[33,0,0,0,0,0]}}}}],['育成：中身なし',{kind:'build',data:{}}]];
  for(const [lab,x] of bad){const [s]=await post({body:'x',att:{game:'pokechamp',v:1,...x}});ok(s===400,'だめな添付は断る：'+lab+'（'+s+'）')}
  const [s2,j2]=await post({body:'計算のずれ',att:{game:'pokechamp',kind:'calc',v:1,data:{...calc,fmt:'triple',res:{lo:1.23456,hi:2.98765,ko:'x'.repeat(100)}}}});
  const c2=(await raw('/api/notes/'+j2.id,{}))[1].note.att.data;ok(c2.fmt==='single'&&c2.res.lo===1.2&&c2.res.hi===3&&c2.res.ko.length<=40,'知らない形式はシングル、数は小数1けた、言葉は40字まで '+JSON.stringify(c2.res))}
/* 6. 最終点検の残り4件のうち添付の3つ（2026/12/02、PR #33 続き）：再現してから直した。
   6a 性格：正しい中立は (-1,-1)。(0,0) はHPの番号なので違反。昔の「同じ能力を上げ下げ」(u,u) は中立として読み、(-1,-1) に直して保存する */
{const T=set=>({...team,data:{name:'x',mons:[{no:445,set}]}});
  const ill=[['HPの番号どうし（0,0）',{up:0,dn:0}],['上がる側だけHP（0,-1）',{up:0,dn:-1}],['下がる側だけHP（-1,0）',{up:-1,dn:0}],['下がる側がHP（2,0）',{up:2,dn:0}],
    ['範囲の外（6,6）',{up:6,dn:6}],['範囲の外（-2,-2）',{up:-2,dn:-2}],['文字の番号（"3","3"）',{up:'3',dn:'3'}],['小数（2.5,2.5）',{up:2.5,dn:2.5}],['null と HP（null,0）',{up:null,dn:0}]];
  for(const [lab,set] of ill){const [st]=await post({body:'x',att:T(set)});ok(st===400,'6a 性格が正しくないものは断る：'+lab+'（'+st+'）')}
  const neutral=async(lab,set)=>{const [st,j]=await post({body:'x',att:T(set)});ok(st===200,'6a 中立の性格は受け付ける：'+lab+'（'+st+'）');
    if(st===200){const g=(await raw('/api/notes/'+j.id,{}))[1].note.att.data.mons[0].set;ok(g.up===-1&&g.dn===-1,'6a 中立は (-1,-1) の形で保存する：'+lab+' → '+g.up+','+g.dn)}};
  await neutral('正しい形（-1,-1）',{up:-1,dn:-1});await neutral('性格の欄なし',{mv:[89]});await neutral('前の形（3,3）',{up:3,dn:3});await neutral('前の形（1,1）',{up:1,dn:1});await neutral('前の形（5,5）',{up:5,dn:5});
  const [s,j]=await post({body:'x',att:T({up:1,dn:3})});const g=(await raw('/api/notes/'+j.id,{}))[1].note.att.data.mons[0].set;ok(s===200&&g.up===1&&g.dn===3,'6a 補正のある性格はそのまま（いじっぱり 1,3）')}
/* 6b 計算の写し：版ごとに中身をそろえて確かめる。版2＝全部そろった写しだけ／版1＝前の形（条件なし）だけ（版1に版2の項目が混ざったものは断る） */
{const mon=(no,it)=>({no,form:null,set:{ab:'rough-skin',it:it||'choicescarf',mv:[89,200],sp:[2,32,0,0,0,32],up:1,dn:3},stg:{atk:0,def:0,spa:0,spd:0,spe:0}});
  const c2=()=>({crit:false,spread:false,burn:false,screen:false,weather:'',aHP:100,dHP:100,dSt:'',aSt:'',cond:false,cnt:0,hits:0,protean:true,disgOff:false});
  const v2=()=>({a:mon(445),d:{...mon(149),set:{ab:'inner-focus',it:null,mv:[],sp:null,up:-1,dn:-1}},mv:89,fmt:'single',c:c2(),res:{lo:61.2,hi:72.4,ko:'確定2発'},prov:{js:'app.0123456789ab',at:1764700000000}});
  const A=d=>({game:'pokechamp',kind:'calc',v:2,data:d});
  {const [s,j]=await post({body:'版2',att:A(v2())});ok(s===200,'6b 全部そろった版2は受け付ける '+JSON.stringify(j));
    if(s===200){const a=(await raw('/api/notes/'+j.id,{}))[1].note.att;ok(a.v===2&&Object.keys(a.data.c).length===14&&a.data.a.stg.atk===0&&a.data.d.stg.spe===0&&a.data.prov.js==='app.0123456789ab'&&a.data.prov.at===1764700000000&&a.data.a.form===null,'6b 版2は条件・ランク・出どころがそのまま返る '+JSON.stringify(a.data).slice(0,200))}}
  const mal=[['c がない',d=>{delete d.c}],['c が null',d=>{d.c=null}],['c が配列',d=>{d.c=[]}],['c が文字',d=>{d.c='x'}],['c が空',d=>{d.c={}}],
    ['a.stg がない',d=>{delete d.a.stg}],['d.stg がない',d=>{delete d.d.stg}],['stg が空',d=>{d.a.stg={}}],['stg の spe がない',d=>{delete d.d.stg.spe}],['stg の値が文字',d=>{d.a.stg.atk='1'}],['stg が小数',d=>{d.a.stg.def=1.5}],
    ['a.form のキーがない',d=>{delete d.a.form}],['d.form のキーがない',d=>{delete d.d.form}],['prov がない',d=>{delete d.prov}],['prov が null',d=>{d.prov=null}],['prov.js が知らない形',d=>{d.prov.js='evil'}],['prov.js がない',d=>{delete d.prov.js}],['prov.at が0',d=>{d.prov.at=0}],['prov.at が文字',d=>{d.prov.at='1'}],['prov.at が小数',d=>{d.prov.at=1.5}],
    ['天気が知らない値',d=>{d.c.weather='hail'}],['aHP が0',d=>{d.c.aHP=0}],['crit が文字',d=>{d.c.crit='yes'}],['hits が11',d=>{d.c.hits=11}]]
    .concat(['crit','spread','burn','screen','weather','aHP','dHP','dSt','aSt','cond','cnt','hits','protean','disgOff'].map(k=>['c の '+k+' がない',d=>{delete d.c[k]}]));
  /* 実際の入口：版2と名乗りながら c・stg・prov を全部省いた写し（前は「版2の項目がない＝版1の形」として通っていた） */
  mal.push(['c・stg・prov を全部省く（版1の形で v=2）',d=>{delete d.c;delete d.prov;delete d.a.stg;delete d.d.stg;delete d.a.form;delete d.d.form}],['c だけ省く（stg・prov はある）',d=>{delete d.c}],['stg・prov・c を省き form だけ',d=>{delete d.c;delete d.prov;delete d.a.stg;delete d.d.stg}]);
  for(const [lab,f] of mal){const d=v2();f(d);const [st]=await post({body:'x',att:A(d)});ok(st===400,'6b 版2が不完全・おかしいものは断る：'+lab+'（'+st+'）')}
  /* 前の版（版1）：条件なし。前と同じに受け付ける。版1に版2だけの項目が付いたものは、どちらか分からないので断る */
  const old=()=>({a:{no:445,set:{ab:'rough-skin',it:'choicescarf',mv:[89,200],sp:[2,32,0,0,0,32],up:1,dn:3}},d:{no:149},mv:89,fmt:'single',res:{lo:61.2,hi:72.4,ko:'確定2発'}});
  {const [s,j]=await post({body:'版1',att:{game:'pokechamp',kind:'calc',v:1,data:old()}});ok(s===200,'6b 前の版（版1）は今までどおり受け付ける '+JSON.stringify(j));
    if(s===200){const a=(await raw('/api/notes/'+j.id,{}))[1].note.att;ok(a.v===1&&a.data.c===undefined&&a.data.prov===undefined&&a.data.a.stg===undefined&&a.data.res.ko==='確定2発','6b 版1に条件は足さない（足りない条件は開く側がはっきり書く）')}}
  for(const [lab,f] of [['版1に c',d=>{d.c=c2()}],['版1に prov',d=>{d.prov={js:'',at:1}}],['版1に stg',d=>{d.a.stg={atk:0,def:0,spa:0,spd:0,spe:0}}],['版1に form',d=>{d.a.form=null}]]){const d=old();f(d);const [st]=await post({body:'x',att:{game:'pokechamp',kind:'calc',v:1,data:d}});ok(st===400,'6b 版1に版2の項目が混ざったものは断る：'+lab+'（'+st+'）')}
  /* メッセージ（DM）でも同じ決まり */
  {const d=v2();delete d.c;ok((await raw('/api/dm/send',{method:'POST',auth:TK.alice,body:{to:'bob',body:'',att:A(d)}}))[0]===400,'6b メッセージでも不完全な版2は断る')}}
/* 6c パーティの添付：存在しない種族・形のおかしい匹を黙って消して残りを受け付けない（新しい添付）。前に保存した添付は変えずに読める */
{const T=mons=>({...team,data:{name:'x',mons}});
  const bad=[['有効＋存在しない番号',[{no:445},{no:99998}]],['存在しない番号＋有効',[{no:99998},{no:445}]],['有効＋null',[{no:445},null]],['有効＋文字',[{no:445},'6']],['有効＋番号が文字',[{no:445},{no:'6'}]],
    ['有効＋番号が小数',[{no:445},{no:6.5}]],['有効＋番号が0',[{no:445},{no:0}]],['7匹',Array.from({length:7},()=>({no:445}))],['有効＋配列',[{no:445},[6]]]];
  for(const [lab,m] of bad){const [st]=await post({body:'x',att:T(m)});ok(st===400,'6c 組み合わせを変えてしまう添付は断る：'+lab+'（'+st+'）')}
  const fine=[['1匹だけ',[{no:445}]],['まだ決めていない育成を含む2匹',[{no:445,set:{mv:[89]}},{no:6}]],['set が空の匹',[{no:445,set:{}},{no:6}]],['6匹',[445,6,149,3,9,25].map(no=>({no}))]];
  for(const [lab,m] of fine){const [st,j]=await post({body:'x',att:T(m)});ok(st===200,'6c 未完成のパーティは受け付ける：'+lab+'（'+st+'）');
    if(st===200)ok((await raw('/api/notes/'+j.id,{}))[1].note.att.data.mons.length===m.length,'6c 匹数はそのまま：'+lab)}
  ok((await post({body:'x',att:{game:'pokechamp',kind:'build',v:1,data:{mon:{no:99998}}}}))[0]===400,'6c 1匹の育成も、存在しない種族は断る');
  {const [s,j]=await post({body:'前の形',att:team});const old=JSON.stringify({game:'pokechamp',kind:'team',v:1,data:{name:'前',mons:[{no:445},{no:99998}]}});
    await env.DB.prepare('UPDATE notes SET att=? WHERE id=?').bind(old,j.id).run();
    const g=(await raw('/api/notes/'+j.id,{}))[1].note.att;ok(s===200&&JSON.stringify(g)===old,'6c 前に保存した添付は、存在しない種族が入っていても変えずに読める '+JSON.stringify(g))}}
console.log(process.exitCode?'attach: NG':`attach: OK（${n}項目）`);
