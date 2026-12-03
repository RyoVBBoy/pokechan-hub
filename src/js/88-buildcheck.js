/* ===================== ビルドの意味検証と筋の通し方（2026/12/03 M-D 監査） =====================
   型の生成（chooseSet・monGuide の役ごとの型・mvpSet・buildSet/liveFit）は、特性・持ち物・技・性格・能力ポイントを
   別々に選んでいた。そのため「どくぼうそうなのに どくどくだまが無い」「こだわり系なのに変化技」「メガシンカの姿なのに
   ふつうの持ち物の理由で選んだ振り方」のような、筋の通らない組み合わせが出ていた（docs/md-build-audit.md）。
   ここでは次の2つだけを持つ。
   ・bcCheck(b)：1つの型が筋の通った組み合わせかを、決まりごとの一覧で確かめる（エラー s=2・注意 s=1・メモ s=0）
   ・bcFix(b)  ：エラーを根本から直す（持ち物・特性・技・性格・能力ポイントを、決まりを満たす最小の変更で組み直す）
   出どころの区別（bcProv）：観測された完成ビルド／項目別の使用率からの再構成／理論上のビルド。
   使用率の割合を別々に組み合わせたものを「現在の確認済みビルド」とは呼ばない。
   型の形（b）：{no:姿の番号, ab:特性キー, item:持ち物キー|null, moves:[技の番号…（0＝まもる）], sp:[6], up, dn, fmt:'single'|'double', k:役}
   計算エンジン・技/特性/持ち物の表は既存のものをそのまま使う（新しい計算は作らない）。 */
const BC_PROV={
  observed:{k:'observed',t:'観測された完成ビルド',d:'1人が実際に登録した完成の型（出どころの確認が取れたもの）'},
  marginal:{k:'marginal',t:'項目別の使用率からの再構成',d:'特性・持ち物・技・性格を別々の使用率から組み合わせた型。実際に1人が使った組み合わせとは限りません'},
  theory:{k:'theory',t:'理論上のビルド',d:'当サイトが決まりごとと計算から組んだ提案。使用率や実績の裏付けはありません'}};
const BC_SRC_PROV={registered:'observed',top1:'observed',pokekit:'marginal',live:'marginal',usage:'marginal',topagg:'marginal',theory:'theory',role:'theory',arch:'theory'};
const bcProv=src=>BC_PROV[BC_SRC_PROV[src]||'theory'];
const bcKey=id=>id===0?'protect':(typeof MD!=='undefined'&&MD[id]&&MD[id][3])||'';
const bcIsAtk=id=>!!(id&&MV[id]);
/* 攻撃に使う能力：ボディプレスは防御、イカサマは相手の攻撃を使うので、攻撃・特攻の割り振りの根拠にならない */
const BC_NO_OFF=new Set(['bodypress','foulplay']);
const bcPhys=ids=>ids.filter(id=>MV[id]&&MV[id][4]===0&&!BC_NO_OFF.has(bcKey(id))).length;
const bcSpec=ids=>ids.filter(id=>MV[id]&&MV[id][4]===1).length;
const BC_CHOICE=['choiceband','choicespecs','choicescarf'];
const BC_HPMOVE=new Set(['eruption','waterspout','dragonenergy','flail','reversal']);
const BC_SETUP={swordsdance:['atk'],dragondance:['atk','spe'],bulkup:['atk'],bellydrum:['atk'],shiftgear:['atk','spe'],coil:['atk'],tidyup:['atk','spe'],curse:['atk'],noretreat:['atk','spa'],
  honeclaws:['atk'],howl:['atk'],nastyplot:['spa'],quiverdance:['spa','spe'],calmmind:['spa'],tailglow:['spa'],geomancy:['spa','spe'],shellsmash:['atk','spa','spe'],
  growth:['atk','spa'],workup:['atk','spa'],agility:['spe'],rockpolish:['spe'],autotomize:['spe'],victorydance:['atk','spe'],filletaway:['atk','spa','spe'],clangoroussoul:['atk','spa','spe']};
