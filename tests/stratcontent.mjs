// G07（T31）：技の使いどころ・対策の文が、ゲームの決まりに合い、例外と見積もりであることを書いている
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const URL0='file://'+path.join(ROOT,'dist/index.html');
let ng=0,n=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto(URL0+'#/learn');await pg.waitForTimeout(900);
const T=await pg.evaluate(()=>{
  const id=k=>+Object.keys(MD).find(i=>MD[i][3]===k);
  const tip=k=>{const i=id(k);return i?moveTips(i).join(' '):null};
  return{encore:tip('encore'),db:tip('destinybond'),hjk:tip('highjumpkick'),eq:tip('earthquake'),
    sneak:tip('aquajet'),wow:tip('willowisp'),cc:tip('closecombat'),dm:tip('dracometeor'),bb:tip('bulletseed'),
    sfk:tip('stoneedge'),ebelt:tip('focusblast')}});
ok(T.encore&&/直前に使った技/.test(T.encore),'アンコール：直前の技に縛ると書く '+T.encore);
ok(T.db&&/反動・状態異常・天気/.test(T.db),'みちづれ：相手の攻撃以外で倒れたときは道連れにならないと書く '+T.db);
ok(T.hjk&&/まもる/.test(T.hjk)&&/効かない相手/.test(T.hjk),'とびひざげり：外れ・まもる・無効でも自分が受けると書く '+T.hjk);
ok(T.eq&&/0\.75倍/.test(T.eq)&&/1匹しか残っていない/.test(T.eq),'じしん：範囲技は2匹以上に当たるときだけ0.75倍 '+T.eq);
ok(T.sneak&&!/必ず先に/.test(T.sneak),'先制技：必ず先に動けるとは言い切らない '+T.sneak);
ok(T.wow&&/ほのおタイプ/.test(T.wow),'おにび：ほのおタイプにはやけどが効かない例外を書く '+T.wow);
ok(T.cc&&/当たったとき/.test(T.cc),'インファイト：能力が下がるのは当たったとき '+T.cc);
ok(T.dm&&/だんだん弱く/.test(T.dm),'りゅうせいぐん：続けて使うと弱くなる '+T.dm);
ok(T.bb&&/タスキ/.test(T.bb)&&/満タン/.test(T.bb),'連続技：タスキ・がんじょうは満タンの1回だけ '+T.bb);
ok(T.sfk&&/必ずではない/.test(T.sfk),'急所に当たりやすい：必ずではない '+T.sfk);
/* 対策：一撃は乱数の最低でも倒せるときだけ・見積もりの前提を書く */
const C=await pg.evaluate(()=>{const p=P.find(x=>x.n==='カイリュー')||P[0];const c=monCounters(p);return{premise:c.premise,ohkoSure:c.ohko.every(r=>r.sure),n:c.ohko.length}});
ok(/見積もり/.test(C.premise||''),'対策：1対1の見積もりで、必ずそうなるとは限らないと書く');
ok(C.ohkoSure,'対策：「上から一撃」は乱数の最低でも1回で倒せる相手だけ');
const html=await pg.evaluate(()=>{const p=P.find(x=>x.n==='カイリュー')||P[0];return breakHTML(p)});
ok(/いちばん低いとき/.test(html)&&/見積もり/.test(html),'崩し方の画面にも、一撃の条件と見積もりの前提が出る');
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();console.log(ng?'stratcontent: NG':'stratcontent: OK（'+n+'項目）');process.exit(ng?1:0);
