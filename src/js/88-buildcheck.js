/* ===================== ビルドの意味検証と筋の通し方（2026/12/03 M-D 監査・PR #39） =====================
   型の生成（chooseSet・monGuide の役ごとの型・mvpSet）は、特性・持ち物・技・性格・能力ポイントを別々に選んでいたため、
   筋の通らない組み合わせが出ていた（docs/md-build-audit.md）。ここで持つもの：
   ・bcCheck(b)  ：1つの型の問題の一覧。問題ごとに「軸」ax を持つ（見る軸を混ぜない）
       legal     ＝ゲームの決まりに反する（覚えない技・持てない特性/持ち物・能力ポイントの上限 等）           s=2
       semantic  ＝決まりには合うが、その部品がこの型では働かない（どくぼうそうなのにどく状態になる手段が無い等） s=2（相手しだいで働くものは s=1）
       strategy  ＝働くが、強さの面で損をしている（使う能力を下げる性格・使わない能力への能力ポイント 等）       s=1
       unverified＝当サイトの計算に入っていない・公式で確かめていない（強さを「確かめた」と言えない）              s=0
     「エラー」と呼ぶのは legal と semantic の s=2 だけ（bcErrors）。strategy は直す対象だが、正しさの問題とは呼ばない。
   ・bcReport(b)：軸ごとに分けた結果
   ・bcFix(b,o) ：直す。1つ直すたびに確かめ直し（bcReport）、legal/semantic が増える・strategy が増える直しは取り消す（trace に残す）。
       持ち物を外すだけの直しはしない＝使える持ち物の候補を作り、決まりに合うものを1対1の計算（duel）で比べて選ぶ。
       両方の攻撃（物理と特殊）を使う型・スロースタートは、候補を作って計算で比べる（evid に数字を残す）。
   ・bcSet / bcApplyPlain：生成元につなぐ口。形式（シングル/ダブル）を受け取り、返す最後の型をもう一度確かめる（bcAfter）。
   計算で比べるのは当サイトの1対1（duel）が扱う範囲だけ。duel に入っていない持ち物（たべのこし・オボンのみ等）・特性は、
   点を付けずに「計算で比べていない」と書く。計算エンジン・技/特性/持ち物の表は変えない。
   型の形（b）：{no, form:姿の番号, ab, item|null, moves:[技の番号（0＝まもる）], sp:[6], up, dn, fmt:'single'|'double'} */
const BC_PROV={
  observed:{k:'observed',t:'観測された完成ビルド',d:'1人が実際に登録した完成の型（出どころの確認が取れたもの）'},
  marginal:{k:'marginal',t:'項目別の使用率からの再構成',d:'特性・持ち物・技・性格を別々の使用率から組み合わせた型。実際に1人が使った組み合わせとは限りません'},
  theory:{k:'theory',t:'理論上のビルド',d:'当サイトが決まりごとと計算から組んだ提案。使用率や実績の裏付けはありません'}};
const BC_SRC_PROV={registered:'observed',top1:'observed',pokekit:'marginal',live:'marginal',usage:'marginal',topagg:'marginal',theory:'theory',role:'theory',arch:'theory'};
const bcProv=src=>BC_PROV[BC_SRC_PROV[src]||'theory'];
const bcKey=id=>id===0?'protect':(typeof MD!=='undefined'&&MD[id]&&MD[id][3])||'';
const bcIsAtk=id=>!!(id&&MV[id]);
const bcHas=(mv,k)=>mv.some(id=>bcKey(id)===k);
/* 攻撃に使う能力：ボディプレスは自分の防御、イカサマは相手の攻撃を使うので、攻撃・特攻の割り振りの根拠にならない */
const BC_NO_OFF=new Set(['bodypress','foulplay']);
/* 威力より働き（先に動く・交代・相手を遅くする）のために入れる攻撃技。攻撃・特攻の振り方の根拠にせず、入れかえない
   （ダブルのねこだまし・こごえるかぜ等。1対1の計算ではこの働きを測れないため。62-improve.js の IMP_KEEP と同じ考え） */
const BC_UTIL=new Set(['fakeout','uturn','voltswitch','flipturn','rapidspin','mortalspin','nuzzle','icywind','electroweb','snarl','bulldoze','rocktomb','mudshot','lowsweep','firstimpression','partingshot']);
const bcOff=id=>MV[id]&&!BC_NO_OFF.has(bcKey(id))&&!BC_UTIL.has(bcKey(id));
const bcPhys=ids=>ids.filter(id=>bcOff(id)&&MV[id][4]===0).length;
const bcSpec=ids=>ids.filter(id=>bcOff(id)&&MV[id][4]===1).length;
const bcBP=ids=>bcHas(ids,'bodypress');
const BC_CHOICE=['choiceband','choicespecs','choicescarf'];
/* HPで威力が変わる技は向きが逆（15-battle.js の bcalc：ふんか等＝150×残りHP／じたばた等＝残りHPが少ないほど強い） */
const BC_HP_HIGH=new Set(['eruption','waterspout','dragonenergy']);
const BC_HP_LOW=new Set(['flail','reversal']);
/* 積み技で上がる能力（Pokémon Showdown の moves と同じ上がり方の向き。量は使わない）。
   def/spd は受けに使えるので、それだけでも「働かない」とはしない（ボディプレスがあれば攻撃にも使う） */
const BC_SETUP={swordsdance:['atk'],dragondance:['atk','spe'],bulkup:['atk','def'],bellydrum:['atk'],shiftgear:['atk','spe'],coil:['atk','def'],tidyup:['atk','spe'],curse:['atk','def'],
  noretreat:['atk','def','spa','spd','spe'],honeclaws:['atk'],howl:['atk'],nastyplot:['spa'],quiverdance:['spa','spd','spe'],calmmind:['spa','spd'],tailglow:['spa'],geomancy:['spa','spd','spe'],
  shellsmash:['atk','spa','spe'],growth:['atk','spa'],workup:['atk','spa'],agility:['spe'],rockpolish:['spe'],autotomize:['spe'],victorydance:['atk','def','spe'],filletaway:['atk','spa','spe'],
  clangoroussoul:['atk','def','spa','spd','spe'],irondefense:['def'],cottonguard:['def'],acidarmor:['def'],cosmicpower:['def','spd'],amnesia:['spd'],stockpile:['def','spd']};
/* その型で、積み技で上がった能力が役に立つか */
function bcSetupUse(mv,form){
  const p=bcPhys(mv)>0,s=bcSpec(mv)>0,bp=bcBP(mv);
  return{atk:p,spa:s,spe:mv.some(bcIsAtk),def:true,spd:true,bp,
    /* のろいはゴーストタイプなら積み技ではない（HPを払う別の技） */
    ghostCurse:(form&&form.t||[]).includes('ゴースト')}}
const bcSetupUseful=(k,mv,form)=>{const st=BC_SETUP[k];if(!st)return true;const u=bcSetupUse(mv,form);if(k==='curse'&&u.ghostCurse)return true;
  /* 攻撃に使う能力が1つも上がらない積み技で、受けの能力（def/spd）しか役に立たないのは、受けを上げる技として見る */
  return st.some(x=>u[x])};
/* 持ち物を先に消費して発動する特性が見る「消費する持ち物」 */
const BC_CONSUME=new Set(['sitrusberry','focussash','whiteherb','mentalherb','electricseed','grassyseed','psychicseed','mistyseed','weaknesspolicy','redcard','ejectbutton','mirrorherb','adrenalineorb','cheriberry','chestoberry','pechaberry','rawstberry','aspearberry','leppaberry','oranberry','persimberry','lumberry']);
const BC_STATUS_ORB={toxicorb:'psn',flameorb:'brn'};
/* だまが自分を状態異常にできないとき（2026/12/03、Pokémon Showdown dd7a835 の data/abilities.ts の onSetStatus／タイプの決まり）：
   どく＝どく・はがねタイプ、めんえき・パステルベール・きよめのしお・ぜったいねむり。やけど＝ほのおタイプ、みずのベール・すいほう・ねつこうかん・きよめのしお・ぜったいねむり */
const BC_ORB_BLOCK={toxicorb:{t:['どく','はがね'],ab:['immunity','pastel-veil','purifying-salt','comatose']},flameorb:{t:['ほのお'],ab:['water-veil','water-bubble','thermal-exchange','purifying-salt','comatose']}};
const bcOrbWorks=(it,form,ab)=>{const r=BC_ORB_BLOCK[it];if(!r)return false;const t=(form&&form.t)||[];return!r.t.some(x=>t.includes(x))&&!(ab&&r.ab.includes(ab))};
/* だまと特性の組み合わせ（正確に）：どくどくだま＝どくぼうそう・ポイズンヒール、かえんだま＝ねつぼうそう、どちらでも＝こんじょう・はやあし・ふしぎなうろこ。
   前は マジックガード・どくのくさり も「だまと合う特性」に入れていたが、どちらもだまで強くならない（マジックガードはダメージを受けないだけ、どくのくさりは相手をどくにする特性） */
const BC_ORB_SYN={toxicorb:['toxic-boost','poison-heal','guts','quick-feet','marvel-scale'],flameorb:['flare-boost','guts','quick-feet','marvel-scale']};
/* その種類のポケモンにしか働かない持ち物（Showdown の items.ts の itemUser。持たせること自体は決まり違反ではない＝ほかのポケモンでは何も起きない）。
   サイトの stick はチャンピオンズのながねぎ（leek。カモネギ・ガラルのカモネギ・ネギガナイト） */
const BC_ITEM_USER={lightball:n=>n==='ピカチュウ',stick:n=>/^カモネギ/.test(n)||n==='ネギガナイト'};
const bcItemUserOk=(it,base)=>!BC_ITEM_USER[it]||!!(base&&BC_ITEM_USER[it](base.n||''));
/* 自分を状態異常にする手段。どくどく・おにび・でんじは・へびにらみは「相手を」状態異常にする技なので数えない（レビューの指摘 2）。
   ねむる＋ねごと は自分が眠るので、こんじょう・はやあし・ふしぎなうろこは働く（ねごとが無いと眠っている間は動けない） */
function bcSelfStatus(b,kind,form){
  const it=b.item,mv=b.moves||[],works=x=>it===x&&(!form||bcOrbWorks(x,form,b.ab));
  if(kind==='psn')return works('toxicorb')?'toxicorb':null;
  if(kind==='brn')return works('flameorb')?'flameorb':null;
  if(works('toxicorb')||works('flameorb'))return it;
  if(bcHas(mv,'rest')&&bcHas(mv,'sleeptalk'))return 'rest+sleeptalk';
  return null}
/* 特性が働くための条件（決まりを満たしていなければ、その特性は選ばない／条件を足す） */
function bcAbilityReq(ab,b,form){
  const mv=b.moves,atk=mv.filter(bcIsAtk),types=atk.map(id=>MV[id][1]),own=form.t||[];
  switch(ab){
    case 'toxic-boost':return bcSelfStatus(b,'psn',form)?null:{c:'COND_ABILITY_UNMET',m:'どくぼうそうは自分がどく状態のときだけ働きます。この型には自分をどく状態にする手段（どくどくだま）がありません（どくどく等は相手をどくにする技です）'};
    case 'flare-boost':return bcSelfStatus(b,'brn',form)?null:{c:'COND_ABILITY_UNMET',m:'ねつぼうそうは自分がやけどのときだけ働きます。この型には自分をやけどにする手段（かえんだま）がありません'};
    case 'guts':case 'quick-feet':case 'marvel-scale':return bcSelfStatus(b,'any',form)?null:{c:'COND_ABILITY_UNMET',m:`${ABN[ab]}は自分が状態異常のときだけ働きます。この型には自分を状態異常にする手段（かえんだま・どくどくだま・ねむる＋ねごと）がありません（おにび・でんじは等は相手に使う技です）`};
    case 'unburden':return BC_CONSUME.has(b.item)?null:{c:'COND_ABILITY_UNMET',m:'かるわざは、持ち物を使い切ったあとに働きます。使い切る持ち物（オボンのみ・タスキ等）がありません'};
    case 'prankster':return mv.some(id=>id&&!bcIsAtk(id))?null:{c:'ABILITY_UNUSED',m:'いたずらごころは変化技の先制に働きますが、まもる以外の変化技がありません',w:bcHas(mv,'protect')?1:0};
    case 'dragons-maw':return types.includes('ドラゴン')?null:{c:'ABILITY_UNUSED',m:'ドラゴンのあご（ドラゴン技の威力が上がる）なのに、ドラゴン技がありません'};
    case 'transistor':return types.includes('でんき')?null:{c:'ABILITY_UNUSED',m:'トランジスタ（でんき技の威力が上がる）なのに、でんき技がありません'};
    case 'adaptability':return atk.some(id=>own.includes(MV[id][1]))?null:{c:'ABILITY_UNUSED',m:'てきおうりょく（タイプ一致の威力が上がる）なのに、タイプ一致の攻撃技がありません'};
    case 'commander':return b.fmt==='double'?{c:'NEEDS_PARTNER',m:'コマンダーはヘイラッシャが味方の場にいるときだけ働きます（ダブル。1匹だけでは働きません）',w:1}:{c:'FORMAT_ONLY_DOUBLES',m:'コマンダーはダブルでヘイラッシャが味方にいるときだけ働くので、シングルでは働きません'};
    case 'costar':return b.fmt==='double'?{c:'NEEDS_PARTNER',m:'きょうえんは味方の能力変化を写すので、味方がいるダブルでだけ働きます',w:1}:{c:'FORMAT_ONLY_DOUBLES',m:'きょうえんは味方がいるダブルでだけ働きます'};
    case 'gluttony':return /berry$/.test(b.item||'')?null:{c:'ABILITY_UNUSED',m:'くいしんぼうは、きのみを早く食べる特性なのに、きのみを持っていません',w:1};
    default:return null}}
