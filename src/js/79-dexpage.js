/* ===================== 図鑑のページの6つのタブ（2026/11/15 依頼主「Comprehensive Redesign of the Pokémon Detail Page」） =====================
   前の7つ（種族値・解説・実数値・弱点・対策・技・特性）→ 概要・能力・相性・技・特性・型・育成・対策。
   中身は今までの計算と文をそのまま使う：monGuide(p,{parts:true})（39-guide-mons.js）の部品・mxBlocks・movesPanel・breakHTML・calcStats。
   新しい判定・ダメージの式は作らない。姿（メガシンカ等）はそれぞれのページ（#/p/番号）で、その姿のデータだけを出す */
const DP_TABS=['概要','能力','相性','技・特性','型・育成','対策'];
let DPF=null;   /* 型・育成タブの形式（はじめは対戦の形式 FMT） */
const dpList=a=>a.join('・');
const dpTyA=a=>a.map(t=>chip(t)).join('');
/* ---- 1. 概要：どんなポケモンか・強いところ・弱いところ・向いている役割・姿の違い ---- */

/* Evidence-first overview: only measured values, legal ability/move choices and explicit conditions.
   No invented overall strength scores. The deeper tabs retain their existing calculations. */
function dpEvidenceHTML(p,g){
  const abs=(p.base&&p.ab?[[p.ab,0]]:ABD[p.no]||(p.ab?[[p.ab,0]]:[])).map(a=>a[0]);
  const ids=LSD[learnBase(p).no]?.[1]||[];
  const facts={
    'huge-power':'攻撃の実数値が2倍になる。物理技で活かせる。',
    'pure-power':'攻撃の実数値が2倍になる。物理技で活かせる。',
    'water-bubble':'みず技の火力を強化し、ほのお技の被ダメージを半減する。',
    'fur-coat':'物理技に対する耐久を高める。',
    'levitate':'通常はじめん技を無効にする。特性を無視する効果などには注意。',
    'sand-force':'すなあらし中、いわ・じめん・はがね技の威力が上がる。',
    'rough-skin':'接触技を受けると、攻撃した相手のHPを削る。',
    'magic-bounce':'対象となる相手の変化技を跳ね返す。',
    'zero-to-hero':'一度交代して戻るとマイティフォルムで戦える。',
    'stance-change':'攻撃時と防御時の姿で能力が異なる。',
    'emergency-exit':'攻撃を受けHPが半分以下になると交代が発生する場合がある。',
    'prankster':'変化技の優先度が上がる。相手のあくタイプなどには制約がある。',
    'intimidate':'場に出たとき相手の攻撃を下げる。無効化や反応する特性に注意。',
    'multiscale':'HP満タン時に受ける攻撃のダメージを軽減する。',
    'disguise':'最初の対象となる攻撃を受けると姿が変わる。',
    'regenerator':'交代で引くとHPを回復する。',
    'technician':'条件を満たす低威力技を強化する。'
  };
  const special=abs.filter(k=>facts[k]);
  const ordered=[...special,...abs.filter(k=>!special.includes(k))];
  const abRows=ordered.map(k=>'<details class="dp-li"><summary><span class="dp-li-t">'+esc(ABN[k]||k)+'</span><span class="dp-li-c" aria-hidden="true">›</span></summary><p>'+esc(facts[k]||ABDS[k]||'効果は特性の詳細で確認してください。')+'</p></details>').join('');
  const hit=abs.filter(k=>k==='huge-power'||k==='pure-power');
  const raw=calcStats(p,[0,32,0,0,0,0],1,3)[1];
  const bar=(label,v,max)=>'<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 8px;margin:8px 0"><span>'+esc(label)+'</span><b>'+v+'</b><span style="grid-column:1/-1;height:9px;border-radius:6px;background:var(--line);overflow:hidden"><span style="display:block;width:'+Math.min(100,v/max*100)+'%;height:100%;background:var(--acc);border-radius:6px"></span></span></div>';
  const chart=hit.length?'<section class="dp-sec"><h3 class="dp-st">特性で変わる攻撃</h3>'+bar('特性の補正なし',raw,raw*2)+bar(ABN[hit[0]]+'の補正あり',raw*2,raw*2)+'<p class="dp-fn">攻撃上昇補正・能力ポイント32。特性が有効な場合の計算上の攻撃値であり、最終ダメージではありません。</p></section>':'';
  const speed=calcStats(p,[0,0,0,0,0,32],5,1)[5];
  const comparisons=[
    ['water-bubble','みず技の威力補正',2,'みず技を使う場合'],
    ['fur-coat','物理防御の補正',2,'特性が有効な場合'],
    ['ice-scales','特殊技の被ダメージ補正',0.5,'特性が有効な場合'],
    ['multiscale','被ダメージ補正',0.5,'HP満タン時'],
    ['swift-swim','素早さ',2,'雨のとき'],
    ['chlorophyll','素早さ',2,'晴れのとき'],
    ['sand-rush','素早さ',2,'砂嵐のとき'],
    ['slush-rush','素早さ',2,'雪のとき']
  ].filter(([k])=>abs.includes(k));
  const extra=comparisons.map(([k,label,m,cond])=>{
    const isSpeed=label==='素早さ',v=isSpeed?speed:100,max=Math.max(v,v*m);
    return '<details class="dp-li"><summary>'+esc(ABN[k]||k)+'：'+esc(label)+'</summary>'+bar('補正なし',v,max)+bar('補正あり',v*m,max)+'<p class="dp-fn">'+esc(cond)+(isSpeed?'。素早さ上昇補正・能力ポイント32。':'。補正なしを100とした比較。最終ダメージではありません。')+'</p></details>';
  }).join('');
  const mvIds=ids.filter(id=>MV[id]).filter(id=>{const k=MD[id]&&MD[id][3];return ['aquajet','suckerpunch','extremespeed','machpunch','bulletpunch','iceshard','shadowsneak','fakeout','uturn','voltswitch','flipturn','partingshot','trickroom','tailwind','bellydrum','swordsdance','nastyplot','quiverdance','followme','ragepowder','wideguard'].includes(k)});
  const tags=mvIds.slice(0,8).map(id=>'<a class="pill gchip" href="#/move/'+id+'">'+esc(mName(id))+'</a>').join('');
  const form=p.base?byNo[p.base]:null;
  const delta=form?'<section class="dp-sec"><h3 class="dp-st">メガシンカ前後の種族値</h3>'+SN.map((n,i)=>{const a=form.s[i],b=p.s[i],d=b-a;return '<div style="display:grid;grid-template-columns:4em minmax(0,1fr) auto;align-items:center;gap:6px;margin:8px 0"><span>'+n+'</span><span style="height:8px;border-radius:5px;background:var(--line);overflow:hidden"><span style="display:block;height:100%;width:'+Math.abs(d)/Math.max(1,...p.s.map((v,j)=>Math.abs(v-form.s[j])))*100+'%;background:var(--acc)"></span></span><b>'+a+' → '+b+' ('+(d>0?'+':'')+d+')</b></div>'}).join('')+'<p class="dp-fn">棒の長さは変化量の絶対値。合計種族値や特性の効果とは別です。</p></section>':'';
  const statNames=['HP','攻撃','防御','特攻','特防','素早さ'];
  const hasMove=id=>ids.includes(id)&&!!(MV[id]||MD[id]);
  const dragonDance=hasMove(349);
  const priority=ids.filter(id=>MV[id]&&mvObj(id)&&mvObj(id).pri>0&&mvObj(id).cls<2);
  const danceStats=calcStats(p,[2,32,0,0,0,32],1,3);
  const danceChart=dragonDance?'<details class="dp-li"><summary>りゅうのまい：攻撃・素早さの変化</summary>'+[1,5].map(i=>bar(statNames[i]+'（使用前）',danceStats[i],Math.floor(danceStats[i]*1.5))+bar(statNames[i]+'（1回使用後）',Math.floor(danceStats[i]*1.5),Math.floor(danceStats[i]*1.5))).join('')+'<p class="dp-fn">攻撃上昇・特攻下降補正、HP2・攻撃32・素早さ32。ランク0から1へ上昇した場合。特性・持ち物・場の補正なし。</p></details>':'';
  const priorityText=priority.length?'<details class="dp-li"><summary>先制攻撃の選択肢</summary>'+priority.map(id=>'<p>'+esc(mName(id))+'：優先度 +'+mvObj(id).pri+'</p>').join('')+'<p class="dp-fn">技の成功条件や優先度の高い相手の技、先制技を防ぐ効果に注意。</p></details>':'';
  const formatMoves=(label,entries)=>{
    const rows=entries.filter(([id])=>hasMove(id)).map(([id,why])=>'<p><a href="#/move/'+id+'">'+esc(mName(id))+'</a>：'+esc(why)+'</p>').join('');
    return rows?'<details class="dp-li"><summary>'+label+'</summary>'+rows+'</details>':'';
  };
  const singleRoles=formatMoves('シングル：戦い方の候補',[[349,'攻撃と素早さを上げる積み技'],[14,'攻撃を2段階上げる積み技'],[417,'特攻を2段階上げる積み技'],[245,'優先度+2の攻撃技。無効タイプなどに注意']]);
  const doubleRoles=formatMoves('ダブル：味方と連携する技',[[366,'味方側の素早さを上げる'],[433,'同じ優先度内の素早さ順を逆転させる'],[266,'対象となる相手の技を自分に引き寄せる'],[476,'対象となる相手の技を自分に引き寄せる。粉技無効の相手などに注意'],[469,'対象となる範囲攻撃から味方側を守る'],[252,'場に出た最初のターンに使える先制技。ひるみ無効などに注意']]);
  const bellyStats=calcStats(p,[32,32,0,0,2,0],1,3);
  const bellyRaw=bellyStats[1];
  const bellyChart=hasMove(187)?'<details class="dp-li"><summary>はらだいこ：攻撃の変化</summary>'+bar('使用前（特性補正なし）',bellyRaw,bellyRaw*(hit.length?8:4))+bar('成功後（攻撃ランク+6）',bellyRaw*4,bellyRaw*(hit.length?8:4))+(hit.length?bar('成功後・'+ABN[hit[0]]+'有効時',bellyRaw*8,bellyRaw*8):'')+'<p class="dp-fn">攻撃上昇・特攻下降補正、HP32・攻撃32・特防2。使用に必要なHPが残っている場合に限ります。攻撃への補正を比較しており、最終ダメージではありません。</p></details>':'';
  const moveEvidence=danceChart+bellyChart+priorityText+singleRoles+doubleRoles;
  const strengths=[];
  if(hit.length) strengths.push([ABN[hit[0]]+'で攻撃2倍','特性が有効な場合の攻撃補正。最終ダメージとは異なります。']);
  if(abs.includes('multiscale')) strengths.push(['HP満タン時のダメージ軽減','マルチスケイル選択時、HP満タンで対象の攻撃を受ける場合。']);
  if(dragonDance) strengths.push(['攻撃と素早さを同時に強化','りゅうのまい採用時、成功すると各1段階上昇。']);
  if(hasMove(187)) strengths.push(['攻撃ランクを最大まで上げる','はらだいこ採用時。最大HPの半分を消費するため残りHPに注意。']);
  if(hasMove(245)) strengths.push(['優先度+2の先制攻撃','しんそく採用時。無効タイプや先制技を防ぐ効果に注意。']);
  else if(hasMove(453)) strengths.push(['優先度+1の先制攻撃','アクアジェット採用時。無効化や先制技を防ぐ効果に注意。']);
  if(abs.includes('inner-focus')) strengths.push(['ひるみ・いかくに対処','せいしんりょく選択時。']);
  if(hasMove(366)) strengths.push(['味方側の素早さを強化','おいかぜ採用時。']);

  const moveText=ids=>ids.map(mName).join('・');
  const weather=abs.find(k=>WSET[k]), weatherSpeed=abs.find(k=>WSPD[k]);
  const hasAttack=ids.some(id=>MV[id]&&mvObj(id).cls<2&&mvObj(id).pow>0);
  const doubles=[[366,'味方側の素早さを上げる'],[266,'単体技を引き寄せて味方を守る'],[476,'粉技が効く相手の単体技を引き寄せる'],[469,'対象となる範囲攻撃から味方側を守る'],[252,'場に出た最初のターンに相手のひるみを狙う']].find(([id])=>hasMove(id));
  const pivot=ids.find(id=>GM_PIV.includes(MD[id]?.[3]));
  const heal=ids.find(id=>['recover','roost','slackoff','milkdrink','softboiled'].includes(MD[id]?.[3]));
  const attack=g?.mvParts.find(([label])=>label==='タイプ一致の主力技')?.[2]?.slice(0,2)||
    ids.filter(id=>MV[id]&&mvObj(id).pow>0&&mvObj(id).cls<2&&p.t.includes(mvObj(id).t)).slice(0,2);

  const whenAbility=k=>ABN[k]+(abs.length>1?'を選ぶと、':'で、');
  let headline='', caution='';
  if(weather){
    headline=whenAbility(weather)+'登場時に天気を'+GM_WN[WSET[weather]]+'にできる。天気で効果が変わる技や特性を持つ味方と組める。';
    caution='天気を書き換えられると、その天気に依存する効果は失われる。';
    strengths.unshift(['登場時に天気を変える',ABN[weather]+'の効果。']);
  }else if(hit.length){
    headline=ABN[hit[0]]+'が有効なら、攻撃の実数値が2倍になり、物理技を強化できる。';
    if(hasMove(187))headline+='はらだいこで攻撃を上げる選択肢があり'+(hasMove(453)?'、アクアジェットで先制を狙える。':'ます。');
    else if(attack.length)headline+='タイプ一致技の例は'+moveText(attack)+'。';
    if(hasMove(187))caution='はらだいこは最大HPの半分を消費する。使用に必要なHPを残すこと。';
  }else if(abs.includes('multiscale')&&dragonDance){
    headline=whenAbility('multiscale')+'HP満タンで受ける攻撃のダメージを軽減できる。りゅうのまいを採用すれば、攻撃と素早さを上げられる。';
    caution='HPが満タンでなければマルチスケイルの軽減は発動しない。';
  }else if(special.length){
    const k=special[0];
    headline=ABN[k]+(abs.length>1?'を選んだ場合：':'：')+facts[k];
    if(k==='regenerator'&&pivot!=null)headline+=mName(pivot)+'で攻撃しながら交代を狙える。';
    else if((k==='intimidate'||k==='prankster')&&doubles)headline+='ダブルでは、'+mName(doubles[0])+'で'+doubles[1]+'選択肢がある。';
    else if(k==='stance-change')headline+='攻撃技を使うとブレードフォルムになる。'+(ids.some(id=>MD[id]?.[3]==='kingsshield')?'キングシールドでシールドフォルムに戻れる。':'');
    else if(attack.length){const classes=[...new Set(attack.map(id=>mvObj(id).cls===0?'物理':'特殊'))].join('・');headline+=classes+'のタイプ一致技には'+moveText(attack)+'がある。'}
    strengths.unshift([ABN[k]+'の効果',facts[k]]);
  }else if(weatherSpeed){
    headline=whenAbility(weatherSpeed)+GM_WN[WSPD[weatherSpeed]]+'のときに素早さが2倍になる。';
    if(attack.length)headline+='タイプ一致技の例は'+moveText(attack)+'。';
    caution='発動に必要な天気を維持できる間だけ、素早さの補正を受ける。';
  }else if(hasMove(433)&&g?.roles[0]?.k==='tr'){
    headline='トリックルームを採用すると、同じ優先度の中で行動順が逆転し、素早さの低い味方が先に動ける。';
    caution='トリックルームは優先度が低く、使用するターンも効果時間に含まれる。';
  }else if(doubles&&(!attack.length||g?.roles[0]?.k==='support'||g?.roles[0]?.k==='double')){
    headline='ダブルでは、'+mName(doubles[0])+'で'+doubles[1]+'選択肢がある。';
  }else if(attack.length){
    const classes=[...new Set(attack.map(id=>mvObj(id).cls===0?'物理':'特殊'))].join('・');
    headline=classes+'のタイプ一致技で攻める選択肢があり、習得例は'+moveText(attack)+'。';
    if(dragonDance)headline+='りゅうのまいを採用すると、攻撃と素早さを同時に上げられる。';
    else if(pivot!=null)headline+=mName(pivot)+'を採用すると、攻撃しながら交代を狙える。';
    else if(heal!=null)headline+=mName(heal)+'でHPを回復する選択肢もある。';
  }else if(ids.length){
    headline='覚える技には'+moveText(ids.slice(0,2))+'がある。';
    if(!hasAttack)headline+='習得データに威力のある攻撃技は収録されていない。';
  }else{
    headline='習得技のデータがなく、技を前提とした戦い方は確認できない。';
  }
  if(!caution&&dragonDance)caution='りゅうのまいは攻撃技ではなく、能力を上げるために1ターン使う。';
  if(!strengths.length&&doubles)strengths.push(['ダブルで味方と連携',mName(doubles[0])+'を採用すると、'+doubles[1]+'選択肢がある。']);
  if(!strengths.length&&attack.length)strengths.push(['タイプ一致の攻撃手段',moveText(attack)+'を習得する。']);
  const battleForm=abs.map(k=>BATTLE_FORM[k]).find(b=>b?.no===p.no);
  const statRows=(values,indices=SN.map((_,i)=>i))=>indices.map(i=>[SN[i],values[i]]);
  let feature;
  if(form||battleForm){
    const before=form?.s||p.s, after=form?p.s:battleForm.s;
    const changed=SN.map((_,i)=>i).filter(i=>before[i]!==after[i]);
    const indices=changed.sort((i,j)=>Math.abs(after[j]-before[j])-Math.abs(after[i]-before[i])).slice(0,3);
    const beforeName=form?'メガシンカ前':battleForm.always?'ナイーブフォルム':'シールドフォルム';
    const afterName=form?'メガシンカ後':battleForm.name;
    feature={title:form?(p.t.join()!==form.t.join()?'メガシンカでタイプと能力が変わる':'メガシンカで変わる能力'):
      battleForm.always?'交代からの再登場で変身':'攻める姿、受ける姿',
      label:'姿による種族値の変化', condition:form?'対応するメガストーンを持たせてメガシンカ。対戦中にメガシンカできるのは1匹。':
        battleForm.always?'一度交代してから、もう一度場に出す。':'攻撃技を使うとブレードフォルムに変わる。',
      states:[[beforeName,statRows(before,indices)],[afterName,statRows(after,indices)]]};
  }else if(hasMove(187)){
    const atk=bellyRaw*(hit.length?2:1);
    feature={title:hit.length?ABN[hit[0]]+'とはらだいこの組み合わせ':'HPを使って攻撃を最大まで上げる',label:'はらだいこの前後',
      condition:'攻撃上昇補正・攻撃ポイント32。'+(hit.length?ABN[hit[0]]+'有効時。':'')+'成功には最大HPの半分を消費できる残りHPが必要。', coversCaution:!!hit.length,
      states:[['使う前',[[SN[1],atk]]],['成功後',[[SN[1],stgV(atk,6)]]]]};
  }else if(dragonDance){
    feature={title:abs.includes('multiscale')?'満タンから、りゅうのまいへ':'りゅうのまいで攻撃と素早さを上げる',label:'りゅうのまいの前後',
      condition:'攻撃上昇・特攻下降補正、攻撃と素早さに各32ポイント。技が成功すると各1段階上昇。',states:[
        ['使う前',statRows(danceStats,[1,5])],['1回成功後',statRows(danceStats.map(v=>stgV(v,1)),[1,5])]]};
  }else if(weather){
    const climate=WSET[weather], ally=Object.keys(WSPD).find(k=>WSPD[k]===climate);
    feature={title:'登場と同時に'+GM_WN[climate]+'を呼ぶ',label:ABN[weather]+'と味方の連携',
      condition:'天気が終わるか書き換えられると、その天気に依存する効果は失われる。',coversCaution:true,
      states:[['天気なし',[],'味方の'+ABN[ally]+'は発動しない。'],
        [GM_WN[climate],[[ABN[ally]+'の味方の素早さ補正',2,'倍']],'この天気の間、特性が有効な味方が対象。']]};
  }else if(hit.length){
    feature={title:ABN[hit[0]]+'で物理攻撃を強化',label:'特性による攻撃の変化',
      condition:'攻撃上昇補正・攻撃ポイント32。攻撃の実数値への補正を表示。',
      states:[['補正なし',[[SN[1],raw]]],['特性が有効',[[SN[1],raw*2]]]]};
  }else if(comparisons.length){
    const [k,label,m,cond]=comparisons[0], v=label==='素早さ'?speed:1;
    const unit=label==='素早さ'?'':'倍';
    feature={title:ABN[k]+'が光る条件',label:ABN[k]+'と'+label,condition:cond+(cond.endsWith('場合')?'。':'に特性が有効な場合。')+(unit?'補正なしに対する倍率。':'素早さ上昇補正・ポイント32。'),
      states:[['補正なし',[[label,v,unit]]],['特性が有効',[[label,v*m,unit]]]]};
  }else if(hasMove(144)&&abs.includes('imposter')){
    feature={title:'相手に変身して戦う',label:ABN.imposter+'の発動',
      condition:'変身後に使える技や行動順は、変身した相手によって変わる。',
      states:[['発動前',[],'自分で使える変身手段は「'+mName(144)+'」。'],['発動後',[],'相手の姿になり、その技を使える。']]};
  }else if(attack.length){
    const moves=attack.map(mvObj);
    feature={title:moves.map(m=>m.n).join('と')+(moves.length>1?'で攻め分ける':'で突く弱点'),label:'タイプ一致技の相性',condition:'覚えられる技の例。単タイプに対するタイプ相性で、特性や技固有の効果は別。',
      states:moves.map(m=>[m.n,[],'弱点を突けるタイプ',T.filter(t=>mult(m.t,[t])>1)])};
  }
  return {strengths,caution,feature,headline:esc(headline),html:chart+(moveEvidence?'<section class="dp-sec"><h3 class="dp-st">技による性能の変化</h3>'+moveEvidence+'</section>':'')+(extra?'<section class="dp-sec"><h3 class="dp-st">条件による性能の変化</h3>'+extra+'</section>':'')+(abRows?'<section class="dp-sec"><h3 class="dp-st">特性で変わる戦い方</h3><div class="dp-list">'+abRows+'</div><p class="dp-fn">特性は同時に発動するものではありません。選んだ特性と発動条件によって性能が変わります。</p></section>':'')+(tags?'<section class="dp-sec"><h3 class="dp-st">戦い方を広げる技</h3><div class="pills gchips">'+tags+'</div><p class="dp-fn">習得できる技の一例。採用率や同時採用を示すものではありません。</p></section>':'')+delta};
}