/* 持ち物を先に消費して発動する特性が見る「消費する持ち物」 */
const BC_CONSUME=new Set(['sitrusberry','focussash','whiteherb','mentalherb','electricseed','grassyseed','psychicseed','mistyseed','weaknesspolicy','redcard','ejectbutton','mirrorherb','adrenalineorb','cheriberry','chestoberry','pechaberry','rawstberry','aspearberry','leppaberry','oranberry','persimberry','lumberry']);
const BC_STATUS_ORB={toxicorb:'psn',flameorb:'brn'};
/* 特性が働くための条件（決まりを満たしていなければ、その特性は選ばない／条件を足す） */
function bcAbilityReq(ab,b,form){
  const mv=b.moves,atk=mv.filter(bcIsAtk),types=atk.map(id=>MV[id][1]),own=form.t||[];
  const has=k=>mv.some(id=>bcKey(id)===k);
  switch(ab){
    case 'toxic-boost':return b.item==='toxicorb'||has('toxic')?null:{c:'COND_ABILITY_UNMET',m:'どくぼうそうは、どく状態でないと働きません（どくどくだま等でどく状態にする必要があります）'};
    case 'guts':case 'quick-feet':case 'marvel-scale':return BC_STATUS_ORB[b.item]||has('toxic')||has('willowisp')||has('glare')||has('thunderwave')?null:{c:'COND_ABILITY_UNMET',m:`${ABN[ab]}は状態異常のときだけ働くのに、状態異常にする手段（かえんだま・どくどくだま等）がありません`,w:1};
    case 'unburden':return BC_CONSUME.has(b.item)?null:{c:'COND_ABILITY_UNMET',m:'かるわざは、持ち物を使い切ったあとに働きます。使い切る持ち物（オボンのみ・タスキ等）がありません'};
    case 'prankster':return mv.some(id=>id&&!bcIsAtk(id)&&bcKey(id)!=='protect')?null:{c:'ABILITY_UNUSED',m:'いたずらごころは変化技の先制に働きますが、変化技がありません'};
    case 'dragons-maw':return types.includes('ドラゴン')?null:{c:'ABILITY_UNUSED',m:'ドラゴンのあご（ドラゴン技1.5倍）なのに、ドラゴン技がありません'};
    case 'transistor':return types.includes('でんき')?null:{c:'ABILITY_UNUSED',m:'トランジスタ（でんき技の威力が上がる）なのに、でんき技がありません'};
    case 'adaptability':return atk.some(id=>own.includes(MV[id][1]))?null:{c:'ABILITY_UNUSED',m:'てきおうりょく（タイプ一致2倍）なのに、タイプ一致の攻撃技がありません'};
    case 'commander':return b.fmt==='double'?{c:'NEEDS_PARTNER',m:'コマンダーはヘイラッシャが場にいるときだけ働きます（ダブル。単体では働きません）',w:1}:{c:'FORMAT_ONLY_DOUBLES',m:'コマンダーはダブルでヘイラッシャが味方にいるときだけ働くので、シングルでは選びません'};
    case 'costar':return b.fmt==='double'?{c:'NEEDS_PARTNER',m:'きょうえんは味方の能力変化を写すので、味方がいるダブルでだけ働きます',w:1}:{c:'FORMAT_ONLY_DOUBLES',m:'きょうえんは味方がいるダブルでだけ働きます'};
    case 'gluttony':return /berry$/.test(b.item||'')?null:{c:'ABILITY_UNUSED',m:'くいしんぼうは、きのみを早く食べる特性なのに、きのみを持っていません',w:1};
    default:return null}}