/* 持ち物が働くための条件 */
function bcItemReq(b,form,abs){
  const it=b.item,mv=b.moves,atk=mv.filter(bcIsAtk),p=bcPhys(mv),s=bcSpec(mv),out=[];
  if(!it)return out;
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
    const blk=[...abs].find(a=>BC_ORB_BLOCK[it].ab.includes(a));
    if(blk&&!BC_ORB_BLOCK[it].t.some(x=>own.includes(x)))out.push({c:'ORB_IMMUNE_ABILITY',m:`${ABN[blk]||blk}は${it==='toxicorb'?'どく':'やけど'}にならない特性なので、${ITEMN[it]}は働きません`});
    const synergy=BC_ORB_SYN[it].some(a=>abs.has(a))||bcHas(mv,'facade');
    if(!synergy)out.push({c:'ORB_NO_SYNERGY',m:`${ITEMN[it]}は、状態異常で強くなる特性・技（どくぼうそう・こんじょう・からげんき等）が無いと自分が弱るだけです`})}
  /* きあいのタスキ（レビューの指摘 6）：前は「攻撃技の無い型には不向き」としていたが、場を作るだけの型（設置技・壁・トリックルーム等）にも
     よく持たせるので、それは問題にしない。問題にするのは、タスキが働く「HP満タン」を自分で崩す組み合わせと、がんじょうとの重なりだけ */
  if(it==='focussash'){
    if(abs.has('sturdy'))out.push({c:'SASH_REDUNDANT',m:'がんじょうはHP満タンから一撃で倒されない特性なので、きあいのタスキと働きが重なります'});
    const hpCost=mv.filter(id=>['substitute','bellydrum','curse'].includes(bcKey(id))&&!(bcKey(id)==='curse'&&!(form.t||[]).includes('ゴースト')));
    if(hpCost.length)out.push({c:'SASH_HP_COST',m:`${hpCost.map(mName).join('・')}は自分のHPを減らすので、使ったあとはタスキが働きません`})}
  if(it==='boosterenergy'&&!['protosynthesis','quark-drive'].some(a=>abs.has(a)))out.push({c:'ITEM_NO_PURPOSE',m:'ブーストエナジーは、こだいかっせい・クォークチャージの特性がないと働きません'});
  return out}
/* 問題のコードごとの軸。ここに無いコードは semantic とする */
const BC_AX={
  NO_FORM:'legal',SPECIES_ILLEGAL:'legal',MOVE_NOT_LEARNED:'legal',DUP_MOVE:'legal',NO_MOVES:'legal',TOO_MANY_MOVES:'legal',ABILITY_NOT_AVAILABLE:'legal',
  ITEM_STONE_FORM_MISMATCH:'legal',ITEM_ILLEGAL:'legal',MEGA_NO_STONE:'legal',AP_BUDGET:'legal',NATURE_INVALID:'legal',
  NATURE_BOOSTS_UNUSED_STAT:'strategy',NATURE_DROPS_USED_STAT:'strategy',AP_ON_UNUSED_STAT:'strategy',SPEED_NATURE_AP_CONFLICT:'strategy',TR_SETTER_SPEED:'strategy',
  BODYPRESS_NO_DEF:'strategy',HP_HIGH_MOVE_SELF_DAMAGE:'strategy',ORB_NO_SYNERGY:'semantic',ORB_IMMUNE_ABILITY:'semantic',ITEM_SPECIES_ONLY:'semantic',SASH_REDUNDANT:'strategy',SASH_HP_COST:'strategy',
  SPECIES_UNVERIFIED:'unverified',STONE_UNVERIFIED:'unverified',ENGINE_UNMODELED_ABILITY:'unverified',ENGINE_UNMODELED_ITEM:'unverified',SLOW_START_UNMODELED:'unverified'};
const BC_SEV={legal:2,semantic:2,strategy:1,unverified:0};
/* 1つの型を確かめる。戻り値 [{c:コード,ax:軸,s:2|1|0,m:文}] */
function bcCheck(b){
  const R=[],add=(c,m,s)=>{const ax=BC_AX[c]||'semantic';R.push({c,ax,s:s===undefined?BC_SEV[ax]:s,m})};
  const form=byNo[b.form||b.no];if(!form)return[{c:'NO_FORM',ax:'legal',s:2,m:'図鑑にない姿'}];
  const base=form.base?byNo[form.base]:form,mega=!!form.mega;
  const fmt=b.fmt==='double'?'double':'single';b={...b,fmt};
  const mv=(b.moves||[]).filter(x=>x!==undefined&&x!==null);
  b.moves=mv;
  /* 参加できるか（M-D の公式一覧） */
  if(typeof mvpLegal==='function'){const lg=mvpLegal(base.no);if(lg.st==='illegal')add('SPECIES_ILLEGAL',`M-D の公式一覧に無い姿（${lg.why||''}）`);else if(lg.st==='unverified')add('SPECIES_UNVERIFIED',`M-D で使えるか未確認（${lg.why||''}）`)}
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
        if(typeof mvpStoneSt==='function'&&mvpStoneSt(b.item,base.no)!=='ok')add('STONE_UNVERIFIED',`${ITEMN[b.item]}が M-D で使えるかは未確認`);
        if(!mega&&b.ab&&b.ab!==stoneForm.ab&&allowed.includes(b.ab))add('MEGA_AB_MISMATCH',`メガストーンを持つとメガシンカ後の特性（${ABN[stoneForm.ab]||stoneForm.ab}）になる。型の特性（${ABN[b.ab]||b.ab}）はメガシンカ前の特性`,1)}}
    else if(!CH_ITEMS.has(b.item))add('ITEM_ILLEGAL',`${ITEMN[b.item]||b.item}はゲームにない持ち物`);
    else if(!bcItemUserOk(b.item,base))add('ITEM_SPECIES_ONLY',`${ITEMN[b.item]||b.item}は決まったポケモンにしか働かない持ち物（このポケモンでは何も起きない）`);
    else if(mega)add('MEGA_NO_STONE','メガシンカの姿の型の持ち物がメガストーンでない')}
  else if(mega)add('MEGA_NO_STONE','メガシンカの姿の型にメガストーンがない');
  /* 能力ポイントと性格（ボディプレスは防御で攻撃する＝攻撃の割り振りの根拠にならない） */
  const sp=b.sp,p=bcPhys(mv),s=bcSpec(mv),bp=bcBP(mv);
  const up=b.up??-1,dn=b.dn??-1;
  /* 性格（2026/12/03 厳しく）：上がる・下がる能力は整数で、-1（補正なし＝まじめ）か 1〜5（攻撃・防御・特攻・特防・素早さ）。
     両方 -1（補正なし）か、違う2つ。片方だけ書いてある・数でない値（'1'・1.5・NaN）も正しくない。能力ポイントが無い型でも確かめる（前は能力ポイントがあるときだけ） */
  const natOk=v=>Number.isInteger(v)&&(v===-1||v>=1&&v<=5);
  if(!natOk(up)||!natOk(dn)||(up===-1)!==(dn===-1)||up===dn&&up!==-1||(b.up==null)!==(b.dn==null))add('NATURE_INVALID','性格の上がる・下がる能力が正しくない');
  if(sp){
    if(!Array.isArray(sp)||sp.length!==6||sp.some(n=>!Number.isInteger(n)||n<0||n>32)||sp.reduce((a,c)=>a+c,0)>66)add('AP_BUDGET','能力ポイントが1つ32以下・合計66以下でない');
    if(up===1&&p===0)add('NATURE_BOOSTS_UNUSED_STAT','性格で攻撃を上げているのに、攻撃を使う技がない（ボディプレスは防御で攻撃する）');
    if(up===3&&s===0)add('NATURE_BOOSTS_UNUSED_STAT','性格で特攻を上げているのに、特攻を使う技がない');
    if(dn===1&&p>0)add('NATURE_DROPS_USED_STAT','性格で攻撃を下げているのに、物理技を使う');
    if(dn===3&&s>0)add('NATURE_DROPS_USED_STAT','性格で特攻を下げているのに、特殊技を使う');
    if(dn===2&&bp)add('NATURE_DROPS_USED_STAT','性格で防御を下げているのに、防御で攻撃するボディプレスを使う');
    if(sp[1]>2&&p===0)add('AP_ON_UNUSED_STAT',`攻撃に能力ポイント${sp[1]}を振っているのに、攻撃を使う技がない${bp?'（ボディプレスは防御で攻撃する）':''}`);
    if(sp[3]>2&&s===0)add('AP_ON_UNUSED_STAT',`特攻に能力ポイント${sp[3]}を振っているのに、特殊技がない`);
    if(sp[5]>2&&dn===5)add('SPEED_NATURE_AP_CONFLICT','素早さを下げる性格なのに素早さに能力ポイントを振っている');
    if(bcHas(mv,'trickroom')&&(sp[5]>2||up===5))add('TR_SETTER_SPEED','トリックルームを使うポケモンなのに素早さを伸ばしている');
    /* ボディプレスがただ1つの攻撃の能力（ほかに物理・特殊の技が無い）なら、防御がそのまま攻撃の強さになる */
    if(bp&&p===0&&s===0&&sp[2]<=2&&up!==2)add('BODYPRESS_NO_DEF','ボディプレスは防御の値で攻撃するのに、防御を伸ばしていない')}
  /* 持ち物の理由 */
  const abs=new Set([b.ab].filter(Boolean));
  bcItemReq(b,form,abs).forEach(x=>add(x.c,x.m,x.w?1:undefined));
  /* 特性が働く条件 */
  const ar=b.ab?bcAbilityReq(b.ab,b,form):null;if(ar)add(ar.c,ar.m,ar.w?1:undefined);
  /* 積み技と、上がった能力を使う技の合い（ボディプレスは攻撃が上がっても強くならない） */
  mv.forEach(id=>{const k=bcKey(id);if(!BC_SETUP[k])return;
    if(!bcSetupUseful(k,mv,form))add('SETUP_NO_BENEFIT',`${mName(id)}で上がる能力（${BC_SETUP[k].map(x=>({atk:'攻撃',spa:'特攻',spe:'素早さ',def:'防御',spd:'特防'})[x]).join('・')}）を使う技がない${bp&&BC_SETUP[k].includes('atk')?'（ボディプレスは攻撃ではなく防御で攻撃する）':''}`)});
  /* HPで威力が変わる技：HPが多いほど強い技（ふんか等）だけが、自分のHPを減らす持ち物・技と合わない。じたばた・きしかいせいは逆（HPが少ないほど強い）なので問題にしない */
  const hiHP=mv.filter(id=>BC_HP_HIGH.has(bcKey(id)));
  if(hiHP.length){
    if(b.item==='lifeorb')add('HP_HIGH_MOVE_SELF_DAMAGE',`${hiHP.map(mName).join('・')}はHPが多いほど強い技なのに、いのちのたまで攻撃のたびにHPが減る`);
    const cost=mv.filter(id=>['substitute','bellydrum'].includes(bcKey(id)));
    if(cost.length)add('HP_HIGH_MOVE_SELF_DAMAGE',`${hiHP.map(mName).join('・')}はHPが多いほど強い技なのに、${cost.map(mName).join('・')}で自分のHPを減らす`)}
  /* スロースタート：最初の5ターン攻撃・素早さが半分。当サイトの計算に入っていない（素早さの振り方は bcSlowStart が数字で比べる） */
  if(b.ab==='slow-start')add('SLOW_START_UNMODELED','スロースタート（最初の5ターン攻撃・素早さが半分）は当サイトのダメージ計算・1対1の判定に入っていません');
  /* 計算に入っていない特性・持ち物（計算の結果を「確かめた」と言えない） */
  if(b.ab&&b.ab!=='slow-start'&&typeof CALC_UNIMPL!=='undefined'&&CALC_UNIMPL.includes(b.ab))add('ENGINE_UNMODELED_ABILITY',`${ABN[b.ab]||b.ab}は当サイトの計算に入っていない（この型の強さは確かめていない）`);
  if(b.item&&typeof CALC_UNIMPL_IT!=='undefined'&&CALC_UNIMPL_IT.includes(b.item))add('ENGINE_UNMODELED_ITEM',`${ITEMN[b.item]||b.item}は当サイトの計算に入っていない（この型の強さは確かめていない）`);
  return R}
