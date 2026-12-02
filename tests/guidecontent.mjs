// G07：技の使いどころ・対策の文が、例外のある決まりを言い切らない（優先度・反動・吸収・とびひざげり・追加の効果・連続技・タイプ一致・範囲技・アンコール・みちづれ・やけど）
// 「上から一撃」は乱数の最低でも1回で倒せる相手だけ、前提を必ず添える
import {chromium} from 'playwright';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0,ng=0;const ok=(c,m)=>{n++;if(!c){ng++;console.log('NG '+m)}};
const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});
const pg=await (await b.newContext({locale:'ja-JP'})).newPage();const errs=[];pg.on('pageerror',e=>errs.push(e.message));
await pg.goto('file://'+path.join(ROOT,'dist/index.html')+'#/learn/move');await pg.waitForTimeout(900);
const R=await pg.evaluate(()=>{
  const byKey=k=>+Object.keys(MD).find(i=>MD[i][3]===k);
  const t=k=>{const id=byKey(k);return id?moveTips(id).join('\n'):null};
  const find=f=>{const id=Object.keys(MD).map(Number).find(f);return id?moveTips(id).join('\n'):null};
  return{prio:find(id=>{const i=mvInfo(id);return i&&i.pri>0&&i.cls!==2}),
    recoil:find(id=>MVE[id]&&MVE[id].rc),drain:find(id=>MVE[id]&&MVE[id].dr),crash:t('highjumpkick'),
    sure:find(id=>{const i=mvInfo(id);return i&&i.cls!==2&&MVE[id]&&MVE[id].t&&MVE[id].t.some(x=>x[2]>=100)}),
    multi:find(id=>/[0-9]〜[0-9]回/.test(MD[id][1]||'')),spread:find(id=>/ダブルでは/.test(MD[id][1]||'')),
    big:find(id=>{const i=mvInfo(id),e=MVE[id]||{};return i&&i.pow>=120&&!e.rc&&!(e.s&&e.s.some(x=>x[1]<0))&&!(i.acc&&i.acc<90)}),
    encore:t('encore'),db:t('destinybond'),burn:AIL_TIP.brn};
});
ok(R.prio&&/もっと高い優先度/.test(R.prio)&&/サイコフィールド/.test(R.prio),'優先度：高い優先度・サイコフィールド等の例外 '+R.prio);
ok(R.recoil&&/いしあたま/.test(R.recoil),'反動：いしあたま・マジックガードの例外');
ok(R.drain&&/ヘドロえき/.test(R.drain)&&/おおきなねっこ/.test(R.drain),'吸収：ヘドロえき・おおきなねっこ');
ok(R.crash&&/まもる/.test(R.crash)&&/効かない相手/.test(R.crash),'とびひざげり：外れたときだけでなく、防がれた・効かないときも自分にダメージ');
ok(R.sure&&/りんぷん/.test(R.sure)&&/ちからずく/.test(R.sure)&&!/確実に下げる/.test(R.sure),'追加の効果：100%でも例外あり（りんぷん・みがわり・ちからずく）、「確実」と言わない');
ok(R.multi&&/運しだい/.test(R.multi)&&/未確認/.test(R.multi),'連続技：回数は運しだい・確かめていないことは未確認と書く');
ok(R.spread&&/2匹以上に当たるとき/.test(R.spread)&&/下がらない/.test(R.spread),'範囲技：0.75倍は2匹以上に当たるときだけ');
ok(R.big&&/タイプ一致/.test(R.big),'威力の高い技：タイプ一致かどうかで変わる');
ok(R.encore&&/直前に使った技/.test(R.encore),'アンコール：固有の説明');
ok(R.db&&/道連れにならない/.test(R.db)&&/未確認/.test(R.db),'みちづれ：例外と、このゲームで未確認の決まり');
ok(/ほのおタイプ/.test(R.burn)&&/こんじょう/.test(R.burn)&&/からげんき/.test(R.burn),'やけど：ほのおタイプ・こんじょう・からげんきの例外');
/* 対策：「上から一撃」は乱数の最低で倒せる相手だけ。前提の文がある */
const C=await pg.evaluate(()=>{const out=[];for(const p of P.filter(p=>!p.mega).slice(0,40)){let c;try{c=monCounters(p)}catch(e){continue}
  out.push({no:p.no,ohko:c.ohko.map(r=>({sure:r.sure,fast:r.fast,my:r.my})),demoted:c.strong.filter(r=>r.fast&&r.my>=100&&!r.sure).length,premise:c.premise})}return out});
ok(C.length>=20,'対策を計算できた数 '+C.length);
ok(C.every(c=>c.ohko.every(r=>r.sure&&r.fast&&r.my>=100)),'「上から一撃」は、乱数の最低でも1回で倒せると確かめた相手だけ');
ok(C.every(c=>/見積もり/.test(c.premise||'')),'対策には前提（見積もり）を必ず添える');
console.log('（参考）乱数しだいで一撃のため「強く出られる」に入れた相手の数：'+C.reduce((a,c)=>a+c.demoted,0));
await pg.evaluate(()=>{location.hash='#/p/445/break'});await pg.waitForTimeout(1500);
ok(/見積もり/.test(await pg.textContent('#view')),'図鑑の対策タブに前提が出る');
ok(errs.length===0,'画面のエラー '+errs.join('|'));
await b.close();console.log(ng?'guidecontent: NG':'guidecontent: OK（'+n+'項目）');process.exit(ng?1:0);