/* 持ち物が働くための条件 */
function bcItemReq(b,form,abs){
  const it=b.item,mv=b.moves,atk=mv.filter(bcIsAtk),p=bcPhys(mv),s=bcSpec(mv),out=[];
  if(!it)return out;
  const nonAtk=mv.filter(id=>!bcIsAtk(id)||id===0);
  if(BC_CHOICE.includes(it)){
    const bad=mv.filter(id=>id===0||!bcIsAtk(id)&&!LF_CHOICE_OK.includes(bcKey(id)));
    if(bad.length)out.push({c:'CHOICE_STATUS_MOVE',m:`${ITEMN[it]}は1つの技に固定されるので、攻撃技以外（${bad.map(id=>id===0?'まもる':mName(id)).join('・')}）は入れません`});
    if(it==='choiceband'&&p===0)out.push({c:'CHOICE_STAT_MISMATCH',m:'こだわりハチマキは物理技にだけ効くのに、物理の攻撃技がありません'});
    if(it==='choicespecs'&&s===0)out.push({c:'CHOICE_STAT_MISMATCH',m:'こだわりメガネは特殊技にだけ効くのに、特殊の攻撃技がありません'})}
  if(it==='assaultvest'){const bad=mv.filter(id=>id===0||!bcIsAtk(id));if(bad.length)out.push({c:'AV_STATUS_MOVE',m:`とつげきチョッキは変化技（${bad.map(id=>id===0?'まもる':mName(id)).join('・')}）を使えなくします`})}
  if(it==='muscleband'&&p===0)out.push({c:'ITEM_NO_PURPOSE',m:'ちからのハチマキは物理技にだけ効くのに、物理の攻撃技がありません'});
  if(it==='wiseglasses'&&s===0)out.push({c:'ITEM_NO_PURPOSE',m:'ものしりメガネは特殊技にだけ効くのに、特殊の攻撃技がありません'});
  if(it==='lifeorb'&&!atk.length)out.push({c:'ITEM_NO_PURPOSE',m:'いのちのたまは攻撃技にだけ効くのに、攻撃技がありません'});
  if(it==='expertbelt'&&!atk.length)out.push({c:'ITEM_NO_PURPOSE',m:'たつじんのおびは攻撃技にだけ効きます'});
  const r=typeof lfReq==='function'?lfReq(it,form,abs):null;
  if(r&&!BC_CHOICE.includes(it)){
    const okMv=r.mv&&mv.some(id=>id&&r.mv({id,k:bcKey(id)}));
    const okAb=r.ab&&r.ab.some(a=>abs.has(a));
    const okFn=r.ok&&r.ok();
    if(!(r.ok?okFn:(okMv||okAb)))out.push({c:'ITEM_NO_PURPOSE',m:`${ITEMN[it]}を持つ理由になる技・特性がありません`})}
  if(BC_STATUS_ORB[it]){
    const own=form.t||[];
    if(it==='toxicorb'&&(own.includes('どく')||own.includes('はがね')))out.push({c:'ORB_IMMUNE_TYPE',m:'どく・はがねタイプはどく状態にならないので、どくどくだまは働きません'});
    if(it==='flameorb'&&own.includes('ほのお'))out.push({c:'ORB_IMMUNE_TYPE',m:'ほのおタイプはやけどしないので、かえんだまは働きません'});
    const synergy=['toxic-boost','guts','quick-feet','marvel-scale','poison-heal','magic-guard','flare-boost','toxic-chain'].some(a=>abs.has(a))||mv.some(id=>bcKey(id)==='facade');
    if(!synergy)out.push({c:'ORB_NO_SYNERGY',m:`${ITEMN[it]}は、状態異常で強くなる特性・技（どくぼうそう・こんじょう・からげんき等）が無いと自分が弱るだけです`})}
  if(it==='focussash'&&mv.length&&!atk.length&&!mv.some(id=>bcKey(id)==='protect'))out.push({c:'ITEM_NO_PURPOSE',m:'タスキは先に動けるポケモンでないと生きにくい（攻撃技が無い型には不向き）',w:1});
  if(it==='boosterenergy'&&!['protosynthesis','quark-drive'].some(a=>abs.has(a)))out.push({c:'ITEM_NO_PURPOSE',m:'ブーストエナジーは、こだいかっせい・クォークチャージの特性がないと使えません'});
  return out}