const bcErrors=b=>bcCheck(b).filter(x=>x.s===2);
function bcReport(b){
  const R=bcCheck(b),by=ax=>R.filter(x=>x.ax===ax);
  const legal=by('legal').filter(x=>x.s===2),semantic=by('semantic');
  return{all:R,legal,semantic,strategy:by('strategy'),unverified:by('unverified'),
    hard:R.filter(x=>x.s===2).length,ok:!R.some(x=>x.s===2)}}
/* ---------- 計算で比べる（当サイトの1対1 duel の範囲だけ） ---------- */
/* 比べる相手（2026/12/03）：その形式の使用データ（PokéKit・MVP_DATA）の使用率の上位から、M-D で使える（mvpLegal が ok、メガストーンは mvpStoneSt が ok）24匹。
   相手の型はその行の型（mvpSet。能力ポイントは集計に無いので MVP_SP の仮定）。使用データは前のレギュレーション（M-C）の集計で、M-D の集計ではない（出どころ src に書く）。
   使用データが無い形式だけ、合計種族値の上位（gmOpps）と当サイトの自動の型＝理論上の相手（src.kind='theory'）。どちらもこのファイルの比較を入れずに作る */
let BC_NOEVAL=0;const BC_BENCH={},BC_MEMO=new Map();
const BC_BENCH_N=24,BC_BENCH_BUSY={};
function bcBench(fmt){
  if(BC_BENCH[fmt])return BC_BENCH[fmt];
  if(BC_BENCH_BUSY[fmt])return[];/* 相手の型を作る途中で呼ばれたとき（比べない） */
  BC_NOEVAL++;BC_BENCH_BUSY[fmt]=1;const L=[];let src=null;
  try{
    const R=typeof mvpRows==='function'?mvpRows(fmt):null;
    if(R){const skip={illegal:0,stone:0,set:0};
      for(const r of [...R.rows].sort((a,b)=>a.rank-b.rank)){if(L.length>=BC_BENCH_N)break;
        if(mvpLegal(r.no).st!=='ok'){skip.illegal++;continue}
        if(r.stone&&mvpStoneSt(r.stone,r.no)!=='ok'){skip.stone++;continue}
        const S=mvpSetRaw(fmt,r);if(!S){skip.set++;continue}
        try{const m=mkMon(byNo[r.no],'op',savedToCalc(r.no,S));if(m.formErr){skip.set++;continue}m.bcRank=r.rank;L.push(m)}catch(e){skip.set++}}
      const meta=mvpMeta(fmt);
      if(L.length)src={kind:'usage',fmt,reg:'M-C',version:MVP_DATA.version,month:meta&&meta.month,n:L.length,skip,
        txt:`${fmt==='double'?'ダブル':'シングル'}の使用データ（${mvpSrcTxt(fmt)}。前のレギュレーション M-C の集計）の使用率の上位のうち、M-D で使えると確認できた${L.length}匹。相手の能力ポイントは仮定`}}
    if(!L.length){const ops=typeof gmOpps==='function'?gmOpps():[];
      for(const o of ops){if(L.length>=BC_BENCH_N)break;try{const set=chooseSet(o,true,fmt);if(!set)continue;const m=mkMon(o,'op',set);if(!m.formErr)L.push(m)}catch(e){}}
      src={kind:'theory',fmt,n:L.length,txt:`理論上の相手：合計種族値の上位${L.length}匹と当サイトの自動の型（使用データではない）`}}}
  finally{BC_NOEVAL--;BC_BENCH_BUSY[fmt]=0}
  L.src=src;return BC_BENCH[fmt]=L}
const bcBenchTxt=fmt=>{const s=bcBench(fmt==='double'?'double':'single').src;return s?s.txt:'比べる相手なし'};
/* duel の点に入る持ち物（15-battle.js の bcalc・56-duel.js の duTurns が見るもの）。ここに無い持ち物は比べた点を出さない */
const BC_DUEL_ITEMS=new Set(['lifeorb','expertbelt','choiceband','choicespecs','choicescarf','muscleband','wiseglasses','focussash','assaultvest','normalgem','lightball',...Object.keys(typeof ITEMT!=='undefined'?ITEMT:{})]);
const bcModeledItem=it=>!it||isStone(it)||BC_DUEL_ITEMS.has(it)||(typeof RES_BERRY!=='undefined'&&RES_BERRY[it]);
/* 計算用の型へ。まもる（0 か技の番号182）は PROT、ほかの変化技は1対1の計算に入らないので外す（partial に印） */
const bcToSet=b=>({ab:b.ab,item:b.item||undefined,moves:b.moves.filter(id=>id===0||MV[id]||bcKey(id)==='protect').map(id=>id===0||bcKey(id)==='protect'?PROT:mvObj(id)),sp:b.sp,up:b.up,dn:b.dn});
/* 型の点：比べる相手との duel の点（−2〜+2）の平均と、倒すまでの回数の差（同点のときの決め手）。計算で扱えない部品があれば modeled:false */
function bcEval(b){
  const form=byNo[b.form||b.no];if(!form)return null;
  const key=JSON.stringify([form.no,b.ab,b.item,b.moves,b.sp,b.up,b.dn,b.fmt]);
  if(BC_MEMO.has(key))return BC_MEMO.get(key);
  const bench=bcBench(b.fmt==='double'?'double':'single');let r=null;
  BC_NOEVAL++;
  try{
    const set=bcToSet(b),partial=set.moves.length<b.moves.length;
    if(set.moves.some(m=>m!==PROT)&&bench.length){const a=mkMon(form,'me',set);let s=0,t=0,n=0;
      for(const o of bench){try{const d=duel(a,o);s+=d.s;t+=(d.ot||0)-(d.mt||0);n++}catch(e){}}
      if(n)r={s:s/n,t:t/n,n,partial,modeled:bcModeledItem(b.item)&&!(typeof CALC_UNIMPL!=='undefined'&&CALC_UNIMPL.includes(b.ab))}}
  }catch(e){r=null}finally{BC_NOEVAL--}
  BC_MEMO.set(key,r);return r}
/* 型のベンチマーク（2026/12/03。監査と説明のため。型は変えない）：比べる相手（bcBench）それぞれとの1対1（duel・effSpd）で
   火力＝一撃（mt<=1）・2回以内（mt<=2）で倒せる相手の数／耐久＝相手のいちばん痛い技を1回（ot>=2）・2回（ot>=3）耐えられる相手の数／
   素早さ＝同じ優先度で先に動ける相手の数（相手の能力ポイントは仮定）と、その相手を全部抜いたままにできる最小の素早さの能力ポイント（spNeed。余り＝spSpare）。
   ダブルでも1対1の数で、ダブルの戦い方（味方の補助・範囲技・まもる）の評価ではない（dbl1v1） */
function bcBenchmark(b){
  const form=byNo[b.form||b.no];if(!form)return null;
  const fmt=b.fmt==='double'?'double':'single',bench=bcBench(fmt);
  const src=bench.src?{kind:bench.src.kind,reg:bench.src.reg||null,n:bench.length}:null;
  const set=bcToSet(b);if(!set.moves.some(m=>m!==PROT))return{src,noAtk:true};
  BC_NOEVAL++;
  try{
    const mk=sp=>mkMon(form,'me',{...set,sp});
    const a=mk(set.sp);if(a.formErr)return{src,formErr:true};
    let ko1=0,ko2=0,sv1=0,sv2=0,n=0;const outs=[];
    bench.forEach((o,i)=>{try{const d=duel(a,o);n++;if(d.mt<=1)ko1++;if(d.mt<=2)ko2++;if(d.ot>=2)sv1++;if(d.ot>=3)sv2++;if(effSpd(a,o)>effSpd(o,a))outs.push(i)}catch(e){}});
    let spNeed=null;
    if(b.sp&&outs.length){const keeps=k=>{const sp=b.sp.slice();sp[5]=k;const x=mk(sp);return outs.every(i=>effSpd(x,bench[i])>effSpd(bench[i],x))};
      let lo=0,hi=b.sp[5];if(keeps(hi)){while(lo<hi){const m=(lo+hi)>>1;if(keeps(m))hi=m;else lo=m+1}spNeed=lo}}
    else if(b.sp)spNeed=0;
    /* 2026/12/03 P2：spNeed は比べる相手（24匹・能力ポイントは仮定）だけを抜ける最小で、下げてよい量ではない。全体の素早さの関係を変えずに下げられる最小は spFloor（bcSpdFloor） */
    let spFloor=null;if(b.sp){try{spFloor=bcSpdFloor(form,b,bcSpdBenchT(fmt)).k}catch(e){}}
    return{src,n,ko1,ko2,sv1,sv2,fast:outs.length,spe:a.st[5],spAp:b.sp?b.sp[5]:null,spNeed,spSpare:spNeed==null?null:b.sp[5]-spNeed,spBasis:'bench',spFloor,spFree:spFloor==null?null:b.sp[5]-spFloor,
      partial:set.moves.length<b.moves.length,modeled:bcModeledItem(b.item)&&!(typeof CALC_UNIMPL!=='undefined'&&CALC_UNIMPL.includes(b.ab)),dbl1v1:fmt==='double'}
  }catch(e){return{src,crash:e.message}}finally{BC_NOEVAL--}}
const bcStatusMoves=mv=>(mv||[]).filter(id=>id!==0&&!MV[id]&&bcKey(id)!=='protect');
const bcBetter=(x,y)=>!y||x.s>y.s+1e-9||Math.abs(x.s-y.s)<=1e-9&&x.t>y.t+1e-9;
const bcFmtScore=e=>e?`${e.s>=0?'+':''}${e.s.toFixed(2)}（${e.n}匹${e.partial?'・変化技は計算に入らない':''}）`:'計算できない';
/* ---------- 筋の通し方 ---------- */
const BC_DOUBLES_ONLY=['commander','costar'];
/* 能力ポイントの余りを、使う能力のどれにも当たらない所（HP→防御→特防）へ移す */
function bcSpill(sp,from,to){
  let extra=sp[from]-2;if(extra<=0)return;sp[from]=2;
  for(const i of to||[0,2,4]){const room=32-sp[i];const t=Math.min(room,extra);sp[i]+=t;extra-=t;if(extra<=0)break}}
/* どの能力で攻撃するか（ボディプレス・イカサマは数えない）と、その主な方 */
function bcMain(form,mv){
  const p=bcPhys(mv),s=bcSpec(mv);
  if(p>s)return 1;if(s>p)return 3;
  return form.s[1]>=form.s[3]?1:3}
const bcLowDef=form=>form.s[2]<=form.s[4]?2:4;
/* 技を1つ入れかえる候補：覚える攻撃技のうち、いまの型に無く、タイプ一致で威力の高いもの */
function bcPickAtk(form,mv,main,avoid){
  const base=form.base?byNo[form.base]:form;
  const ls=lsOf(base.no).filter(id=>MV[id]&&!mv.includes(id));
  let best=null;
  ls.forEach(id=>{const m=MV[id];if(m[4]!==(main===1?0:1))return;if(!bcOff(id))return;if(avoid&&avoid(id))return;
    if(typeof IMP_NOMV!=='undefined'&&IMP_NOMV.has(bcKey(id)))return;
    const stab=(form.t||[]).includes(m[1])?1.5:1,v=(m[2]||0)*stab*((m[3]||100)/100);
    if(!best||v>best.v)best={id,v}});
  return best&&best.id}
/* 性格・能力ポイントの形。main＝主に使う能力（1 攻撃・3 特攻・2 ボディプレスの防御・0 攻撃しない＝受けと補助）。
   kind：fast＝主な能力と素早さ／mixed＝物理と特殊の両方／bulk＝主な能力とHP／tr＝主な能力とHP・素早さを下げる性格（トリックルームを張る型） */
const BC_SP_STRAT=/NATURE|AP_ON_UNUSED|SPEED_NATURE|BODYPRESS_NO_DEF|TR_SETTER_SPEED/;
function bcSpread(form,mv,main,kind){
  const p=bcPhys(mv),s=bcSpec(mv),sp=[2,0,0,0,0,0],tr=bcHas(mv,'trickroom');
  /* 攻撃しない型：HPと、防御・特防のうち種族値の低くない方。性格は受けの能力を上げ、攻撃（使わない方）を下げる */
  if(main===0){const d=form.s[2]>=form.s[4]?4:2;sp[0]=32;sp[d]=32;return{sp,up:d,dn:tr?5:1}}
  if(main===2){sp[0]=32;sp[2]=32;return{sp,up:2,dn:tr?5:(s===0?(p===0?1:3):(p===0?1:5))}}
  const other=main===1?3:1,useOther=main===1?s>0:p>0;
  const dn=kind==='tr'?5:!useOther?other:bcLowDef(form);
  if(kind==='mixed'){sp[main]=32;sp[other]=32;return{sp,up:main,dn}}
  if(kind==='bulk'||kind==='tr'){sp[0]=32;sp[main]=32;return{sp,up:main,dn}}
  sp[main]=32;sp[5]=32;return{sp,up:main,dn}}