/* DEX-01: type-only quick facts; no battle or ability inference. */
function dpQuickTypes(p){
  const a=T.map(t=>[t,mult(t,p.t)]);
  const groups=[[4,'4倍弱点'],[2,'2倍弱点'],[0,'無効']];
  return `<section class="dp-sec dp-quick"><h3 class="dp-st">タイプ相性の要点</h3>
    <dl>${groups.map(([v,label])=>`<div><dt>${label}</dt><dd class="chips">${dpTyA(a.filter(([,m])=>m===v).map(([t])=>t))||'なし'}</dd></div>`).join('')}</dl>
    <p class="dp-fn">タイプのみの倍率。特性・持ち物・技の効果は別です。</p></section>`;
}
function dpBaseStats(p){
  return `<section class="dp-sec dp-base-stats"><h3 class="dp-st">${esc(p.n)}の種族値</h3>
    <p class="dp-fn">合計 ${p.bst} ・ 共通目盛り 0–255</p>
    <dl>${SN.map((label,i)=>`<div><dt>${label}</dt><dd><span>${p.s[i]}</span><meter min="0" max="255" value="${p.s[i]}" aria-hidden="true"></meter></dd></div>`).join('')}</dl>
    ${srcLine(['stats',p.no],'calc')}</section>`;
}
const dpJump=(tab,label,target='')=>`<button type="button" data-dpgo="${tab}"${target?` data-dptarget="${target}"`:''}>${label}<span aria-hidden="true">›</span></button>`;
function dpFeatureHTML(feature){
  const {label,condition,states}=feature;
  const maxima=new Map();
  for(const [,rows] of states)for(const [name,value] of rows)maxima.set(name,Math.max(maxima.get(name)||1,value));
  return `<fieldset class="dp-feature"><legend>${esc(label)}</legend>
    ${states.length>1?`<div class="dp-switch">${states.map(([name],i)=>`
      <label><input type="radio" name="dp-mechanic" value="${i}"${i===states.length-1?' checked':''}><span>${esc(name)}</span></label>`).join('')}</div>`:''}
    <div class="dp-states">${states.map(([name,rows,note,types])=>`<div class="dp-state">
      ${states.length===1?`<strong>${esc(name)}</strong>`:''}
      ${rows.length?`<dl>${rows.map(([name,value,unit=''])=>`<div><dt>${esc(name)}</dt><dd>${value}${unit}<meter min="0" max="${maxima.get(name)}" value="${value}" aria-hidden="true"></meter></dd></div>`).join('')}</dl>`:''}
      ${note?`<p>${esc(note)}</p>`:''}
      ${types?`<div class="chips">${dpTyA(types)||'なし'}</div>`:''}
    </div>`).join('')}</div>
    <p class="dp-fn">${esc(condition)}</p>
  </fieldset>`;
}
function dpOverviewHTML(p,g){
  const evidence=dpEvidenceHTML(p,g);
  const overviewPros=evidence.strengths;
  const c1=COL[p.t[0]], c2=COL[p.t[1]]||c1;
  const weaknesses=T.map(t=>[t,mult(t,p.t)]).filter(([,v])=>v>1).sort((a,b)=>b[1]-a[1]);
  const cautions=weaknesses.length?[weaknesses.filter(([,v])=>v===weaknesses[0][1]).map(([t])=>esc(t)).join('・')+'技はタイプ相性で'+weaknesses[0][1]+'倍。']:[];
  if(evidence.caution&&!evidence.feature?.coversCaution)cautions.unshift(esc(evidence.caution));
  /* 2026/11/15 依頼主「Premium UI」：枠の中に枠を重ねない。見出し・余白・区切り線で分け、1行ずつ押すと説明が開く（› が回る）。説明の中身は前と同じ */
  const base=p.base?byNo[p.base]:null;
  let forms='';
  if(base)forms=`<section class="dp-sec"><h3 class="dp-st">メガシンカで変わるところ</h3><p>タイプ：${esc(dpList(base.t))} → ${esc(dpList(p.t))}。特性：${esc(ABN[p.ab]||p.ab)}。</p>
    <a class="dp-link" href="#/p/${base.no}"><span>元の姿（${esc(base.n)}）</span><span aria-hidden="true">›</span></a></section>`;
  else if(g.megas.length)forms=`<section class="dp-sec"><h3 class="dp-st">ほかの姿</h3>${g.megas.map(({m,stone})=>{const tc=m.t.join()!==p.t.join();
    return `<a class="dp-form" href="#/p/${m.no}"><span class="av" aria-hidden="true">${typeEmblem(m)}</span><span class="dp-form-m"><span class="dp-form-n">${nm(m)}</span><span class="dp-form-s">${esc(ITEMN[stone]||'メガストーン')}でメガシンカ・合計 ${p.bst}→${m.bst}${tc?`・${esc(dpList(m.t))}タイプに`:''}・特性 ${esc(ABN[m.ab]||m.ab)}</span></span><span class="dp-li-c" aria-hidden="true">›</span></a>`}).join('')}
    <p class="dp-fn">1回の対戦でメガシンカできるのは1匹だけです。</p></section>`;
  /* 英語のときは文が日本語だけと知らせる（攻略ガイドと同じ、英語は未翻訳） */
  const en=typeof LANG!=='undefined'&&LANG==='en';
  return `${en?'<p class="note" style="padding:12px 16px 0">This overview is currently available in Japanese only.</p>':''}<div class="dp-ov" data-notr>
    <section class="dp-intro" style="--dp-type:${c1};--dp-wash:${c2}">
      <h2 class="dp-ov-h">${esc(evidence.feature?.title||overviewPros[0]?.[0]||p.n+'の戦い方')}</h2>
      <p class="dp-lead">${evidence.headline}</p>
      ${evidence.feature?dpFeatureHTML(evidence.feature):''}
    </section>
    ${cautions.length?`<section class="dp-sec"><h3 class="dp-st"><i class="dp-dot is-bad" aria-hidden="true"></i>注意するポイント</h3><ul class="dp-points">${cautions.map(note=>`<li>${note}</li>`).join('')}</ul></section>`:''}
    ${dpQuickTypes(p)}
    ${dpBaseStats(p)}
    ${forms}
    <details class="dp-sec dp-evidence"><summary>特性・技・能力の詳しい根拠を見る</summary>${overviewPros.length?`<ul class="dp-points">${overviewPros.slice(0,2).map(([t,d])=>`<li><b>${esc(t)}</b>。 ${esc(d)}</li>`).join('')}</ul>`:''}${evidence.html}</details>
    <p class="dp-fn dp-fn-end">この概要は、当サイトのデータ（種族値・タイプ相性・覚える技・特性）から当サイトが組み立てたものです。</p></div>`;
}
/* ---- 3. 相性（攻めるとき）：タイプ一致技で弱点を突けるタイプ・半減以下のタイプ・いまの型の技の範囲 ---- */
function dpOffenseHTML(p,g){
  const st=g.stab||[];
  const se=T.filter(d=>st.some(t=>mult(t,[d])>=2)),bad=T.filter(d=>st.length&&st.every(t=>mult(t,[d])<1)),imm=bad.filter(d=>st.every(t=>mult(t,[d])===0));
  const fmt=DPF||FMT,set=g.sets.find(s=>(s.fmt||'single')===fmt)||g.sets[0];
  let setHTML='';
  if(set){const at=set.moves.filter(id=>MV[id]).map(mvObj).filter(m=>m&&m.pow>0&&m.cls<2);
    const cov=T.filter(d=>at.some(m=>mult(m.t,[d])>=2)),hard=T.filter(d=>at.length&&at.every(m=>mult(m.t,[d])<1));
    setHTML=`<h3>いまの型の技で見ると</h3><p class="note" style="padding:0">「${esc(set.title)}」（${(set.fmt||'single')==='double'?'ダブル':'シングル'}）の攻撃技：${esc(dpList(at.map(m=>m.n)))||'なし'}</p>
      <div class="dp-tyl"><b>弱点を突けるタイプ</b><div class="chips">${cov.length?dpTyA(cov):'<span class="note" style="padding:0">なし</span>'}</div></div>
      <div class="dp-tyl"><b>どの技でも等倍より低いタイプ</b><div class="chips">${hard.length?dpTyA(hard):'<span class="note" style="padding:0">なし</span>'}</div></div>
      <p class="note" style="padding:4px 0 0">技を入れかえると範囲が変わります。入れかえで良くなること・失うことは「技・特性」タブにあります。</p>`}
  return `<div class="dp-h"><h2>攻めるとき（攻撃の相性）</h2><p>${esc(p.n)}が相手を攻撃したときの倍率です。タイプだけで見ています。</p></div>
    <div class="gdoc" style="padding-top:0">
    ${st.length?`<h3>タイプ一致技（${dpTyA(st)}）で</h3>
      <div class="dp-tyl"><b>弱点を突けるタイプ</b><div class="chips">${se.length?dpTyA(se):'<span class="note" style="padding:0">なし</span>'}</div></div>
      <div class="dp-tyl"><b>${st.length>1?'どのタイプ一致技でも半減以下になるタイプ':'半減以下になるタイプ'}${imm.length?'（うち無効：'+esc(dpList(imm))+'）':''}</b><div class="chips">${bad.length?dpTyA(bad):'<span class="note" style="padding:0">なし</span>'}</div></div>
      ${st.length>1?(()=>{const one=st.map(t=>[t,T.filter(d=>mult(t,[d])===0)]).filter(x=>x[1].length);return one.length?`<p class="note" style="padding:2px 0 0">${one.map(([t,ds])=>`${esc(t)}技は${esc(dpList(ds))}タイプに効かない`).join('。')}。もう片方のタイプ一致技で攻撃します。</p>`:''})():''}`
      :'<p>タイプ一致の攻撃技を覚えません。</p>'}
    ${setHTML}
    ${g.good.length?`<h3>タイプ相性で有利に見える相手</h3><p class="note" style="padding:0 0 4px">こちらのタイプ一致技で弱点を突けて、相手のタイプ一致技では弱点を突かれない相手です。<b>タイプ相性だけの目安</b>で、素早さ・耐久・特性・持ち物しだいで負けることもあります。</p>
      <div class="pills gchips">${g.good.map(q=>`<a class="pill gchip" href="#/p/${q.no}">${esc(formInfo(q).base)}${formInfo(q).tag?'（'+esc(formInfo(q).tag)+'）':''}</a>`).join('')}</div>`:''}
    <div class="dp-3l"><b>3つの見方を分けています</b>
      <p><b>タイプ相性</b>（このタブ）＝倍率だけ。<b>ダメージ計算</b>（「型・育成」の苦手なポケモン・ダメージ計算のツール）＝能力・技の威力・持ち物まで入れた数字。<b>実戦の有利・不利</b>（「対策」タブ）＝素早さと、お互い何回で倒せるかまで見た目安。</p></div>
    </div>`;
}
/* ---- 4. 技・特性：目的ごとの技・入れかえ候補（良くなること／失うこと）・姿ごとの特性。覚える技の一覧は movesPanel（28-moves.js） ---- */
function dpMovesHTML(p,g){
  const base=p.base?byNo[p.base]:null;
  const mvA=id=>`<a class="pill gchip" href="#/move/${id}">${esc(mName(id))}</a>`;
  const fm=f=>f==='double'?'ダブル':'シングル';
  const rp=g.repl.slice(0,8);
  let abForm='';
  if(base)abForm=`<p class="note" style="padding:0 16px 6px">この姿の特性は<b>${esc(ABN[p.ab]||p.ab)}</b>（メガシンカで変わる）。元の姿（${esc(base.n)}）の特性は${esc(dpList((ABD[base.no]||[]).map(a=>ABN[a[0]]||a[0])))}です。技は元の姿と同じです。</p>`;
  else if(g.megas.length)abForm=`<p class="note" style="padding:0 16px 6px">下の特性は元の姿のものです。メガシンカすると特性が変わります：${g.megas.map(({m})=>`${esc(m.n)}＝<b>${esc(ABN[m.ab]||m.ab)}</b>`).join('、')}。</p>`;
  return `${g.mvParts.length?`<div class="dp-h"><h2>目的ごとの技</h2><p>どの技も必ず入れる技ではありません。型の目的に合わせて選びます。</p></div>
    ${g.mvParts.map(([t,d,ids])=>`<div class="gdoc gsub"><h3>${t}</h3>${d?`<p>${d}</p>`:''}</div>${ids.length?`<div class="pills gchips">${ids.map(mvA).join('')}</div>`:''}`).join('')}`:''}
    ${rp.length?`<div class="dp-h"><h2>技の入れかえ候補</h2><p>型の例の技を1つ入れかえたときに、良くなること・失うことです（技のデータとタイプ相性から計算）。</p></div>
      <div class="dp-rpl">${rp.map(r=>`<div class="dp-rp"><div class="dp-rp-h"><span class="dp-rp-f">${fm(r.fmt)}・${esc(r.set)}</span></div>
        <div class="dp-rp-m"><span class="dp-rp-out">${esc(mName(r.from))}</span><span aria-hidden="true">→</span><a class="dp-rp-in" href="#/move/${r.to}">${esc(mName(r.to))}</a></div>
        <p><b>良くなること：</b>${esc(r.why)}</p><p><b>失うこと：</b>${r.lost.length?`${esc(dpList(r.lost))}タイプに弱点を突けなくなる`:'弱点を突けるタイプの範囲は変わらない（威力や命中は変わる）'}</p></div>`).join('')}</div>`:''}
    ${abForm}`;
}
/* ---- 5. 型・育成：実際の使用データ／計算で組んだ提案／自分で組む。シングルとダブルを分ける ---- */
function dpBuildsHTML(p,g){
  const f=DPF||FMT;
  const idx=s=>g.sets.indexOf(s),of=a=>a.filter(s=>(s.fmt||'single')===f);
  const live=of(g.sets.filter(s=>s.live||s.usage)),calc=of(g.sets.filter(s=>!s.live&&!s.usage));
  const usage=typeof usageGuideHTML==='function'&&!p.base?usageGuideHTML(p,f,h=>h):'';
  return `<div class="dp-h"><h2>型・育成</h2><p>型は3種類に分けています：<b>実際の使用データ</b>・<b>当サイトが計算で組んだ提案</b>・<b>自分で組む</b>。</p></div>
    <div class="pills dp-fmt" role="tablist" aria-label="対戦の形式">${[['single','シングル'],['double','ダブル']].map(([k,l])=>`<button class="pill" role="tab" data-dpf="${k}" aria-selected="${k===f}" aria-pressed="${k===f}">${l}</button>`).join('')}</div>
    <div class="dp-bsec"><h3>実際の使用データから（${f==='double'?'ダブル':'シングル'}）</h3>
      ${live.length?live.map(s=>g.setHTML(s,idx(s))).join(''):`<p class="note" style="padding:0">${p.base?'メガシンカの姿は、元の姿のページで集計を見られます。':'この形式の使用データはまだありません（集計の上位にいない・まだ読み込めていない）。'}</p>`}
      ${g.liveF===f?g.live:''}${usage}</div>
    <div class="dp-bsec"><h3>当サイトが計算で組んだ提案（${f==='double'?'ダブル':'シングル'}）</h3>
      ${calc.length?calc.map(s=>g.setHTML(s,idx(s))).join(''):'<p class="note" style="padding:0">この形式の提案はありません。</p>'}</div>
    <div class="dp-bsec"><h3>自分で組む</h3><p class="note" style="padding:0">性格・能力ポイント・持ち物・特性・技4つは、パーティの育成の画面で決めます。実数値は「能力」タブでも試せます。</p>
      <div class="btns" style="flex-wrap:wrap"><button class="btn btn-p" data-dpcustom>パーティに入れて育成を決める</button><button class="btn btn-s" data-dpgo="1" data-dptarget="dp-real">能力タブで実数値を試す</button></div></div>
    ${g.partners.length?`<div class="dp-bsec"><h3>相性のいい味方の例</h3><p class="note" style="padding:0">${esc(p.n)}の弱点を受けられるか、天気・トリックルームで助け合えるポケモンです（タイプと特性から計算。実際の勝ち負けまでは見ていません）。</p>
      ${g.partners.map(({q,why})=>`<a class="row" href="#/p/${q.no}"><span class="av">${stamp(q)}</span><div class="row-m"><div class="row-t">${nm(q)}</div><div class="row-s">${why.slice(0,2).join('。')}</div></div><span class="chev">${SVG(I.chev,18)}</span></a>`).join('')}</div>`:''}
    ${g.axis}`;
}
/* パーティに入れる：同じポケモンがいれば育成を置きかえる前に確かめる。6匹いれば何もしない（黙って入れかえない） */
async function dpToParty(p,s){
  const no=p.base||p.no,name=byNo[no].n,i=team.findIndex(x=>x.no===no);
  const party=team,slot=TEAMS.cur;
  const sv=s?{...toSaved(s),src:'copy'}:undefined;
  if(i>=0){
    if(!s){nav('#/edit/'+i);return}
    const entry=team[i],previous=entry.set;
    if(previous&&!(await askConfirm({title:`${name}の育成を置きかえますか？`,text:`いまのパーティ（${typeof teamName==='function'?teamName(TEAMS.cur):''}）にいる${name}の技・持ち物などが、この型に置きかわります。`,ok:'置きかえる',danger:true})))return;
    if(team!==party||TEAMS.cur!==slot||team[i]!==entry||entry.set!==previous){toast('パーティが変更されました。もう一度選んでください');return}
    entry.set=sv;teamSaveToast(`${name}の育成をこの型にしました`);return}
  if(team.length>=6){toast('パーティが6匹そろっています。入れかえる匹を外してから入れてください');return}
  team.push({no,sel:team.filter(x=>x.sel).length<PICK(),...(sv?{set:sv}:{})});
  if(s){teamSaveToast(`${name}をこの型でパーティに入れました`);return}
  if(saveTeam()===false){toast(TEAM_FAIL_MSG());return}
  nav('#/edit/'+(team.length-1));
}
function dpBuildsBind(el,p,g){
  el.querySelectorAll('[data-dpf]').forEach(b=>b.onclick=()=>{DPF=b.dataset.dpf;el.innerHTML=dpBuildsHTML(p,g);dpBuildsBind(el,p,g);
    const off=document.getElementById('dp-off');if(off&&off.innerHTML)off.innerHTML=dpOffenseHTML(p,g)});
  el.querySelectorAll('[data-useset]').forEach(b=>b.onclick=()=>{const s=g.sets[+b.dataset.useset];if(s)dpToParty(p,s)});
  const c=el.querySelector('[data-dpcustom]');if(c)c.onclick=()=>dpToParty(p,null);
  el.querySelectorAll('[data-axis]').forEach(b=>b.onclick=()=>{const d=AXIS_DATA[b.dataset.axis];if(d)useTeam(d.name,d.list)});
}