/* 1つの型を確かめる。戻り値 [{c:コード,s:2エラー|1注意|0メモ,m:文}]。b.form が姿の番号 */
function bcCheck(b,o){
  o=o||{};const R=[],add=(c,m,s)=>R.push({c,s:s===undefined?2:s,m});
  const form=byNo[b.form||b.no];if(!form)return[{c:'NO_FORM',s:2,m:'図鑑にない姿'}];
  const base=form.base?byNo[form.base]:form,mega=!!form.mega;
  const fmt=b.fmt||'single';b={...b,fmt};
  const mv=(b.moves||[]).filter(x=>x!==undefined&&x!==null);
  b.moves=mv;
  /* 参加できるか（M-D の公式一覧） */
  if(typeof mvpLegal==='function'){const lg=mvpLegal(base.no);if(lg.st==='illegal')add('SPECIES_ILLEGAL',`M-D の公式一覧に無い姿（${lg.why||''}）`);else if(lg.st==='unverified')add('SPECIES_UNVERIFIED',`M-D で使えるか未確認（${lg.why||''}）`,1)}
  /* 技：覚える・重複・数 */
  const ls=lsOf(base.no),lsd=LSD[base.no];
  mv.forEach(id=>{if(id===0){if(!(lsd&&lsd[0]))add('MOVE_NOT_LEARNED','まもるを覚えない')}else if(!ls.includes(id))add('MOVE_NOT_LEARNED',`${mName(id)}は覚えない`)});
  if(new Set(mv).size!==mv.length)add('DUP_MOVE','同じ技が2つある');
  if(!mv.length)add('NO_MOVES','技がない');
  if(mv.length>4)add('TOO_MANY_MOVES','技が5つ以上ある');
  /* 特性 */
  const allowed=mega?[form.ab]:(ABD[base.no]||[]).map(a=>a[0]);
  const stone=b.item&&isStone(b.item)?b.item:null;
  const stoneForm=stone?megaOf(base.no,stone):null;
  if(!allowed.includes(b.ab))add('ABILITY_NOT_AVAILABLE',`${ABN[b.ab]||b.ab}はこの姿の特性にない`);
  /* 持ち物：ゲームにある持ち物か、この姿のメガストーン */
  if(b.item){
    if(stone){
      if(!stoneForm)add('ITEM_STONE_FORM_MISMATCH',`${ITEMN[b.item]||b.item}はこのポケモンのメガストーンではない`);
      else if(mega&&stoneForm.no!==form.no)add('ITEM_STONE_FORM_MISMATCH',`${ITEMN[b.item]}はこのメガシンカの姿のストーンではない`);
      else{
        if(typeof mvpStoneSt==='function'&&mvpStoneSt(b.item,base.no)!=='ok')add('STONE_UNVERIFIED',`${ITEMN[b.item]}が M-D で使えるかは未確認`,1);
        if(!mega&&b.ab&&b.ab!==stoneForm.ab&&allowed.includes(b.ab))add('MEGA_AB_MISMATCH',`メガストーンを持つとメガシンカ後の特性（${ABN[stoneForm.ab]||stoneForm.ab}）になる。型の特性（${ABN[b.ab]||b.ab}）はメガシンカ前の特性`,1)}}
    else if(!CH_ITEMS.has(b.item))add('ITEM_ILLEGAL',`${ITEMN[b.item]||b.item}はゲームにない持ち物`);
    else if(mega)add('MEGA_NO_STONE','メガシンカの姿の型の持ち物がメガストーンでない');
    else if(typeof itemFor==='function'&&!itemFor(base.no,b.item))add('ITEM_ILLEGAL',`${ITEMN[b.item]}はこのポケモンに持たせられない`)}
  else if(mega)add('MEGA_NO_STONE','メガシンカの姿の型にメガストーンがない');
  /* 能力ポイントと性格 */
  const sp=b.sp;
  if(sp){
    if(!Array.isArray(sp)||sp.length!==6||sp.some(n=>!Number.isInteger(n)||n<0||n>32)||sp.reduce((a,c)=>a+c,0)>66)add('AP_BUDGET','能力ポイントが1つ32以下・合計66以下でない');
    const up=b.up??-1,dn=b.dn??-1;
    if((up===-1)!==(dn===-1)||up===dn&&up!==-1||up>5||dn>5||up===0||dn===0)add('NATURE_INVALID','性格の上がる・下がる能力が正しくない');
    const p=bcPhys(mv),s=bcSpec(mv);
    if(up===1&&p===0&&mv.some(id=>bcKey(id)!=='bodypress'))add('NATURE_BOOSTS_UNUSED_STAT','性格で攻撃を上げているのに、攻撃を使う技がない');
    if(up===3&&s===0)add('NATURE_BOOSTS_UNUSED_STAT','性格で特攻を上げているのに、特攻を使う技がない');
    if(dn===1&&p>0)add('NATURE_DROPS_USED_STAT','性格で攻撃を下げているのに、物理技を使う');
    if(dn===3&&s>0)add('NATURE_DROPS_USED_STAT','性格で特攻を下げているのに、特殊技を使う');
    if(sp&&sp[1]>2&&p===0&&!(mv.some(id=>bcKey(id)==='bodypress')))add('AP_ON_UNUSED_STAT',`攻撃に能力ポイント${sp[1]}を振っているのに、物理技がない`);
    if(sp&&sp[3]>2&&s===0)add('AP_ON_UNUSED_STAT',`特攻に能力ポイント${sp[3]}を振っているのに、特殊技がない`);
    if(sp&&sp[5]>2&&dn===5)add('SPEED_NATURE_AP_CONFLICT','素早さを下げる性格なのに素早さに能力ポイントを振っている');
    if(mv.some(id=>bcKey(id)==='trickroom')&&sp&&(sp[5]>2||up===5))add('TR_SETTER_SPEED','トリックルームを使うポケモンなのに素早さを伸ばしている',1);
    if(mv.some(id=>bcKey(id)==='bodypress')&&sp&&sp[2]<=2&&p+s===0)add('AP_ON_UNUSED_STAT','ボディプレスは防御で攻撃するのに、防御に能力ポイントがない',1)}
  /* 持ち物の理由 */
  const abs=new Set([b.ab].filter(Boolean));
  bcItemReq(b,form,abs).forEach(x=>add(x.c,x.m,x.w?1:2));
  /* 特性が働く条件 */
  const ar=b.ab?bcAbilityReq(b.ab,{...b,moves:mv},form):null;if(ar)add(ar.c,ar.m,ar.w?1:2);
  /* 積み技と攻撃の合い */
  mv.forEach(id=>{const st=BC_SETUP[bcKey(id)];if(!st)return;
    const useP=bcPhys(mv)>0||mv.some(i=>bcKey(i)==='bodypress'),useS=bcSpec(mv)>0;
    const usable=st.some(x=>x==='atk'?useP:x==='spa'?useS:x==='spe'?mv.some(bcIsAtk):false);
    if(!usable)add('SETUP_NO_BENEFIT',`${mName(id)}で上がる能力を使う攻撃技がない`)});
  /* HP で威力が変わる技と、自分のHPを減らす持ち物 */
  if(mv.some(id=>BC_HPMOVE.has(bcKey(id)))&&b.item==='lifeorb')add('HP_MOVE_SELF_DAMAGE','HPが多いほど強い技（ふんか・ドラゴンエナジー等）なのに、いのちのたまで毎回HPを減らす',1);
  /* ひんしになりやすい単独の弱点：メガシンカの姿の型の持ち物で変わる決まり */
  if(b.item==='choicescarf'&&b.ab==='slow-start')add('SLOW_START_SPEED','スロースタートは最初の5ターン素早さ半分。こだわりスカーフでもその間は遅いまま',1);
  if(b.ab==='slow-start'&&sp&&sp[5]>8)add('SLOW_START_SPEED','最初の5ターンは素早さが半分になる（素早さへの能力ポイントはその間活きない）',1);
  /* 計算に入っていない特性・持ち物（計算の結果を「確かめた」と言えない） */
  if(b.ab&&typeof CALC_UNIMPL!=='undefined'&&CALC_UNIMPL.includes(b.ab))add('ENGINE_UNMODELED_ABILITY',`${ABN[b.ab]||b.ab}は当サイトの計算に入っていない（この型の強さは確かめていない）`,0);
  if(b.item&&typeof CALC_UNIMPL_IT!=='undefined'&&CALC_UNIMPL_IT.includes(b.item))add('ENGINE_UNMODELED_ITEM',`${ITEMN[b.item]||b.item}は当サイトの計算に入っていない（この型の強さは確かめていない）`,0);
  return R}