/* 能力ポイントだけを直す（性格はそのまま）：使わない攻撃の能力・素早さ（トリックルーム・素早さを下げる性格）の分を、使う能力→HP→防御→特防へ */
function bcRespread(b,form,main){
  const mv=b.moves,sp=(b.sp||[2,0,0,0,0,0]).slice(),p=bcPhys(mv),s=bcSpec(mv),bp=bcBP(mv);
  const to=[main===1||main===3?main:null,0,bp?2:null,2,4].filter(x=>x!=null);
  if(p===0&&sp[1]>2)bcSpill(sp,1,to);
  if(s===0&&sp[3]>2)bcSpill(sp,3,to);
  if((b.dn===5||bcHas(mv,'trickroom'))&&sp[5]>2)bcSpill(sp,5,to);
  if(bp&&p===0&&s===0&&sp[2]<=2){const from=sp[5]>2?5:sp[4]>2?4:-1;if(from>=0){sp[2]=sp[from];sp[from]=0}}
  return sp}
/* 性格・能力ポイントを、実際に使う技に合わせる。候補を作り、問題が消える候補のうち計算（bcEval）でいちばん点の高いものを選ぶ。
   物理と特殊を両方使う型（例：レジドラゴ）は ①主な方と素早さ ②両方に振る ③少ない方の技を主な方の技に入れかえる ④主な方とHP を比べる（レビューの指摘 3）。
   o.keepNature（集計で見えている性格。mvpSet）なら、性格を変えない候補（能力ポイントだけ直す）を先にし、それで問題が消えればそれを選ぶ。
   比べられないとき（計算の中から呼ばれた等）は、問題が消える最初の候補 */
function bcFixNature(b,form,fixes,evid,o){
  const mv=b.moves,p=bcPhys(mv),s=bcSpec(mv),bp=bcBP(mv),tr=bcHas(mv,'trickroom');
  const bad=bcCheck({...b,form:form.no}).filter(x=>x.ax==='strategy'&&BC_SP_STRAT.test(x.c));
  if(!bad.length)return b;
  const main=p===0&&s===0?(bp?2:0):bcMain(form,mv);
  const C=[];
  const fit=(kind,label,mvx)=>{const m=mvx||mv,mn=bcPhys(m)===0&&bcSpec(m)===0?(bcBP(m)?2:0):bcMain(form,m),r=bcSpread(form,m,mn,kind);C.push({label,b:{...b,moves:m,sp:r.sp,up:r.up,dn:r.dn}})};
  if(b.sp)C.push({label:'性格はそのまま、能力ポイントだけ直す',keep:true,b:{...b,sp:bcRespread(b,form,main)}});
  if(tr)fit('tr','トリックルームを張る型（HPと主な能力・素早さを下げる性格）');
  else{
    fit('fast','主な能力と素早さに振る');
    /* o.keepMoves（集計で実際に使われている技。mvpSet）なら、技を入れかえる候補は作らない */
    if(p>0&&s>0&&!bp){
      fit('mixed','物理と特殊の両方に振る');
      const mvx=mv.slice();let n=0;
      mvx.forEach((id,i)=>{if(!bcOff(id))return;if((MV[id][4]===0?1:3)===main)return;
        const rep=bcPickAtk(form,mvx,main,x=>mvx.includes(x));if(rep){mvx[i]=rep;n++}});
      if(n&&!o.keepMoves)fit('fast',`少ない方の技を${main===1?'物理':'特殊'}技に入れかえる`,mvx);
      /* 2026/12/03 P1：入れかえた技と「主な能力とHP」の組も候補にする（前は素早さとの組だけで、HPに振る型が使わない能力の技を残していた。例：レジドラゴのアームハンマー） */
      if(n&&!o.keepMoves)fit('bulk',`少ない方の技を${main===1?'物理':'特殊'}技に入れかえ、主な能力とHPに振る`,mvx)}
    fit('bulk','主な能力とHPに振る')}
  const ok=C.filter(c=>{const r=bcReport({...c.b,form:form.no});return!r.hard&&!r.strategy.some(x=>BC_SP_STRAT.test(x.c))});
  if(!ok.length)return b;
  let pick=ok[0];
  if(o.keepNature&&ok[0].keep){/* 集計の性格を保てる */}
  /* 2026/12/03 P1：まもる以外の変化技（壁・おいかぜ・あくび等）を持つ型は、1対1の計算（攻撃技だけ）で役わりを測れないので、計算で選ばない。
     問題の消える候補のうち、もとの型の能力ポイントと性格からの変更がいちばん小さいもの（同じなら候補の順）＝役わりを保つ。
     計算で比べると素早さを削ってHPに回しがちで、順番どおりの候補では遅い受けの型に素早さを振ってしまう */
  else if(ok.length>1&&bcStatusMoves(mv).length&&b.sp){
    /* 比べる順（重みを付けない）：①動かした能力ポイントの合計 ②性格の変わった数 ③技を変えたか */
    const dist=c=>[c.b.sp.reduce((t,v,i)=>t+Math.abs(v-b.sp[i]),0),(c.b.up!==b.up)+(c.b.dn!==b.dn),c.b.moves.join()!==mv.join()?1:0];
    const lt=(x,y)=>{for(let i=0;i<x.length;i++)if(x[i]!==y[i])return x[i]<y[i];return false};
    pick=ok.reduce((a,c)=>lt(dist(c),dist(a))?c:a,ok[0]);
    evid.push({k:'nature',t:`変化技（${bcStatusMoves(mv).map(mName).join('・')}）の働きは1対1の計算に入らないので、計算では選ばず、もとの能力ポイント・性格からの変更がいちばん小さい候補にした`,c:ok.map(c=>({label:c.label,sp:c.b.sp,up:c.b.up,dn:c.b.dn,change:dist(c)}))})}
  else if(o.eval&&!BC_NOEVAL&&ok.length>1){
    ok.forEach(c=>c.e=bcEval({...c.b,form:form.no}));
    const sc=ok.filter(c=>c.e);
    if(sc.length){pick=sc.reduce((a,c)=>bcBetter(c.e,a.e)?c:a,sc[0]);
      evid.push({k:'nature',t:'性格・能力ポイントの候補を1対1の計算で比べた（比べた相手は'+bcBenchTxt(b.fmt)+'、点は−2〜+2の平均）'+(b.fmt==='double'?'。1対1の点はダブルの戦い方の評価ではない（味方の補助・範囲技・まもるの読み合いは点に入っていない）':''),c:ok.map(c=>({label:c.label,moves:c.b.moves.slice(),sp:c.b.sp,up:c.b.up,dn:c.b.dn,score:c.e?+c.e.s.toFixed(3):null,pick:c===pick}))})}}
  const nb=pick.b;
  if(nb.moves.join()!==mv.join())fixes.push(`${pick.label}（${mv.filter(id=>!nb.moves.includes(id)).map(mName).join('・')} → ${nb.moves.filter(id=>!mv.includes(id)).map(mName).join('・')}）`);
  fixes.push(`性格・能力ポイントを使う技に合わせた（${pick.label}${pick.e?`：計算の点 ${bcFmtScore(pick.e)}`:''}）`);
  return nb}
/* スロースタート（レビューの指摘 4）：最初の5ターンは素早さ半分だが、6ターン目からはもとの速さ。素早さの能力ポイントが無駄とは限らないので、
   素早さに振る／HPに回す の2つを、比べる相手の素早さ（その相手の自動の型）と抜ける数・HP の差で比べる。
   決め方：6ターン目から抜ける相手が2匹以上増えるなら素早さに振る、そうでなければHPに回す。スロースタートの効果そのものは計算に入っていない */
function bcSlowStart(b,form,fixes,evid,o){
  if(b.ab!=='slow-start'||!b.sp||!o.eval||BC_NOEVAL)return b;
  const bench=bcBench(b.fmt==='double'?'double':'single');if(!bench.length)return b;
  const spd=(sp)=>calcStats(form,sp,b.up??-1,b.dn??-1);
  const cur=b.sp.slice(),alt=b.sp.slice();
  /* もう一方の案：素早さに振っていればHP→防御→特防へ移す、振っていなければHPの分を素早さへ移す */
  if(cur[5]>2)bcSpill(alt,5,[0,2,4]);
  else{const mvAmt=Math.min(32-cur[5],Math.max(0,cur[0]-2));alt[5]=cur[5]+mvAmt;alt[0]=cur[0]-mvAmt}
  const S=x=>{const st=spd(x);const full=bench.filter(m=>st[5]>m.st[5]).length,half=bench.filter(m=>Math.floor(st[5]/2)>m.st[5]).length;return{spe:st[5],hp:st[0],def:st[2],spdf:st[4],full,half}};
  const a=S(cur),z=S(alt);
  const withSpe=a.spe>=z.spe?{sp:cur,r:a}:{sp:alt,r:z},noSpe=a.spe>=z.spe?{sp:alt,r:z}:{sp:cur,r:a};
  const gain=withSpe.r.full-noSpe.r.full;
  const choose=gain>=2?withSpe:noSpe;
  evid.push({k:'slow-start',t:'スロースタートの素早さの振り方を、比べる相手（'+bcBenchTxt(b.fmt)+'）の素早さで比べた。最初の5ターンは半分の値',n:bench.length,
    rows:[{label:'素早さに振る',sp:withSpe.sp,spe:withSpe.r.spe,halfSpe:Math.floor(withSpe.r.spe/2),outFull:withSpe.r.full,outHalf:withSpe.r.half,hp:withSpe.r.hp},
          {label:'HPに回す',sp:noSpe.sp,spe:noSpe.r.spe,halfSpe:Math.floor(noSpe.r.spe/2),outFull:noSpe.r.full,outHalf:noSpe.r.half,hp:noSpe.r.hp}],pick:choose===withSpe?'素早さに振る':'HPに回す',rule:'6ターン目から抜ける相手が2匹以上増えるなら素早さ'});
  if(choose.sp.join()===cur.join())return b;
  fixes.push(`スロースタート：${choose===withSpe?'素早さ':'HP'}に振った（6ターン目から抜ける相手 ${withSpe.r.full}匹／${noSpe.r.full}匹・${bench.length}匹中、HP ${withSpe.r.hp}／${noSpe.r.hp}）`);
  return{...b,sp:choose.sp.slice()}}
/* ---------- 素早さの能力ポイント（2026/12/03 P2・2026/12/04 P3） ----------
   比べる相手（bcBench の24匹・能力ポイントは仮定）を抜けたままでも、素早さの能力ポイントを減らしてよいとは限らない（相手の振り方・同速・おいかぜ・スカーフ）。
   そこで、ポケモン全体（P＋MEGAP、mvpLegal が illegal でないもの）の 最速・準速・無振り・最遅 の素早さ（最速・準速は1.5倍・2倍も）と、
   比べる相手の型の素早さを「基準」にし、自分の素早さ×1・1.5・2（そのまま／スカーフ・1段階上／2段階上・おいかぜ・天気の特性）と基準の関係
   （速い・同速・遅い）が1つも変わらない範囲でだけ減らす（bcSpdFloor）。基準は「M-D で使えると確認できた」（ok）と「未確認の姿・メガストーン」（ok:false）を分けて記録し、
   下げるかどうかは両方を守る（未確認を理由に下げることはしない）。浮いた分は HP・防御・特防へ移し、場面ごとの受けるダメージ・与えるダメージ（bcSpdVec）が
   どれも悪くならず1つ以上良くなるときだけ採る（パレート改善。証明できなければ元のまま）。計算の途中で失敗したら0として数えず「比べられない」にする。
   トリックルーム・素早さで威力が変わる技（ジャイロボール・エレキボール）・集計で見えている型（keepNature/keepMoves）・スロースタートは対象にしない */
const BC_SPD_SPREADS=[['最速',32,1.1],['準速',32,1],['無振り',0,1],['最遅',0,0.9]];
const BC_SPD_SELF=[1,1.5,2];
/* ダブル：計算に入れる場面（当サイトの計算で確かめた補正だけ）と、入れない場面 */
const BC_SPD_DBL={supported:['単体技と範囲技（0.75倍）','てだすけ（1.5倍、相手と味方）','フレンドガード（味方、0.75倍）','いかく（攻撃−1段階、相手と味方。いかくに反応する特性の相手は計算しない）',
    '天気（自分か味方の特性で降らせる天気。天気で得をする特性・自分が降らせる特性のとき）','おいかぜ・トリックルームの行動順（reviewedDoubleOrder）','おいかぜ・スカーフ・ランク（素早さ1.5倍・2倍の基準）'],
  unverified:['このゆびとまれ・いかりのこな（技を引きつける）','まもる・ワイドガードの読み合い（防いだ技は0として比べない）','ねこだましのひるみ・先に動く順番の読み合い',
    'さきおくり等の行動順を変える技','味方の特性しだいの特性（プラス・マイナス・バッテリー・パワースポット・はがねのせいしん等）','味方の補助技・味方との組み合わせ']};
