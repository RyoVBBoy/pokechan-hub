/* ===================== 図鑑のページ：ひと目でわかるカード（見本・2026/12/04） =====================
   依頼主「Game Kid/s — World-Class UI/UX」：役割・戦い方・強み弱みをすぐ分かるように。まずガブリアス・マリルリ・ペリッパーの3匹だけで見本を作り、
   依頼主の承認のあとでほかのポケモンに広げる（DXREF を外すだけで全員に出る作り）。
   中身はすべて当サイトのデータ（種族値・タイプ相性・特性・覚える技）から作る。ほかのサイトの文章・公式の画像は使わない。計算・判定は変えない。 */
const DXREF=new Set([445,184,279]);
const dxRefOn=p=>!!p&&DXREF.has(p.no)&&!(typeof LANG!=='undefined'&&LANG==='en');
const dxAbs=p=>(p.base&&p.ab?[[p.ab,0]]:ABD[p.no]||(p.ab?[[p.ab,0]]:[])).map(a=>a[0]);
const dxIds=p=>((LSD[p.no]||LSD[p.base]||[0,[]])[1]||[]);
const dxHas=(p,k)=>dxIds(p).some(id=>MD[id]&&MD[id][3]===k);
const dxMv=(p,k)=>{const id=dxIds(p).find(i=>MD[i]&&MD[i][3]===k);return id!=null?`<a href="#/move/${id}">${esc(mName(id))}</a>`:''};
/* 天気の効果（ゲームのしくみ。当サイトの言葉） */
const DX_WXFX={rain:'みず技の威力が1.5倍、ほのお技は半分。すいすいの味方は素早さが2倍',sun:'ほのお技の威力が1.5倍、みず技は半分。ようりょくその味方は素早さが2倍',
  sand:'いわタイプの特防が1.5倍。いわ・じめん・はがね以外は毎ターン少しずつダメージ',snow:'こおりタイプの防御が1.5倍'};