const bcErrors=b=>bcCheck(b).filter(x=>x.s===2);
/* ---------- 筋の通し方（bcFix）：エラーを、決まりを満たす最小の変更で直す ---------- */
const BC_DOUBLES_ONLY=['commander','costar'];
/* 能力ポイントの余りを、使う能力のどれにも当たらない所（HP→防御→特防）へ移す */
function bcSpill(sp,from){
  let extra=sp[from]-2;if(extra<=0)return;sp[from]=2;
  for(const i of [0,2,4]){const room=32-sp[i];const t=Math.min(room,extra);sp[i]+=t;extra-=t;if(extra<=0)break}}
/* 攻撃技の見立て：どの能力で攻撃するか（ボディプレス・イカサマは数えない）と、使う能力の主な方 */
function bcMain(form,mv){
  const p=bcPhys(mv),s=bcSpec(mv);
  if(p>s)return 1;if(s>p)return 3;
  return form.s[1]>=form.s[3]?1:3}
/* 性格・能力ポイントを、実際に使う技に合わせる（前の値が筋の通っている間は変えない） */
function bcFixNature(b,form,fixes){
  const mv=b.moves,p=bcPhys(mv),s=bcSpec(mv);
  let sp=b.sp?b.sp.slice():null,up=b.up??-1,dn=b.dn??-1;
  const before=JSON.stringify([sp,up,dn]);
  const main=bcMain(form,mv);
  const badUp=(up===1&&p===0)||(up===3&&s===0);
  const badDn=(dn===1&&p>0)||(dn===3&&s>0);
  if(badUp||badDn||(up===-1&&dn===-1&&false)){
    up=main;
    /* 下げる能力は、使わない能力（攻撃・特攻のどちらかを使わなければそれ、両方使うなら防御か特防） */
    dn=main===1?(s===0?3:(form.s[2]<=form.s[4]?2:4)):(p===0?1:(form.s[2]<=form.s[4]?2:4));
    if(!sp){sp=[2,0,0,0,0,0];sp[main]=32;sp[5]=32}
    /* 振り方も主に使う能力へ：もう一方の攻撃能力に振っていた分をこちらへ移す */
    else{const o=main===1?3:1;if(sp[main]<=2&&sp[o]>2){sp[main]=sp[o];sp[o]=0}}}
  if(sp){
    if(p===0&&sp[1]>2&&!mv.some(id=>bcKey(id)==='bodypress'))bcSpill(sp,1);
    if(s===0&&sp[3]>2)bcSpill(sp,3);
    if(dn===5&&sp[5]>2)bcSpill(sp,5);
    if(bcKey(mv.find(id=>bcKey(id)==='trickroom')||-1)==='trickroom'&&false)0;
    if(b.ab==='slow-start'&&sp[5]>8)bcSpill(sp,5);
    if(up===main&&sp[main]<=2&&(main===1?p>0:s>0)&&sp.reduce((a,c)=>a+c,0)+30<=66){sp[main]=32}}
  if(JSON.stringify([sp,up,dn])!==before){fixes.push('性格・能力ポイントを、使う技（'+(p>=s?'物理':'特殊')+'）に合わせた');b.sp=sp;b.up=up;b.dn=dn}
  return b}