const BC_WXN={sun:'晴れ',rain:'雨',sand:'砂嵐',snow:'雪'};
const BC_INTIM_REACT=new Set(['defiant','competitive','clear-body','white-smoke','hyper-cutter','full-metal-body','mirror-armor','inner-focus','oblivious','own-tempo','scrappy','guard-dog','rattled','contrary','simple']);
/* 防御・特防・HPが変わると与えるダメージが変わる技（ボディプレス＝防御、ほかは自分のHP） */
const BC_BULK_OUT=new Set(['bodypress','endeavor','finalgambit','eruption','waterspout','dragonenergy','flail','reversal','counter','mirrorcoat','metalburst','comeuppance','bide']);
const bcGiveDependsBulk=b=>(b.moves||[]).some(id=>BC_BULK_OUT.has(bcKey(id)));
/* M-D で使えると確認できた姿か（メガシンカの姿はメガストーンも確認済み） */
const bcSpdOk=p=>{if(typeof mvpLegal!=='function')return false;const base=p.base?byNo[p.base]:p;if(!base||mvpLegal(base.no).st!=='ok')return false;
  return!p.mega||typeof mvpStoneSt==='function'&&mvpStoneSt(p.stone,base.no)==='ok'};
let BC_SPD_T=null;
function bcSpdTiers(){
  if(BC_SPD_T)return BC_SPD_T;
  const M=new Map(),add=(v,ex)=>{let e=M.get(v);if(!e)M.set(v,e=[]);e.push(ex)};
  let nOk=0,nUn=0;
  for(const p of [...P,...MEGAP]){
    if(typeof mvpLegal==='function'&&mvpLegal(p.no).st==='illegal')continue;
    const B=p.s[5],ok=bcSpdOk(p);if(ok)nOk++;else nUn++;
    BC_SPD_SPREADS.forEach(([lb,ap,n])=>{const v=Math.floor((B+ap+20)*n);add(v,{no:p.no,lb,m:1,ok});
      if(ap===32){add(Math.floor(v*1.5),{no:p.no,lb,m:1.5,ok});add(v*2,{no:p.no,lb,m:2,ok})}})}
  return BC_SPD_T={vals:[...M.keys()].sort((a,b)=>a-b),ex:M,nOk,nUn}}
/* 素早さ so → sn にしたとき関係の変わる基準（extra＝比べる相手の型の素早さ等、{v,ex}） */
function bcSpdLost(so,sn,extra){
  const T=bcSpdTiers(),out=[];
  for(const m of BC_SPD_SELF){const a=Math.floor(m*sn),b=Math.floor(m*so);if(a===b)continue;
    const lo=Math.min(a,b),hi=Math.max(a,b);
    for(const v of T.vals){if(v<lo)continue;if(v>hi)break;out.push({v,self:m,ex:T.ex.get(v)})}
    (extra||[]).forEach(x=>{if(x.v>=lo&&x.v<=hi)out.push({v:x.v,self:m,ex:[x.ex]})})}
  return out}
/* 関係の変わる種類の数：確認済み・未確認を分ける（同じ種類が両方に入ることはない） */
const bcSpdLostSp=l=>{const ok=new Set(),un=new Set();l.forEach(x=>x.ex.forEach(e=>(e.ok?ok:un).add(e.no)));return{ok:ok.size,un:un.size}};
const bcSpdOf=(form,b,k)=>{const sp=b.sp.slice();sp[5]=k;return calcStats(form,sp,b.up??-1,b.dn??-1)[5]};
const bcSpdBenchT=fmt=>bcBench(fmt==='double'?'double':'single').map(o=>({v:o.st[5],ex:{no:o.p.no,lb:'比べる相手の型',m:1,ok:true}}));
/* 関係を1つも変えずに下げられる最小の素早さの能力ポイント（下げるほど変わる基準は増えるので、上から1つずつ） */
function bcSpdFloor(form,b,extra){
  if(!b.sp)return null;
  const so=bcSpdOf(form,b,b.sp[5]);let k=b.sp[5],lost=[];
  for(let x=b.sp[5]-1;x>=0;x--){const l=bcSpdLost(so,bcSpdOf(form,b,x),extra);if(l.length){lost=l;break}k=x}
  return{k,so,sn:bcSpdOf(form,b,k),firstLost:lost}}
const bcSpdLostTxt=l=>{const seen=new Set(),t=[];
  const add=(x,e)=>{const s=`${(byNo[e.no]||{}).n||e.no}（${e.lb}${e.m!==1?`×${e.m}`:''}${e.ok?'':'・M-D で使えるか未確認'}）`+(x.self!==1?`にこちら×${x.self}で`:'');if(!seen.has(s)){seen.add(s);t.push(s)}};
  /* 確認済みの相手を先に */
  for(const ok of [true,false])for(const x of l)for(const e of x.ex)if(!!e.ok===ok)add(x,e);
  return t};
/* 役わりで対象にしない理由（null＝対象） */
function bcSpdRole(b,o){
  if(!b.sp||!(b.sp[5]>0))return'no-speed-ap';
  if(bcHas(b.moves,'trickroom')||b.dn===5)return'trick-room';
  if(bcHas(b.moves,'gyroball')||bcHas(b.moves,'electroball'))return'speed-power-move';
  if(b.ab==='slow-start')return'slow-start';
  if(o&&(o.keepNature||o.keepMoves))return'observed';
  return null}
/* 比べる相手の攻撃の振り方（仮定の型のほかに、攻撃・特攻を最大＋上がる性格、攻撃に振らない） */
function bcOppVars(o){
  const v=(sp,up,dn,lb)=>{const st=calcStats(o.p,sp,up,dn);return{...o,st:[o.st[0],st[1],o.st[2],st[3],o.st[4],o.st[5]],stg:{...o.stg},bcVar:lb}};
  return[{...o,stg:{...o.stg},bcVar:'仮定の型'},v([2,32,0,32,0,0],1,3,'攻撃最大（上がる性格）'),v([2,32,0,32,0,0],3,1,'特攻最大（上がる性格）'),v([2,0,0,0,0,0],-1,-1,'攻撃・特攻に振らない')]}
/* 場面。side：take＝受けるダメージだけ・give＝与えるダメージだけ・無し＝両方。oppStg/meStg＝攻撃する側のランク、wx＝天気 */
function bcScen(b){
  if(b.fmt!=='double')return[{lb:'1対1',o:{}}];
  const D={format:'double'},S=[{lb:'ダブル・単体技',o:{...D}},{lb:'ダブル・範囲技',o:{...D,spread:true}},
    {lb:'ダブル・相手のてだすけ',o:{...D,spread:true,helpingHand:true},side:'take'},{lb:'ダブル・味方のてだすけ',o:{...D,spread:true,helpingHand:true},side:'give'},
    {lb:'ダブル・味方のフレンドガード',o:{...D,spread:true,friendGuard:true},side:'take'},
    {lb:'ダブル・味方のいかく',o:{...D,spread:true},side:'take',atkStg:{atk:-1}},{lb:'ダブル・相手のいかく',o:{...D,spread:true},side:'give',atkStg:{atk:-1}}];
  /* 天気：自分が降らせる特性、または味方の天気で得をする特性のときだけ */
  const wk=WSET[b.ab]||WSPD[b.ab]||(typeof WX_GAIN!=='undefined'&&Object.keys(WX_GAIN).find(k=>WX_GAIN[k].includes(b.ab)))||null;
  if(wk)S.push({lb:`ダブル・${BC_WXN[wk]}（${WSET[b.ab]?'自分の特性':'味方が降らせる'}）`,o:{...D,spread:true},wx:wk});
  return S}
const bcUnsup=m=>!m||(typeof CALC_UNIMPL!=='undefined'&&CALC_UNIMPL.includes(m.ab))||(typeof CALC_UNVERIFIED!=='undefined'&&CALC_UNVERIFIED[m.ab])||(typeof CALC_UNIMPL_IT!=='undefined'&&CALC_UNIMPL_IT.includes(m.item));
/* 1つの場面のダメージ（最大の乱数・最大の当たる回数＝受ける、最小の乱数・最小の当たる回数＝与える）。null＝計算に入れない（計算に入っていない特性・持ち物、いかくに反応する特性）。
   計算の途中の失敗は投げる（0として数えない） */
function bcDmg(x,mv,d,s,side){
  if(bcUnsup(x)||bcUnsup(d))return null;
  if(s.atkStg&&mv.cls===0&&BC_INTIM_REACT.has(x.ab))return null;
  const at=s.atkStg&&mv.cls===0?{...x,stg:{...x.stg,...s.atkStg}}:x;
  const dg=d.disg;d.disg=false;const wx=B.weather;B.weather=s.wx?{k:s.wx,t:5}:null;
  try{const cd=hitCountDist(at,mv,d,{}),cs=cd.map(z=>z[0]),c=side==='take'?Math.max(...cs):Math.min(...cs);
    const v=bhits(at,mv,d,{r:side==='take'?100:85,nHits:c,...s.o}).total;
    if(!Number.isFinite(v))throw new Error('damage is not finite');return v/d.max}
  finally{d.disg=dg;B.weather=wx}}
const BC_AP_MEMO=new Map(),BC_OPPV=new WeakMap();
/* 受けるダメージ（相手×振り方×場面、相手のいちばん痛い技）と与えるダメージ（相手×場面、こちらのいちばん痛い技）を並べる。
   lab＝各要素の説明（場面・相手・振り方）。skip＝計算に入れなかった数。err＝計算の失敗（1つでもあれば比べない）。
   give0：与えるダメージが変わらない（攻撃・特攻・技・持ち物が同じで、防御・HPで威力の変わる技が無い）ときは前の結果を使う */
function bcSpdVec(form,b,give0){
  const fmt=b.fmt==='double'?'double':'single',bench=bcBench(fmt),set=bcToSet(b),a=mkMon(form,'me',set);
  const take=[],give=[],labT=[],labG=[];let skip=0,err=0;
  const best=(x,mvs,d,s,side)=>{let w=null;for(const mv of mvs||[]){if(!mv||mv===PROT||!MV[mv.id])continue;
    let v;try{v=bcDmg(x,mv,d,s,side)}catch(e){err++;continue}if(v==null)continue;w=w==null?v:Math.max(w,v)}return w};
  for(const o of bench)for(const s of bcScen(b)){
    if(s.side!=='give'){let vs=BC_OPPV.get(o);if(!vs)BC_OPPV.set(o,vs=bcOppVars(o));
      for(const x of vs){const w=best(x,x.moves,a,s,'take');if(w==null)skip++;take.push(w);labT.push({s:s.lb,no:o.p.no,v:x.bcVar})}}
    if(s.side!=='take'&&!give0){const g=best(a,a.moves,o,s,'give');if(g==null)skip++;give.push(g);labG.push({s:s.lb,no:o.p.no})}}
  return{take,give:give0?give0.give:give,labT,labG:give0?give0.labG:labG,n:bench.length,src:bench.src,skip,err:err+(give0?give0.err:0),hp:a.max}}
/* x が y より良いか：比べられる要素（両方 null でない）がどれも悪くなく、1つ以上良い。失敗（err）があれば比べない（false）。戻り値＝良くなった数 */
function bcSpdDom(x,y){
  if(!x||!y||x.err||y.err||x.take.length!==y.take.length||x.give.length!==y.give.length)return false;
  let better=0,n=0;
  for(let i=0;i<x.take.length;i++){if(x.take[i]==null||y.take[i]==null)continue;n++;if(x.take[i]>y.take[i]+1e-12)return false;if(x.take[i]<y.take[i]-1e-12)better++}
  for(let i=0;i<x.give.length;i++){if(x.give[i]==null||y.give[i]==null)continue;n++;if(x.give[i]<y.give[i]-1e-12)return false;if(x.give[i]>y.give[i]+1e-12)better++}
  return n&&better>0?better:false}
/* 能力ポイント f を base の HP・防御・特防へ（各32まで）。f が8以下なら全部の分け方、それより多ければ 全部HP／防御／特防・半分ずつ・HP×防御とHP×特防の小さい方を大きく */
function bcApAllocs(form,b,base,f){
  const room=[0,2,4].map(i=>32-base[i]),out=[],seen=new Set();
  f=Math.min(f,room[0]+room[1]+room[2]);if(f<=0)return out;
  const push=(h,d,s)=>{if(h>room[0]||d>room[1]||s>room[2]||h+d+s!==f)return;const sp=base.slice();sp[0]+=h;sp[2]+=d;sp[4]+=s;const key=sp.join();if(seen.has(key))return;seen.add(key);out.push(sp)};
  if(f<=8){for(let h=0;h<=f;h++)for(let d=0;d+h<=f;d++)push(h,d,f-h-d)}
  else{push(f,0,0);push(0,f,0);push(0,0,f);push(0,f>>1,f-(f>>1));
    const sp=base.slice();let r=f;while(r>0){const st=calcStats(form,sp,b.up??-1,b.dn??-1);if(![0,2,4].some(i=>sp[i]<32))break;
      const i=st[2]<=st[4]?(sp[2]<32?2:sp[0]<32?0:4):(sp[4]<32?4:sp[0]<32?0:2);sp[i]++;r--}push(sp[0]-base[0],sp[2]-base[2],sp[4]-base[4])}
  return out}