/* 334匹（RANKP）の中で上から何%か。種族値が同じなら同じ順位 */
const dxTop=r=>Math.max(1,Math.ceil(r/RANKP.length*100));
/* 上から半分までは「上位N%」、それより下は「下位N%」（上位96%は分かりにくい） */
const dxPos=r=>{const N=RANKP.length,t=dxTop(r);return t<=50?`上位${t}%`:`下位${Math.max(1,Math.ceil((N-r+1)/N*100))}%`};
/* 役割と、ひとことの戦い方。特性 → 技 → 種族値 の順で、そのポケモンらしさが強いものを先に */
function dxRole(p){
  const abs=dxAbs(p),many=abs.length>1,ab=k=>`<a href="#/ability/${esc(k)}">${esc(ABN[k]||k)}</a>`,how=k=>many?`特性を${ab(k)}にすると、`:`特性${ab(k)}で、`;
  const [h,a,b,c,d,s]=p.s,rk=p.rank,N=RANKP.length,phys=a>=c,fast=rk[5]/N<=.3,bulky=(h*(b+d))>=100*170;
  const can=[];/* できること（札） */
  const wx=abs.find(k=>WSET[k]);
  if(wx){const w=WSET[wx];
    if(dxHas(p,'tailwind'))can.push(['おいかぜ','味方の素早さを2倍']);
    if(dxHas(p,'uturn')||dxHas(p,'voltswitch')||dxHas(p,'flipturn'))can.push([dxHas(p,'uturn')?'とんぼがえり':dxHas(p,'voltswitch')?'ボルトチェンジ':'クイックターン','攻撃して味方に交代']);
    if(dxHas(p,'wideguard'))can.push(['ワイドガード','ダブルで範囲技から味方を守る']);
    return{t:`${GM_WN[w]}を降らせる始動役`,k:'wx',
      d:`${how(wx)}場に出たときに${GM_WN[w]}になります。${DX_WXFX[w]}。`,can};
  }
  const hp=abs.find(k=>k==='huge-power'||k==='pure-power');
  if(hp){
    if(dxHas(p,'aquajet'))can.push(['アクアジェット','先制技でとどめ']);
    if(dxHas(p,'bellydrum'))can.push(['はらだいこ','HP半分で攻撃を最大に']);
    return{t:'攻撃が2倍になる物理アタッカー',k:'hp',
      d:`${how(hp)}攻撃の実数値が2倍になります。種族値の数字より、実際の火力はずっと高くなります。`,can};
  }
  const setup=['swordsdance','dragondance','nastyplot','calmmind','quiverdance','bulkup','bellydrum'].find(k=>dxHas(p,k));
  if(setup)can.push([mName(dxIds(p).find(i=>MD[i][3]===setup)),'攻撃を上げる']);
  if(dxHas(p,'stealthrock'))can.push(['ステルスロック','交代のたびに相手を削る']);
  const rough=abs.find(k=>k==='rough-skin'||k==='iron-barbs');if(rough)can.push([ABN[rough]+(abs.length>1?'（特性）':''),'触れる技を受けると相手を削る']);
  const kind=a>=110&&c>=110&&Math.abs(a-c)<20?'両刀':phys?'物理':'特殊';
  const t=`${fast?'速くて':''}${bulky&&fast?'打たれ強い':bulky?'打たれ強い':''}${kind}アタッカー`;
  const best=phys?1:3,stab=p.t.join('・');
  return{t,k:'atk',
    d:`${SN[best]}${p.s[best]}${fast?`・素早さ${s}`:''}。${stab}のタイプ一致技を${fast?'、多くの相手より先に':''}打てます。`,
    can};
}
/* 能力の位置：334匹の中で上から何%か（棒＝下にいる匹の割合）。ちからもち等は実数値で比べた位置も重ねる */
function dxStatsHTML(p){
  const N=RANKP.length,abs=dxAbs(p),hp=abs.some(k=>k==='huge-power'||k==='pure-power');
  let atkEff=null;
  if(hp){/* 攻撃が上がる性格・能力ポイント32どうしで比べる（ほかのポケモンの特性・持ち物は入れない） */
    const mx=q=>calcStats(q,[0,32,0,0,0,0],1,3)[1],mine=mx(p)*2;atkEff={v:mine,r:1+RANKP.filter(q=>mx(q)>mine).length}}
  const row=(i)=>{const v=p.s[i],r=p.rank[i],beat=Math.round((N-r)/(N-1)*100),top=dxTop(r),lv=top<=15?'hi':top<=40?'mid':top<=70?'lo':'vlo';
    const eff=i===1&&atkEff?{beat:Math.round((N-atkEff.r)/(N-1)*100),top:dxTop(atkEff.r)}:null;
    const hpn=abs.includes('huge-power')?'ちからもち':'ヨガパワー';
    const lab=`${SN[i]} ${v}、${N}匹中${r}位（${dxPos(r)}）${eff?`。${hpn}の2倍で比べると${dxPos(atkEff.r)}`:''}`;
    return `<li class="dxr-st dxr-lv-${lv}${eff?' dxr-eff':''}" aria-label="${esc(lab)}">
      <span class="dxr-sn" aria-hidden="true">${SN[i]}${eff?'<em>×2</em>':''}</span><b class="dxr-sv" aria-hidden="true">${v}</b>
      <span class="dxr-tr" aria-hidden="true"><i class="dxr-f" style="--w:${Math.max(2,beat)}%"></i>${eff?`<i class="dxr-fe" style="--w:${Math.max(2,eff.beat)}%"></i>`:''}<i class="dxr-mid"></i></span>
      <span class="dxr-tp" aria-hidden="true">${dxPos(eff?atkEff.r:r)}</span></li>`};
  return `<section class="dxr-sec" aria-labelledby="dxr-sh"><h3 class="dxr-h" id="dxr-sh">能力の位置<small>${N}匹の中で</small></h3>
    <ul class="dxr-sts">${[0,1,2,3,4,5].map(row).join('')}</ul>
    <p class="dxr-fn">棒は、そのポケモンより低い匹の割合。点線が真ん中。${atkEff?`攻撃（×2）は、特性で2倍にした実数値${atkEff.v}をほかのポケモンの最大の攻撃と比べた位置（細い棒）。種族値だけなら${dxPos(p.rank[1])}（太い棒）。`:''}最速の素早さは${maxSpe(p)}。</p></section>`;
}
/* 受けるとき：タイプ相性（特性で必ず変わる分も入れる＝monDef の by） */
function dxDefHTML(p){
  const D=monDef(p),grp=(f,l,c)=>{const a=D.filter(x=>f(x.m));return a.length?`<div class="dxr-dr dxr-${c}"><span class="dxr-dl">${l}</span><span class="dxr-dc">${a.map(x=>chip(x.t)+(x.by?`<small class="dxr-by">${esc(ABN[x.by]||x.by)}</small>`:'')).join('')}</span></div>`:''};
  const maybe=D.filter(x=>x.maybeBy);
  return `<section class="dxr-sec" aria-labelledby="dxr-dh"><h3 class="dxr-h" id="dxr-dh">受けるとき<small>タイプ相性</small></h3>
    ${grp(m=>m>=4,'×4','w4')}${grp(m=>m>=2&&m<4,'×2','w2')}${grp(m=>m>0&&m<1,'半分以下','r')}${grp(m=>m===0,'効かない','i')}
    ${maybe.length?`<p class="dxr-fn">特性しだい：${maybe.map(x=>`${esc(ABN[x.maybeBy]||x.maybeBy)}なら${esc(x.t)}${x.maybe===0?'が効かない':x.maybe<x.base?'が半分':'が増える'}`).join('、')}。</p>`:''}</section>`;
}
function dxCardHTML(p,part){
  if(part==='grid'){const R=dxRole(p);return `<div class="dxr dxr-2">${R.can.length?`<section class="dxr-sec dxr-cans" aria-labelledby="dxr-ch"><h3 class="dxr-h" id="dxr-ch">できること</h3><ul class="dxr-can">${R.can.slice(0,4).map(([t,s])=>`<li><b>${esc(t)}</b><span>${esc(s)}</span></li>`).join('')}</ul></section>`:''}<div class="dxr-grid">${dxStatsHTML(p)}${dxDefHTML(p)}</div>
    <p class="dxr-src">役割・位置・相性は、当サイトのデータ（種族値・タイプ相性・特性・覚える技）から作っています。実際の型は下の「型・育成」で確かめられます。</p></div>`}
  const R=dxRole(p);
  return `<section class="dxr" aria-labelledby="dxr-t">
    <div class="dxr-top"><p class="dxr-k">役割</p><h3 class="dxr-t" id="dxr-t">${esc(R.t)}</h3><p class="dxr-d">${R.d}</p>
</div>
  </section>`;
}