/* 技を1つ入れかえる候補：覚える攻撃技のうち、いまの型に無く、タイプ一致で威力の高いもの */
function bcPickAtk(form,mv,main,avoid){
  const base=form.base?byNo[form.base]:form;
  const ls=lsOf(base.no).filter(id=>MV[id]&&!mv.includes(id));
  let best=null;
  ls.forEach(id=>{const m=MV[id];if(m[4]!==(main===1?0:1))return;if(avoid&&avoid(id))return;
    const stab=(form.t||[]).includes(m[1])?1.5:1,v=(m[2]||0)*stab*((m[3]||100)/100);
    if(!best||v>best.v)best={id,v}});
  return best&&best.id}
/* 特性：エラーが出ない特性を選ぶ。条件つきの特性は、持ち物・技で条件を満たせるときだけ（満たせないなら別の特性） */
function bcFixAbility(b,form,fixes){
  const base=form.base?byNo[form.base]:form,mega=!!form.mega;
  const allowed=mega?[form.ab]:(ABD[base.no]||[]).map(a=>a[0]);
  const fmt=b.fmt||'single';
  const test=(c)=>bcCheck({...c,form:form.no}).filter(x=>x.s===2&&/ABILITY|COND_ABILITY|ORB|ITEM_NO_PURPOSE|FORMAT_ONLY|NEEDS|CHOICE|AV_/.test(x.c)).length;
  /* 条件を満たす手段を足せるか：どくぼうそう・こんじょう等は、状態異常にする持ち物＋からげんきで成立する */
  const fixTry=(ab)=>{
    const c={...b,ab,moves:b.moves.slice()};
    if(['toxic-boost','guts','quick-feet','marvel-scale'].includes(ab)&&!c.item){
      const own=form.t||[];
      const orb=(ab==='toxic-boost'||ab==='quick-feet'||ab==='marvel-scale')&&!(own.includes('どく')||own.includes('はがね'))?'toxicorb':(!own.includes('ほのお')?'flameorb':null);
      if(orb&&CH_ITEMS.has(orb))c.item=orb}
    return c};
  const cur=bcCheck({...b,form:form.no}).filter(x=>x.s===2&&/ABILITY_UNUSED|COND_ABILITY_UNMET|FORMAT_ONLY|NEEDS_PARTNER|ABILITY_NOT_AVAILABLE/.test(x.c));
  const wantFmt=ab=>!(fmt==='single'&&BC_DOUBLES_ONLY.includes(ab));
  /* 注意（s=1）の「状態異常にする手段がない」は、持ち物（かえんだま・どくどくだま）を足して成立させる */
  const warn=bcCheck({...b,form:form.no}).some(x=>x.c==='COND_ABILITY_UNMET'&&x.s===1);
  if(warn&&!cur.length){const c=fixTry(b.ab);
    if(c.item&&c.item!==b.item){const e=bcCheck({...c,form:form.no}).filter(x=>x.s===2||x.c==='COND_ABILITY_UNMET');
      if(!e.length){fixes.push(`${ITEMN[c.item]}を持たせた（${ABN[b.ab]}は状態異常のときだけ働く）`);return{...b,item:c.item}}}}
  const curBad=cur.length>0||(fmt==='single'&&BC_DOUBLES_ONLY.includes(b.ab));
  if(!curBad)return b;
  for(const ab of allowed){
    if(ab===b.ab||!wantFmt(ab))continue;
    const c=fixTry(ab);
    const errs=bcCheck({...c,form:form.no}).filter(x=>x.s===2&&/ABILITY|COND_ABILITY|ORB|ITEM_NO_PURPOSE/.test(x.c));
    if(!errs.length){fixes.push(`特性を ${ABN[b.ab]||b.ab} から ${ABN[ab]||ab} に変えた（前の特性は技・持ち物と噛み合わない／この形式で働かない）`);if(c.item!==b.item)fixes.push(`${ITEMN[c.item]}を持たせた（${ABN[ab]}の条件）`);return{...b,ab,item:c.item}}}
  /* いたずらごころは、変化技が無ければ働かない。特性を変えられない（メガシンカ後の特性）ときは、いちばん弱い攻撃技を先制できる変化技に入れかえる */
  if(b.ab==='prankster'){
    const ls=lsOf(base.no),mv=b.moves.slice();
    const pick=['willowisp','taunt','thunderwave','toxic','encore','spore'].map(k=>ls.find(id=>id&&bcKey(id)===k&&!MV[id])).find(Boolean);
    if(pick&&!mv.includes(pick)){
      let idx=-1,v=1e9;mv.forEach((id,i)=>{if(!MV[id])return;const m=MV[id],x=(m[2]||0)*((form.t||[]).includes(m[1])?1.5:1);if(x<v){v=x;idx=i}});
      if(idx>=0){fixes.push(`${mName(mv[idx])}を${mName(pick)}に入れかえた（いたずらごころは変化技の先制に働く）`);mv[idx]=pick;return{...b,moves:mv}}}}
  /* 別の特性にも変えられないとき：特性が働かない型のまま。メモを残す（直せないことを隠さない） */
  fixes.push(`特性（${ABN[b.ab]||b.ab}）が働く条件を満たせなかった`);return b}