const bcBulkPr=(form,b,sp)=>{const st=calcStats(form,sp,b.up??-1,b.dn??-1);return Math.min(st[0]*st[2],st[0]*st[4])};
/* 候補の能力ポイントのうち、元より良い（bcSpdDom）もの。その中で、ほかの候補に負けないもの（パレート）を残し、
   HP×防御とHP×特防の小さい方がいちばん大きいものを既定にする（ほかのパレートの候補は front に残し、画面の「ほかの案」で見せる）。無ければ null＝元のまま */
function bcParetoPick(form,b,sps){
  const key=JSON.stringify([form.no,b.ab,b.item,b.moves,b.sp,b.up,b.dn,b.fmt,sps]);
  if(BC_AP_MEMO.has(key))return BC_AP_MEMO.get(key);
  const v0=bcSpdVec(form,b),g0=bcGiveDependsBulk(b)?null:v0,C=sps.map(sp=>({sp,v:bcSpdVec(form,{...b,sp},g0)}));
  const dom=C.filter(c=>bcSpdDom(c.v,v0)),front=dom.filter(c=>!dom.some(z=>z!==c&&bcSpdDom(z.v,c.v)));
  const row=c=>({sp:c.sp,better:bcSpdDom(c.v,v0)||0,err:c.v.err});
  const pick=front.length?front.reduce((a,c)=>bcBulkPr(form,b,c.sp)>bcBulkPr(form,b,a.sp)?c:a,front[0]):null;
  const R={v0,pick,better:pick?bcSpdDom(pick.v,v0):0,front:front.map(row),cands:C.map(row),err:v0.err};BC_AP_MEMO.set(key,R);return R}
function bcFixSpeed(b,form,fixes,evid,o){
  if(!o.eval||BC_NOEVAL)return b;
  const why=bcSpdRole(b,o);if(why)return b;
  const extra=bcSpdBenchT(b.fmt),fl=bcSpdFloor(form,b,extra);
  if(fl.k>=b.sp[5]){
    const n=bcSpdLostSp(fl.firstLost);
    evid.push({k:'speed',keep:true,lostOk:n.ok,lostUn:n.un,t:`素早さの能力ポイント（${b.sp[5]}）を1減らすだけで、素早さの関係が変わる相手がいるので元のまま（M-D で使えると確認できた${n.ok}種・未確認${n.un}種）：${bcSpdLostTxt(fl.firstLost).slice(0,4).join('・')}`});
    return b}
  BC_NOEVAL++;
  try{
    const base=b.sp.slice();base[5]=fl.k;
    const R=bcParetoPick(form,b,bcApAllocs(form,b,base,b.sp[5]-fl.k));
    const ev={k:'speed',from:b.sp[5],to:fl.k,so:fl.so,sn:fl.sn,thresholds:bcSpdTiers().vals.length,benchSrc:R.v0.src&&R.v0.src.txt,doubles:b.fmt==='double'?BC_SPD_DBL:null,cands:R.cands,err:R.err};
    if(!R.pick){evid.push({...ev,keep:true,t:R.err?'計算の途中で失敗した場面があり、比べられないので元のまま':'素早さを下げても素早さの関係は変わらないが、浮いた能力ポイントの移し先のどれも、受けるダメージ・与えるダメージで元より良いと言えないので元のまま'});return b}
    evid.push({...ev,pick:R.pick.sp,front:R.front,t:`素早さの能力ポイントを${b.sp[5]}→${fl.k}（素早さ ${fl.so}→${fl.sn}）にしても、ポケモン全体（M-D で使えると確認できた姿と未確認の姿）の最速・準速・無振り・最遅（×1・1.5・2）と比べる相手の型との素早さの関係はこちら×1・1.5・2で変わらない。浮いた分の移し先は、元より受けるダメージがどれも増えず減るもの（パレート改善）のうち、HP×防御とHP×特防の小さい方がいちばん大きいもの`});
    fixes.push(`素早さの能力ポイントを${b.sp[5]}→${fl.k}にし、${b.sp[5]-fl.k}を耐久へ（素早さの関係はどれも変わらない。受けるダメージが減る場面 ${R.better}件）`);
    return{...b,sp:R.pick.sp.slice()}
  }catch(e){return b}finally{BC_NOEVAL--}}
/* 使っていない能力ポイント（合計66未満。例：bcSpread の受けの型は HP の2を32で上書きして64）を HP・防御・特防へ。
   素早さ・攻撃・特攻には足さない（素早さの関係・トリックルームを変えないため）。元より良いと計算で言えるときだけ（集計の型は変えない） */
function bcFillAP(b,form,fixes,evid,o){
  if(!o.eval||BC_NOEVAL||!b.sp||o.keepNature||o.keepMoves)return b;
  const tot=b.sp.reduce((t,v)=>t+v,0),f=66-tot;if(f<=0)return b;
  BC_NOEVAL++;
  try{
    const R=bcParetoPick(form,b,bcApAllocs(form,b,b.sp.slice(),f));
    const ev={k:'ap-fill',total:tot,free:f,benchSrc:R.v0.src&&R.v0.src.txt,doubles:b.fmt==='double'?BC_SPD_DBL:null,cands:R.cands,err:R.err};
    if(!R.pick){evid.push({...ev,keep:true,t:R.err?`計算の途中で失敗した場面があり、使っていない能力ポイント（${f}）の移し先を比べられないので元のまま`:`使っていない能力ポイント（${f}）の移し先のどれも、受けるダメージで元より良いと言えないので元のまま`});return b}
    evid.push({...ev,pick:R.pick.sp,front:R.front,t:`使っていない能力ポイント（${f}）を HP・防御・特防へ。元より受けるダメージがどれも増えず減るもの（パレート改善）のうち、HP×防御とHP×特防の小さい方がいちばん大きいもの（ほかの案は front）`});
    fixes.push(`使っていない能力ポイント${f}を耐久へ（合計 ${tot}→${tot+f}。受けるダメージが減る場面 ${R.better}件）`);
    return{...b,sp:R.pick.sp.slice()}
  }catch(e){return b}finally{BC_NOEVAL--}}
/* ダブルの行動順（reviewedDoubleOrder）：比べる相手ごとに、こちらと相手の優先度0のいちばん強い攻撃技で、通常・自分側おいかぜ・相手側おいかぜ・トリックルームの4つ。
   先に動ける相手の数。計算できない組（reviewedDoubleOrder が null）は数えない */
const BC_DBL_FIELDS=[['通常',{}],['自分側おいかぜ',{ownTailwind:true}],['相手側おいかぜ',{oppTailwind:true}],['トリックルーム',{trickRoom:true}]];
function bcDblOrder(form,b){
  if(b.fmt!=='double'||typeof reviewedDoubleOrder!=='function')return null;
  const a=mkMon(form,'me',bcToSet(b)),m=a.moves.find(x=>x&&x!==PROT&&MV[x.id]&&!x.pri);if(!m)return null;
  return BC_DBL_FIELDS.map(([lb,f])=>{let first=0,tie=0,n=0;
    for(const o of bcBench('double')){const nmv=(o.moves||[]).find(x=>x&&x!==PROT&&MV[x.id]&&!x.pri);if(!nmv)continue;const r=reviewedDoubleOrder(a,m,o,nmv,f);if(!r)continue;n++;if(r.order>0)first++;else if(r.order===0)tie++}
    return{lb,first,tie,n}})}
/* 能力ポイントのほかの案（2026/12/04 P3。画面の「能力ポイントのほかの案」と監査。型は変えない）。
   ①素早さを比べる相手だけを抜ける最小まで下げて耐久へ ②素早さを0にして耐久へ（トリックルーム・素早さで威力の変わる技の型は除く）
   ③耐久の能力ポイント（HP以外）を防御だけ・特防だけに寄せる。どの案も、元の型と場面ごとに比べ、
   良くなるところ（受けるダメージ・与えるダメージ、1回耐えられるようになる相手）と悪くなるところ（同・素早さの関係〔確認済み・未確認〕・ダブルの行動順）を書く。
   元より良いと言える案（better）・交換になる案（tradeoff）だけを残し、悪いだけの案は出さない。重みを付けた点は使わない */
function bcApAlts(b){
  const form=byNo[b.form||b.no];if(!form||!b.sp)return null;
  b={...b,fmt:b.fmt==='double'?'double':'single'};
  BC_NOEVAL++;
  try{
    const v0=bcSpdVec(form,b);if(v0.err)return{err:v0.err,alts:[]};
    /* 比べられる場面が1つも無い（自分の特性・持ち物が計算に入っていない等）：比べていないので「案がない」とは書かない */
    if(!v0.take.some(x=>x!=null)&&!v0.give.some(x=>x!=null)){const a=mkMon(form,'me',bcToSet(b)),why=[];
      if(bcUnsup({ab:a.ab}))why.push(`特性「${(typeof ABN!=='undefined'&&ABN[a.ab])||a.ab}」`);if(a.item&&bcUnsup({item:a.item}))why.push(`持ち物「${(typeof ITEMN!=='undefined'&&ITEMN[a.item])||a.item}」`);
      return{uncomparable:true,why,skip:v0.skip,alts:[]}}
    const ord0=bcDblOrder(form,b),extra=bcSpdBenchT(b.fmt),so=bcSpdOf(form,b,b.sp[5]);
    const C=[],seen=new Set([b.sp.join()]);
    const add=(kind,label,sp)=>{if(!sp||seen.has(sp.join())||sp.some(v=>v<0||v>32)||sp.reduce((t,v)=>t+v,0)>66)return;seen.add(sp.join());C.push({kind,label,sp})};
    const toBulk=(k,kind,label)=>{const base=b.sp.slice();base[5]=k;const al=bcApAllocs(form,b,base,b.sp[5]-k);
      const by=(i,j)=>al.length?al.reduce((x,c)=>{const s=calcStats(form,c,b.up??-1,b.dn??-1),t=calcStats(form,x,b.up??-1,b.dn??-1);return s[0]*s[i]>t[0]*t[i]?c:x},al[0]):null;
      add(kind,label+'（防御寄り）',by(2));add(kind,label+'（特防寄り）',by(4))};
    const role=bcSpdRole(b,null);
    if(b.sp[5]>0&&role!=='trick-room'&&role!=='speed-power-move'){
      const bm=bcBenchmark(b);if(bm&&bm.spNeed!=null&&bm.spNeed<b.sp[5])toBulk(bm.spNeed,'speed','素早さを比べる相手だけを抜ける最小（'+bm.spNeed+'）にして耐久へ');
      if(b.sp[5]>0)toBulk(0,'speed0','素早さを0にして耐久へ')}
    const bulk=b.sp[2]+b.sp[4];
    if(bulk>0){const x=b.sp.slice();x[2]=Math.min(32,bulk);x[4]=bulk-x[2];add('bulk','HP以外の耐久を防御に寄せる',x);
      const y=b.sp.slice();y[4]=Math.min(32,bulk);y[2]=bulk-y[4];add('bulk','HP以外の耐久を特防に寄せる',y)}
    const g0=bcGiveDependsBulk(b)?null:v0,out=[];
    for(const c of C){
      const nb={...b,sp:c.sp},v=bcSpdVec(form,nb,c.kind==='bulk'||c.sp[5]===b.sp[5]?g0:null);
      /* 素早さを変える案は与えるダメージも計算し直す（素早さで威力が変わる技は対象外にしているが、念のため） */
      if(v.err){out.push({...c,err:v.err});continue}
      const sn=bcSpdOf(form,nb,c.sp[5]),lost=sn===so?[]:bcSpdLost(so,sn,extra),ls=bcSpdLostSp(lost);
      const grp=(lab,i,acc)=>{const k=lab[i].s;acc[k]=(acc[k]||0)+1};
      const tb={},tw={},gb={},gw={};let surv=0,survLost=0;
      v.take.forEach((t,i)=>{const t0=v0.take[i];if(t==null||t0==null)return;if(t<t0-1e-12)grp(v0.labT,i,tb);if(t>t0+1e-12)grp(v0.labT,i,tw);if(t<1&&t0>=1)surv++;if(t>=1&&t0<1)survLost++});
      v.give.forEach((g,i)=>{const g1=v0.give[i];if(g==null||g1==null)return;if(g>g1+1e-12)grp(v0.labG,i,gb);if(g<g1-1e-12)grp(v0.labG,i,gw)});
      const ord=c.sp[5]===b.sp[5]?ord0:bcDblOrder(form,nb);
      const ordLoss=ord&&ord0?ord.map((r,i)=>({lb:r.lb,from:ord0[i].first,to:r.first,tieFrom:ord0[i].tie,tieTo:r.tie})).filter(r=>r.to!==r.from||r.tieTo!==r.tieFrom):[];
      const better=Object.keys(tb).length||Object.keys(gb).length,worse=Object.keys(tw).length||Object.keys(gw).length||lost.length||ordLoss.some(r=>r.to<r.from);
      const verdict=better&&!worse?'better':better&&worse?'tradeoff':!better&&!worse?'equal':'worse';
      out.push({...c,_v:v,_ord:ord,verdict,spe:[so,sn],lostOk:ls.ok,lostUn:ls.un,lostEx:bcSpdLostTxt(lost).slice(0,5),takeBetter:tb,takeWorse:tw,giveBetter:gb,giveWorse:gw,survNew:surv,survLost,order:ordLoss})}
    /* ほかの案に負ける案（素早さが同じか遅く、ダメージでも負け、ダブルの行動順も多くない）は出さない */
    const ordGE=(y,x)=>!x._ord||!y._ord||x._ord.every((r,i)=>y._ord[i].first>=r.first);
    const keep=out.filter(x=>!x.err&&(x.verdict==='better'||x.verdict==='tradeoff'));
    const front=keep.filter(x=>!keep.some(y=>y!==x&&y.spe[1]>=x.spe[1]&&ordGE(y,x)&&bcSpdDom(y._v,x._v)));
    const strip=x=>{const{_v,_ord,...r}=x;return r};
    return{v0:{n:v0.n,skip:v0.skip,take:v0.take.length,give:v0.give.length},src:v0.src&&v0.src.txt,doubles:b.fmt==='double'?BC_SPD_DBL:null,
      alts:[...front,...out.filter(x=>x.err)].map(strip),
      dropped:out.filter(x=>!x.err&&!front.includes(x)).map(x=>({label:x.label,verdict:keep.includes(x)?'dominated-by-other':x.verdict}))}
  }catch(e){return{crash:e.message,alts:[]}}finally{BC_NOEVAL--}}