/* 条件つきの特性を「使える型」に積極的に直す（エラーではないが、より筋が通る）：どくぼうそう＝どくどくだま＋からげんき */
function bcUpgradeAbility(b,form,fixes){
  const base=form.base?byNo[form.base]:form;
  if(form.mega)return b;
  const abs=(ABD[base.no]||[]).map(a=>a[0]);
  if(!abs.includes('toxic-boost'))return b;
  const facade=lsOf(base.no).find(id=>bcKey(id)==='facade'&&MV[id]);
  if(!facade||b.item&&isStone(b.item))return b;
  if(b.ab==='toxic-boost'&&b.item==='toxicorb'&&b.moves.includes(facade))return b;
  const own=form.t||[];if(own.includes('どく')||own.includes('はがね'))return b;
  const mv=b.moves.slice();
  if(!mv.includes(facade)){
    /* いちばん弱い攻撃技（タイプ一致でないもの）を からげんき に */
    let idx=-1,v=1e9;mv.forEach((id,i)=>{if(!MV[id]||id===0)return;const m=MV[id],x=(m[2]||0)*(own.includes(m[1])?1.5:1);if(x<v){v=x;idx=i}});
    if(idx<0)return b;mv[idx]=facade}
  fixes.push('どくぼうそう＋どくどくだま＋からげんき（状態異常で威力が上がる型）に組み直した');
  return{...b,ab:'toxic-boost',item:'toxicorb',moves:mv}}
/* 持ち物のエラーを直す：こだわり系＋変化技・チョッキ＋変化技・理由のない持ち物 */
function bcFixItem(b,form,fixes){
  const abs=new Set([b.ab].filter(Boolean));
  const errs=bcItemReq({...b,fmt:b.fmt||'single'},form,abs);
  if(!errs.length||!b.item||isStone(b.item))return b;
  const was=b.item;
  fixes.push(`${ITEMN[was]}を外した（${errs[0].m}）`);
  return{...b,item:null}}
/* 積み技なのに、上がる能力を使う攻撃技がない：積み技を、使う側の攻撃技に入れかえる */
function bcFixSetup(b,form,fixes){
  const mv=b.moves.slice();let changed=false;
  const main=bcMain(form,mv);
  mv.forEach((id,i)=>{const st=BC_SETUP[bcKey(id)];if(!st)return;
    const useP=bcPhys(mv)>0,useS=bcSpec(mv)>0;
    const usable=st.some(x=>x==='atk'?useP:x==='spa'?useS:x==='spe'?mv.some(bcIsAtk):false);
    if(usable)return;
    const rep=bcPickAtk(form,mv,main);
    if(rep){fixes.push(`${mName(id)}を${mName(rep)}に入れかえた（上がる能力を使う攻撃技がない）`);mv[i]=rep;changed=true}});
  return changed?{...b,moves:mv}:b}
/* 全部をまとめて直す。戻り値 {b,fixes,after:bcCheck の結果} */
function bcFix(b0){
  const form=byNo[b0.form||b0.no];if(!form)return{b:b0,fixes:[],after:[]};
  let b={...b0,moves:(b0.moves||[]).slice(),sp:b0.sp?b0.sp.slice():null},fixes=[];
  for(let r=0;r<3;r++){
    const n=fixes.length;
    b=bcFixSetup(b,form,fixes);
    b=bcFixAbility(b,form,fixes);
    b=bcFixItem(b,form,fixes);
    b=bcFixNature(b,form,fixes);
    if(fixes.length===n)break}
  b=bcUpgradeAbility(b,form,fixes);
  b=bcFixNature(b,form,fixes);
  return{b,fixes,after:bcCheck({...b,form:form.no})}}
/* chooseSet の戻り値（moves は技のオブジェクト）を筋の通った型にする。変えたときだけ sp/up/dn を足す */
function bcSet(p,set){
  try{
    if(!set||!set.moves||!set.moves.length)return set;
    const form=p.mega?p:p;
    /* 能力ポイントが決まっていない型は、mkMon が使う既定の振り方（攻撃か特攻の高い方に32・素早さに32）で確かめる */
    const phys=p.s[1]>=p.s[3],ai=phys?1:3,dsp=[2,0,0,0,0,0];dsp[ai]=32;dsp[5]=32;
    const b={form:p.no,no:p.no,ab:set.ab,item:set.item||null,moves:set.moves.map(m=>m.id),sp:set.sp||dsp,up:set.sp?set.up:ai,dn:set.sp?set.dn:(phys?3:1),fmt:'single'};
    const r=bcFix(b);
    if(!r.fixes.length)return set;
    const nb=r.b;
    /* 計算の技は攻撃技（MV）しか表せない。変化技への入れかえは計算用の型では採用しない（技はそのまま） */
    if(nb.moves.some(id=>id!==0&&!MV[id]))nb.moves=b.moves.slice();
    const same=nb.ab===set.ab&&(nb.item||null)===(set.item||null)&&nb.moves.join()===b.moves.join();
    const out={...set,ab:nb.ab,moves:nb.moves.map(id=>id===0?PROT:mvObj(id))};
    if(nb.item)out.item=nb.item;else if(set.item&&!nb.item)delete out.item;
    if(nb.sp&&(!same||JSON.stringify([nb.sp,nb.up,nb.dn])!==JSON.stringify([b.sp,b.up,b.dn]))){out.sp=nb.sp;out.up=nb.up;out.dn=nb.dn}
    out.bcFixes=r.fixes;
    return out}catch(e){return set}}
/* 型の表示用の形（{ab,item,moves:[番号],sp,up,dn,fmt}）を、そのまま直して返す。fixes があれば bcFixes に残す */
function bcApplyPlain(no,x){
  try{
    const b={form:no,no,ab:x.ab,item:x.item||null,moves:(x.moves||[]).slice(),sp:x.sp?x.sp.slice():null,up:x.up,dn:x.dn,fmt:x.fmt||'single'};
    const r=bcFix(b);if(!r.fixes.length)return x;
    const nb=r.b;
    return{...x,ab:nb.ab,item:nb.item||undefined,moves:nb.moves,sp:nb.sp||x.sp,up:nb.up??x.up,dn:nb.dn??x.dn,bcFixes:r.fixes}
  }catch(e){return x}}