/* 画面用：ほかの案の文（読みやすく） */
function bcApAltsHTML(r,cur){
  if(!r)return'<p class="note" style="padding:0">能力ポイントの無い型です。</p>';
  if(r.crash||r.err)return'<p class="note" style="padding:0">計算の途中で失敗した場面があるため、ほかの案を比べられませんでした（0として数えていません）。</p>';
  if(r.uncomparable)return`<p class="note" style="padding:0">この型は${esc(r.why.length?r.why.join('・')+'が':'特性・持ち物などが')}当サイトのダメージ計算に入っていないため、受けるダメージ・与えるダメージで比べられません。ほかの案は出していません（比べた結果ではありません）。元の型は変えていません。</p>`;
  const SNx=['HP','攻撃','防御','特攻','特防','素早さ'],spT=sp=>sp.map((v,i)=>v?`${SNx[i]}${v}`:'').filter(Boolean).join('・');
  const cnt=o=>Object.entries(o).map(([k,n])=>`${k.replace(/^ダブル・/,'')} ${n}件`).join('、');
  const rows=r.alts.filter(a=>!a.err).map(a=>`<div class="apalt"><b>${esc(a.label)}</b>：${esc(spT(a.sp))}<span class="atag" style="margin-left:6px">${a.verdict==='better'?'元より良い':'交換'}</span>
    <ul class="gtips">${Object.keys(a.takeBetter).length?`<li>良くなる：受けるダメージが減る（${esc(cnt(a.takeBetter))}）${a.survNew?`。1回耐えられるようになる場面 ${a.survNew}件`:''}</li>`:''}
    ${Object.keys(a.giveBetter).length?`<li>良くなる：与えるダメージが増える（${esc(cnt(a.giveBetter))}）</li>`:''}
    ${Object.keys(a.takeWorse).length?`<li>悪くなる：受けるダメージが増える（${esc(cnt(a.takeWorse))}）${a.survLost?`。1回耐えられなくなる場面 ${a.survLost}件`:''}</li>`:''}
    ${Object.keys(a.giveWorse).length?`<li>悪くなる：与えるダメージが減る（${esc(cnt(a.giveWorse))}）</li>`:''}
    ${a.lostOk+a.lostUn?`<li>悪くなる：素早さ ${a.spe[0]}→${a.spe[1]}。素早さの関係が変わる種類 M-D で使えると確認できた${a.lostOk}種・未確認${a.lostUn}種（例：${esc(a.lostEx.slice(0,3).join('・'))}）</li>`:''}
    ${a.order.length?`<li>ダブルの行動順（比べる相手のうち先に動ける数）：${esc(a.order.map(o=>`${o.lb} ${o.from}→${o.to}`).join('、'))}</li>`:''}</ul></div>`).join('');
  return(rows||'<p class="note" style="padding:0">元の型より良い・交換になる案はありませんでした。</p>')+
    `<p class="vcap" style="margin:4px 0 0">元の型は変えていません。比べた相手：${esc(r.src||'')}。相手の攻撃の振り方は4通り（仮定の型・攻撃最大・特攻最大・振らない）。点数は付けず、場面ごとに良くなる・悪くなるを数えています。${r.v0&&r.v0.skip?`計算に入っていない特性・持ち物などで比べなかった場面 ${r.v0.skip}件。`:''}</p>`+
    (r.doubles?`<p class="vcap" style="margin:2px 0 0">ダブルで計算に入れた場面：${esc(r.doubles.supported.join('・'))}。入れていない場面：${esc(r.doubles.unverified.join('・'))}。</p>`:'')}
/* 監査用（型は変えない）：比べる相手だけを抜ける最小（bcBenchmark の spNeed）まで下げる案を、全体の素早さの関係・受けるダメージで比べる。
   dominates＝関係が変わらず良くなる／tradeoff＝関係が変わるがダメージは良くなる（どちらが良いかは決められない）／
   mixed＝関係が変わり、ダメージも良くなる所と悪くなる所がある（例：がむしゃらはHPが多いと弱い）／dominated＝関係が変わり、ダメージも元の方が良い／
   not-comparable＝計算に入っていない特性・持ち物などで、比べられる場面が1つも無い（素早さの関係だけ失う）／error＝計算の途中で失敗した（0として数えない） */
function bcSpeedAlt(b){
  const form=byNo[b.form||b.no];if(!form||!b.sp)return null;
  const bm=bcBenchmark(b);if(!bm||bm.spNeed==null||bm.spNeed>=b.sp[5])return{none:true};
  const role=bcSpdRole(b,null);
  BC_NOEVAL++;
  try{
    const so=bcSpdOf(form,b,b.sp[5]),sn=bcSpdOf(form,b,bm.spNeed),lost=bcSpdLost(so,sn,bcSpdBenchT(b.fmt)),ls=bcSpdLostSp(lost);
    const base=b.sp.slice();base[5]=bm.spNeed;const sp0=bcApAllocs(form,b,base,b.sp[5]-bm.spNeed);
    const sp=sp0.length?sp0.reduce((a,c)=>bcBulkPr(form,b,c)>bcBulkPr(form,b,a)?c:a,sp0[0]):base;
    const v0=bcSpdVec(form,b),v1=bcSpdVec(form,{...b,sp});
    if(v0.err||v1.err)return{role,from:b.sp[5],to:bm.spNeed,verdict:'error',err:v0.err+v1.err};
    const gain=bcSpdDom(v1,v0)||0,cmp=(a,b2,f)=>a.filter((x,i)=>x!=null&&b2[i]!=null&&f(x,b2[i])).length;
    return{role,from:b.sp[5],to:bm.spNeed,so,sn,sp,lostN:lost.length,lostSpecies:ls.ok+ls.un,lostOk:ls.ok,lostUn:ls.un,lostEx:bcSpdLostTxt(lost).slice(0,6),gain,
      takeBetter:cmp(v1.take,v0.take,(x,y)=>x<y-1e-12),giveWorse:cmp(v1.give,v0.give,(x,y)=>x<y-1e-12),cases:v0.take.length,skip:v0.skip,
      comparable:v0.take.filter((x,i)=>x!=null&&v1.take[i]!=null).length+v0.give.filter((x,i)=>x!=null&&v1.give[i]!=null).length,
      verdict:!lost.length&&gain?'dominates':!lost.length?'equal':gain?'tradeoff':bcSpdDom(v0,v1)?'dominated':
        !(v0.take.some((x,i)=>x!=null&&v1.take[i]!=null)||v0.give.some((x,i)=>x!=null&&v1.give[i]!=null))?'not-comparable':'mixed'}
  }catch(e){return{crash:e.message}}finally{BC_NOEVAL--}}
/* 特性：エラーが出ない特性を選ぶ。条件つきの特性は、持ち物で条件を満たせるときだけ（満たせないなら別の特性） */
function bcFixAbility(b,form,fixes,o){
  const base=form.base?byNo[form.base]:form,mega=!!form.mega;
  const allowed=mega?[form.ab]:(ABD[base.no]||[]).map(a=>a[0]);
  const fmt=b.fmt||'single';
  const own=form.t||[];
  /* 条件を満たす持ち物：どくぼうそう＝どくどくだま、こんじょう等＝かえんだま（ほのおタイプでなければ）かどくどくだま */
  const orbFor=ab=>{
    if(ab==='toxic-boost')return own.includes('どく')||own.includes('はがね')?null:'toxicorb';
    if(ab==='flare-boost')return own.includes('ほのお')?null:'flameorb';
    if(['guts','quick-feet','marvel-scale'].includes(ab))return!own.includes('ほのお')?'flameorb':(!own.includes('どく')&&!own.includes('はがね')?'toxicorb':null);
    return null};
  const abErr=c=>bcCheck({...c,form:form.no}).filter(x=>x.s===2&&/ABILITY|COND_ABILITY|ORB|FORMAT_ONLY/.test(x.c)).length;
  const tryAb=ab=>{const c={...b,ab};if(abErr(c)===0)return c;const orb=orbFor(ab);
    if(orb&&CH_ITEMS.has(orb)&&(!b.item||!isStone(b.item))){const d={...c,item:orb};if(abErr(d)===0)return d}return null};
  const curBad=abErr(b)>0||(fmt==='single'&&BC_DOUBLES_ONLY.includes(b.ab));
  /* 注意（s=1）の「特性が働かない」（まもるしか変化技の無いいたずらごころ・きのみの無いくいしんぼう等）：
     問題の無いほかの特性を持てるなら、それにする（メガシンカの姿のように1つしか無ければそのまま。注意として残る） */
  const abWarn=c=>bcCheck({...c,form:form.no}).filter(x=>x.ax==='semantic'&&/ABILITY_UNUSED/.test(x.c)).length;
  if(!curBad&&abWarn(b)){
    for(const ab of allowed){if(ab===b.ab||BC_DOUBLES_ONLY.includes(ab))continue;const c={...b,ab};
      if(!abErr(c)&&!abWarn(c)&&!bcCheck({...c,form:form.no}).some(x=>x.ax==='semantic')){fixes.push(`特性を ${ABN[b.ab]||b.ab} から ${ABN[ab]||ab} に変えた（${ABN[b.ab]||b.ab}はこの型の技・持ち物では働かない）`);return c}}
    return b}
  if(!curBad)return b;
  /* いまの特性のまま、持ち物で条件を満たせるか（もとの持ち物が理由のある持ち物なら置きかえない） */
  const keep=!b.item?tryAb(b.ab):null;
  if(keep&&keep.item!==b.item){fixes.push(`${ITEMN[keep.item]}を持たせた（${ABN[b.ab]}は自分が状態異常のときだけ働く）`);return keep}
  for(const ab of allowed){
    if(ab===b.ab||fmt==='single'&&BC_DOUBLES_ONLY.includes(ab))continue;
    const c=tryAb(ab);
    if(c){fixes.push(`特性を ${ABN[b.ab]||b.ab} から ${ABN[ab]||ab} に変えた（前の特性はこの型・この形式では働かない）`);if(c.item!==b.item)fixes.push(`${ITEMN[c.item]}を持たせた（${ABN[ab]}の条件）`);return c}}
  /* いたずらごころ（メガシンカ後の特性で変えられない）：いちばん弱い攻撃技を、先制で意味のある変化技に入れかえる */
  if(b.ab==='prankster'&&!(o&&o.keepMoves)){
    const ls=lsOf(base.no),mv=b.moves.slice();
    const pick=['willowisp','taunt','thunderwave','toxic','encore','spore'].map(k=>ls.find(id=>id&&bcKey(id)===k&&!MV[id])).find(Boolean);
    if(pick&&!mv.includes(pick)){
      let idx=-1,v=1e9;mv.forEach((id,i)=>{if(!MV[id])return;const m=MV[id],x=(m[2]||0)*(own.includes(m[1])?1.5:1);if(x<v){v=x;idx=i}});
      if(idx>=0){fixes.push(`${mName(mv[idx])}を${mName(pick)}に入れかえた（いたずらごころは変化技の先制に働く）`);mv[idx]=pick;return{...b,moves:mv}}}}
  return b}
/* 条件つきの特性を「使える型」に積極的に組み直す：どくぼうそう＝どくどくだま＋からげんき（エラーではないが筋が通る） */
function bcUpgradeAbility(b,form,fixes){
  const base=form.base?byNo[form.base]:form;
  if(form.mega)return b;
  const abs=(ABD[base.no]||[]).map(a=>a[0]);
  if(!abs.includes('toxic-boost'))return b;
  const facade=lsOf(base.no).find(id=>bcKey(id)==='facade'&&MV[id]);
  if(!facade||b.item&&isStone(b.item))return b;
  if(b.ab==='toxic-boost'&&b.item==='toxicorb'&&b.moves.includes(facade))return b;
  /* もとの持ち物に理由があれば（タイプ強化・こだわり等）どくどくだまに置きかえない */
  if(b.item&&b.item!=='toxicorb')return b;
  const own=form.t||[];if(own.includes('どく')||own.includes('はがね'))return b;
  const mv=b.moves.slice();
  if(!mv.includes(facade)){
    let idx=-1,v=1e9;mv.forEach((id,i)=>{if(!MV[id]||id===0||MV[id][4]!==0)return;const m=MV[id],x=(m[2]||0)*(own.includes(m[1])?1.5:1);if(x<v){v=x;idx=i}});
    if(idx<0)return b;mv[idx]=facade}
  fixes.push('どくぼうそう＋どくどくだま＋からげんき（自分がどく状態で威力が上がる型）に組み直した');
  return{...b,ab:'toxic-boost',item:'toxicorb',moves:mv}}
/* 持ち物の問題（こだわり系＋変化技・チョッキ＋変化技・理由のない持ち物・ゲームにない持ち物）：
   外すだけにせず、使える持ち物の候補を作って確かめ、計算で比べて選ぶ（レビューの指摘 5）。
   候補の順：o.prefer（集計でその型に使われている持ち物、割合の高い順）→ 汎用の持ち物。o.avoid（パーティのほかの匹の持ち物）は使わない。
   集計の候補で決まりに合うものがあれば、それを選ぶ（使われている事実を計算の点より先にする）。無ければ汎用の候補を計算で比べる。 */
const BC_ITEM_POOL=['lifeorb','expertbelt','choiceband','choicespecs','choicescarf','assaultvest','focussash','muscleband','wiseglasses','leftovers','sitrusberry','lumberry','shellbell','blacksludge','mentalherb','covertcloak'];
function bcFixItem(b,form,fixes,evid,o){
  if(!b.item||isStone(b.item))return b;
  const abs=new Set([b.ab].filter(Boolean));
  /* 直す理由：持ち物の legal/semantic の問題か、持ち物が原因の strategy の問題（ふんか等＋いのちのたま・タスキとがんじょう等） */
  const errs=bcCheck({...b,form:form.no}).filter(x=>x.s===2&&/^(ITEM_|CHOICE_|AV_|ORB_)/.test(x.c)||x.c==='SASH_REDUNDANT'||x.c==='SASH_HP_COST'||x.c==='HP_HIGH_MOVE_SELF_DAMAGE'&&b.item==='lifeorb');
  if(!errs.length)return b;
  const base=form.base?byNo[form.base]:form,own=form.t||[],avoid=o.avoid||new Set();
  const main=bcMain(form,b.moves);
  const tb=Object.keys(typeof ITEMT!=='undefined'?ITEMT:{}).filter(k=>own.includes(ITEMT[k])&&b.moves.some(id=>MV[id]&&MV[id][1]===ITEMT[k]));
  const legal=it=>it&&it!==b.item&&CH_ITEMS.has(it)&&!isStone(it)&&itemFor(base.no,it)&&bcItemUserOk(it,base)&&!avoid.has(it);
  const cand=[],seen=new Set(),addC=(it,src)=>{if(!legal(it)||seen.has(it))return;seen.add(it);cand.push({it,src})};
  (o.prefer||[]).forEach(it=>addC(it,'usage'));
  [...tb,...BC_ITEM_POOL].forEach(it=>addC(it,'pool'));
  const hard0=bcReport({...b,form:form.no}),soft0=hard0.strategy.length;
  const ok=cand.map(c=>{const nb={...b,item:c.it};const r=bcReport({...nb,form:form.no});return{...c,b:nb,r}}).filter(c=>!c.r.hard&&(errs.every(x=>x.s<2)?c.r.strategy.length<soft0:c.r.strategy.length<=soft0));
  const was=b.item;
  if(!ok.length){fixes.push(`${ITEMN[was]||was}を外した（${errs[0].m}。決まりに合う代わりの持ち物が見つからなかった）`);return{...b,item:null}}
  let pick=ok.find(c=>c.src==='usage');
  if(!pick){
    const canEval=o.eval&&!BC_NOEVAL;
    ok.forEach(c=>{c.e=canEval&&bcModeledItem(c.it)?bcEval({...c.b,form:form.no}):null});
    const sc=ok.filter(c=>c.e);
    pick=sc.length?sc.reduce((a,c)=>bcBetter(c.e,a.e)?c:a,sc[0]):ok[0];
    evid.push({k:'item',t:`${ITEMN[was]||was}の代わりの持ち物を1対1の計算で比べた（比べた相手は${bcBenchTxt(b.fmt)}。計算に入っていない持ち物は点なし${b.fmt==='double'?'。1対1の点はダブルの戦い方の評価ではない（味方の補助・範囲技・まもるの読み合いは点に入っていない）':''}）`,c:ok.map(c=>({item:c.it,score:c.e?+c.e.s.toFixed(3):null,modeled:bcModeledItem(c.it),pick:c===pick}))})}
  fixes.push(`${ITEMN[was]||was}を${ITEMN[pick.it]||pick.it}に変えた（${errs[0].m}。${pick.src==='usage'?'集計でこの型に使われている持ち物のうち決まりに合うもの':pick.e?`代わりの候補を計算で比べて選んだ：点 ${bcFmtScore(pick.e)}`:'計算で比べられない持ち物しか合わなかった'}）`);
  return pick.b}
const BC_SETUP_PREF=['nastyplot','swordsdance','calmmind','bulkup','dragondance','quiverdance','irondefense','cottonguard','tailglow','shiftgear','coil','honeclaws','workup','growth','agility','rockpolish'];
/* 積み技なのに、上がる能力を使う技がない：積み技を、使う側の攻撃技に入れかえる（ボディプレスだけなら防御を上げる技に） */
function bcFixSetup(b,form,fixes,o){
  const mv=b.moves.slice();let changed=false;
  const base=form.base?byNo[form.base]:form;
  if(o&&o.keepMoves)return b;
  mv.forEach((id,i)=>{const k=bcKey(id);if(!BC_SETUP[k]||bcSetupUseful(k,mv,form))return;
    /* まず、上がった能力を使える別の積み技（覚えるもの）にする＝積む役の型が積み技を失わない。無ければ攻撃技 */
    const ls=lsOf(base.no);let rep=null;
    for(const k of BC_SETUP_PREF){const x=ls.find(i=>bcKey(i)===k);if(!x||mv.includes(x))continue;const t=mv.slice();t[i]=x;if(bcSetupUseful(k,t,form)&&BC_SETUP[k].some(y=>y!=='def'&&y!=='spd'?bcSetupUse(t,form)[y]:bcBP(t))){rep=x;break}}
    if(!rep)rep=bcPickAtk(form,mv,bcMain(form,mv));
    if(rep){fixes.push(`${mName(id)}を${mName(rep)}に入れかえた（${mName(id)}で上がる能力を使う技がない）`);mv[i]=rep;changed=true}});
  return changed?{...b,moves:mv}:b}
/* 全部をまとめて直す。1つ直すたびに確かめ直し、悪くなる直しは取り消す。戻り値 {b,fixes,after,report,trace,evid} */
function bcFix(b0,o){
  o={eval:true,...(o||{})};
  const form=byNo[b0.form||b0.no];if(!form)return{b:b0,fixes:[],after:[],trace:[],evid:[]};
  let b={...b0,form:form.no,fmt:b0.fmt==='double'?'double':'single',moves:(b0.moves||[]).slice(),sp:b0.sp?b0.sp.slice():null};
  const fixes=[],trace=[],evid=[];
  const sc=x=>{const r=bcReport(x);return{h:r.hard,s:r.strategy.length,codes:r.all.filter(y=>y.s>0).map(y=>y.c)}};
  const step=(name,fn)=>{
    const before=sc(b),n=fixes.length,ne=evid.length;let nb;
    try{nb=fn(b)}catch(e){trace.push({step:name,crash:e.message});return}
    if(nb===b)return;
    const after=sc(nb);
    if(after.h>before.h||after.h===before.h&&after.s>before.s){fixes.length=n;evid.length=ne;trace.push({step:name,rejected:true,before:before.codes,after:after.codes});return}
    trace.push({step:name,before:before.codes,after:after.codes});b=nb};
  for(let r=0;r<3;r++){
    const n=fixes.length;
    step('setup',x=>bcFixSetup(x,form,fixes,o));
    step('ability',x=>bcFixAbility(x,form,fixes,o));
    step('item',x=>bcFixItem(x,form,fixes,evid,o));
    step('nature',x=>bcFixNature(x,form,fixes,evid,o));
    if(fixes.length===n)break}
  step('upgrade',x=>o.keepMoves?x:bcUpgradeAbility(x,form,fixes));
  step('nature',x=>bcFixNature(x,form,fixes,evid,o));
  step('slow-start',x=>bcSlowStart(x,form,fixes,evid,o));
  step('speed',x=>bcFixSpeed(x,form,fixes,evid,o));
  step('ap-fill',x=>bcFillAP(x,form,fixes,evid,o));
  const report=bcReport(b);
  return{b,fixes,after:report.all,report,trace,evid}}
/* chooseSet の戻り値（moves は技のオブジェクト）を筋の通った型にする。形式（fmt）を受け取る（レビューの指摘 7）。
   計算用の型は攻撃技しか表せないので、変化技を入れる直しは採らない。返す最後の型をもう一度確かめて bcAfter に残し、
   もとの型より legal/semantic の問題が増えるなら、もとの型を返す */
function bcSet(p,set,fmt,det){
  try{
    if(!set||!set.moves||!set.moves.length)return set;
    fmt=fmt==='double'?'double':'single';
    const phys=p.s[1]>=p.s[3],ai=phys?1:3,dsp=[2,0,0,0,0,0];dsp[ai]=32;dsp[5]=32;
    const b={form:p.no,no:p.no,ab:set.ab,item:set.item||null,moves:set.moves.map(m=>m.id),sp:set.sp||dsp,up:set.sp?set.up:ai,dn:set.sp?set.dn:(phys?3:1),fmt};
    const r0=bcReport(b);
    const r=bcFix(b,{eval:!!det&&!BC_NOEVAL});
    let nb=r.b;
    if(nb.moves.some(id=>id!==0&&!MV[id]))nb={...nb,moves:b.moves.slice()};
    const rF=bcReport(nb);
    if(rF.hard>r0.hard||rF.hard===r0.hard&&rF.strategy.length>r0.strategy.length)return{...set,fmt,bcAfter:r0,bcFixes:[],bcEvid:r.evid};
    if(!r.fixes.length)return{...set,fmt,bcAfter:r0,bcEvid:r.evid};
    const out={...set,fmt,ab:nb.ab,moves:nb.moves.map(id=>id===0?PROT:mvObj(id))};
    if(nb.item)out.item=nb.item;else delete out.item;
    if(nb.sp&&JSON.stringify([nb.sp,nb.up,nb.dn])!==JSON.stringify([b.sp,b.up,b.dn])||set.sp){out.sp=nb.sp;out.up=nb.up;out.dn=nb.dn}
    out.bcFixes=r.fixes;out.bcEvid=r.evid;out.bcAfter=rF;
    return out}catch(e){return set}}
/* 型の表示用の形（{ab,item,moves:[番号],sp,up,dn,fmt}）を直して返す。o.prefer・o.avoid は bcFixItem へ。
   返す最後の型を確かめ直し（bcAfter）、もとより悪くなるならもとの型を返す */
function bcApplyPlain(no,x,o){
  try{
    const b={form:no,no,ab:x.ab,item:x.item||null,moves:(x.moves||[]).slice(),sp:x.sp?x.sp.slice():null,up:x.up,dn:x.dn,fmt:x.fmt==='double'?'double':'single'};
    const r0=bcReport(b),r=bcFix(b,{eval:!BC_NOEVAL,...(o||{})});
    if(!r.fixes.length)return x;
    const nb=r.b,rF=bcReport(nb);
    if(rF.hard>r0.hard||rF.hard===r0.hard&&rF.strategy.length>r0.strategy.length)return x;
    return{...x,ab:nb.ab,item:nb.item||undefined,moves:nb.moves,sp:nb.sp||x.sp,up:nb.up??x.up,dn:nb.dn??x.dn,bcFixes:r.fixes,bcEvid:r.evid,bcAfter:rF}
  }catch(e){return x}}
