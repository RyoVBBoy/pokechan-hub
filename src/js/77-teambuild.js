/* ===================== 1匹から組む（2026/11/14 依頼主「Pokémon-Based Team Building」、docs/pokemon-team-building-audit.md） =====================
   1匹を選んだところから、①環境のパーティを見る ②こだわり条件で組む ③自分で組む の3つの道。3つは同じ下書き TB を見る。
   ・下書きはパーティとは別（localStorage pctb、端末だけ）。「パーティに入れる」で既存の useTeam（空いている枠へ・空きがなければ確かめてから）
   ・評価は入れかえ案と同じ 76-mvp.js（mvpEvalTeam・mvpCompare・mvpRoles）。新しい評価は作らない
   ・データの種類を分けて書く：上位パーティ（確認済み／自己申告／記事から集計／運営が登録）・PokéKit（Showdown の集計）・当サイトが組んだ理論上の型
   ・勝率・順位・使用率は作らない。ダブルは1対1の計算だけ（画面に書く） */
const TB_KEY='pctb';
const TB_SRC={pokekit:'集計の型（PokéKit・Showdown の集計）',theory:'当サイトが組んだ理論上の型',team:'上位パーティに登録された育成',teamnoset:'上位パーティのメンバー（育成の登録なし。計算は推定の型）',user:'あなたが登録した育成',none:'育成なし（計算は推定の型）'};
/* 2026/11/14 続き（docs/pokemon-team-building-followup-audit.md）：
   ・評価は「メガシンカしない」場合も入れる（D1。mvpEvalTeam の opt.none）
   ・集計の型の能力ポイントは仮定なので、パーティに入れるときは入れない（D2）
   ・②は できれば入れたいポケモン・できれば欲しい役わり/戦い方 を足し、案A・案Bの両方で確かめる（B1〜B8）
   ・③の分析にタイプの表・攻撃の範囲・1匹ずつの「有利／受け／後出し」（C1〜C3） */
const tbEval=mem=>mvpEvalTeam(tbEntries(mem),FMT,{none:true});
/* できれば欲しい役わり・戦い方（58-kodawari.js の KD_OPT のうち、1匹ずつ確かめられるもの。人気・種族値の高さで選ぶものは入れない） */
const TB_STYLE=[['fast','先に動く手段（素早さ110以上か先制技）'],['mid','中速（素早さ100〜130）'],['heal','回復できるポケモン'],['clear','設置技を消せるポケモン'],['immune','タイプの攻撃を無効にできるポケモン'],['resist','弱点を受け合える'],['balance','物理と特殊を半々に'],['phys','物理アタッカー中心'],['spec','特殊アタッカー中心']];
const TB_CONDDEF={must:[],ng:[],mega:'auto',type:'auto',want:[],style:[]};
/* 集計が古いとき（取得から45日より前）に知らせる */
function tbStale(fmt,now){const m=mvpMeta(fmt);if(!m||!m.fetched)return null;const d=Math.floor(((now||Date.now())-Date.parse(m.fetched+'T00:00:00+09:00'))/864e5);return d>45?d:null}
const tbFam=no=>mvpFam(byNo[no]);
/* 枠に出す短い名前（くわしくは TB_SRC） */
const TB_SRCS={pokekit:'集計の型',theory:'理論上の型',team:'上位パーティの育成',teamnoset:'育成の登録なし',user:'登録した育成',none:'育成なし'};
const tbBase=no=>{const p=byNo[no];return p&&p.base&&byNo[p.base]?p.base:no};
function tbLoad(){try{const o=JSON.parse(localStorage.getItem(TB_KEY)||'null');
  if(o&&o.v===1&&byNo[o.start]&&Array.isArray(o.mem)&&o.mem.length&&o.mem[0].no===o.start)return{...o,mem:o.mem.filter(x=>byNo[x.no]).slice(0,6),cond:{...TB_CONDDEF,...(o.cond||{})}}}catch(e){}return null}
let TB=tbLoad(),TB_TOK=0,TB_HIST=[],TB_PROP=null,TB_FIND=null;
function tbSave(){if(!TB)return;try{TB.at=Date.now();localStorage.setItem(TB_KEY,JSON.stringify(TB))}catch(e){}}
const tbNew=no=>({v:1,start:no,fmt:FMT,mem:[{no,set:null,src:'none'}],cond:JSON.parse(JSON.stringify(TB_CONDDEF)),tab:'manual',at:Date.now()});
/* 変える前の形を覚えて「1つ前に戻す」 */
function tbPush(){TB_HIST.push(JSON.stringify(TB.mem));if(TB_HIST.length>10)TB_HIST.shift()}
const tbEntries=mem=>(mem||TB.mem).map(x=>({no:x.no,sel:false,...(x.set?{set:x.set}:{})}));
const tbSetTxt=s=>{if(!s)return '育成なし';const sp=Array.isArray(s.sp)?SN.map((n,i)=>s.sp[i]?`${n}${s.sp[i]}`:'').filter(Boolean).join('・'):'';
  return `特性 ${s.ab?esc(s.ab.n||ABN[s.ab.k]||''):'―'}／持ち物 ${s.it?esc(s.it.n||ITEMN[s.it.k]||''):'なし'}／性格 ${esc(natName(s.up,s.dn)||'補正なし')}${sp?`／能力ポイント ${esc(sp)}`:''}／技 ${(s.mv||[]).map(m=>esc(m.n||mName(m.id))).join('・')||'―'}`};
/* 6匹の並び（①の上位パーティ・②の案）：絵の下に名前（形だけでは見分けにくいため）。メガストーンを持てば「メガ」の札 */
/* 6匹の並び（①の上位パーティ・②の案）。2026/11/14 依頼主「六角形のような抽象的な絵は使わない・タイプは略さない」：
   ポケモンの画像（ART_URL、許諾待ちでいまは空）があればカードの上に画像。無ければ絵を出さず、名前を大きく・タイプは全部の名前で。
   パーティの中の姿（元の姿・地方の姿）とタイプ。メガストーンを持てば「メガシンカ：メガ〇〇」の札（画像は ART_URL の番号＝図鑑と同じ） */
const tbPic=p=>p&&ART_URL?`<span class="tbd-pic">${monArt(p)}</span>`:'';
/* 2026/11/14 依頼主「Original, Readable, and Rights-Conscious」：名前・図鑑の番号・タイプ（全部の名前）・役わり（種族値から）・当サイトのタイプのエンブレム（2つのタイプは半分ずつ）で、絵なしでも見分けられるように。
   公式のポケモンずかんへは、リンクだけ（画像は読まない・写さない。番号と姿の枝番は zukanUrl＝図鑑のページと同じ） */
const tbSixOne=(no,set)=>{const p=byNo[no];if(!p)return '';const mg=set&&set.it&&set.it.k&&isStone(set.it.k)&&megaOf(no,set.it.k);const fi=formInfo(p),zu=zukanUrl(p);
  const rl=(p.roles||[]).slice(0,2);
  return `<div class="tbd-six1 mon-card">${monCardArt(p)}${tbPic(p)}
    <a class="tbd-six-a" href="#/p/${p.no}"><span class="tbd-six-n">${esc(fi.base)}</span></a>
    <span class="tbd-six-no">No.${String(p.dno||p.no).padStart(4,'0')}${fi.tag?`<span class="tbd-six-f">${esc(fi.tag)}</span>`:''}${zu?`<a class="tbd-zk" href="${zu}" target="_blank" rel="noopener noreferrer nofollow" aria-label="${esc(fi.base)}をポケモンずかん（公式サイト）で見る" title="ポケモンずかん（公式サイト）で見る">ずかん<span aria-hidden="true">↗</span></a>`:''}</span>
    ${tbTyB(p)}
    ${rl.length||mg?`<span class="tbd-six-r">${rl.map(r=>`<b>${esc(r)}</b>`).join('')}${mg?`<em>メガシンカ：${esc(mg.n)}</em>`:''}</span>`:''}</div>`};
/* タイプの札：図鑑と同じ当サイトの札 chip（タイプの絵＋全部の名前。2026/11/14 依頼主「このタイプの描き方を使う」） */
const tbTyB=p=>p?`<span class="tbd-tys">${p.t.map(chip).join('')}</span>`:'';
const tbFmtN=f=>f==='double'?'ダブル':'シングル';

/* ---- 型の確かめ（すべての案と追加で使う）：使えるか・メガストーン・持ち物の重なり・覚える技・能力ポイント（合計66・1つ32まで） ---- */
/* その特性が、この匹のメガシンカ後の姿だけの特性か */
const MEGA_AB_OF=(no,ab)=>Object.keys(MEGA).some(k=>{const m=megaOf(no,k);return !!m&&m.ab===ab});
function tbValidate(mem){
  const notes=[],used=new Set(),out=[];
  const fams=new Set();
  mem.forEach(x=>{const p=byNo[x.no];if(!p){notes.push('図鑑に無いポケモンを外しました');return}
    /* 2026/11/24：同じ種類（メガ・姿違いも同じ種類）は1匹だけ */
    if(fams.has(tbFam(x.no))){notes.push(`${p.n}：同じ種類のポケモンがすでにいるので外しました`);return}fams.add(tbFam(x.no));
    const lg=mvpLegal(x.no);if(lg.st!=='ok')notes.push(`${p.n}：${lg.st==='unverified'?'M-D で使えるか未確認':'公式の M-D の一覧に無い'}（${lg.why||''}）`);
    let s=x.set?JSON.parse(JSON.stringify(x.set)):null;
    if(s){const it=s.it&&s.it.k;
      if(it&&isStone(it)){if(!megaOf(x.no,it)){notes.push(`${p.n}：持てないメガストーン（${ITEMN[it]||it}）を外しました`);s.it=null}
        else if(mvpStoneSt(it,x.no)!=='ok'){notes.push(`${p.n}：${ITEMN[it]||it}は M-D で使えるか未確認なので外しました（持ち物なし）`);s.it=null}}
      else if(it&&!CH_ITEMS.has(it)){notes.push(`${p.n}：ゲームに無い持ち物（${ITEMN[it]||it}）を外しました`);s.it=null}
      if(s.it&&used.has(s.it.k)){notes.push(`${p.n}：${s.it.n||ITEMN[s.it.k]}はほかのポケモンと重なるので外しました（同じ持ち物は2匹に持たせられません）`);s.it=null}
      if(s.it)used.add(s.it.k);
      /* 2026/11/24：特性はそのポケモンが持てるもの（メガストーンを持つならメガシンカ後の特性も）だけ。メガストーンを外したのにメガシンカ後の特性が残る型は、もとの姿の特性に戻す */
      const mg=s.it&&isStone(s.it.k)?megaOf(x.no,s.it.k):null,abs=(ABD[x.no]||[]).map(z=>z[0]);
      if(s.ab&&s.ab.k&&!abs.includes(s.ab.k)&&!(mg&&mg.ab===s.ab.k)){const was=ABN[s.ab.k]||s.ab.k,nk=abs[0]||null;
        notes.push(`${p.n}：持てない特性（${was}${MEGA_AB_OF(x.no,s.ab.k)?'＝メガシンカ後の特性。メガストーンを持たないので使えない':''}）を${nk?`${ABN[nk]||nk}に直しました`:'外しました'}`);s.ab=nk?{k:nk,n:ABN[nk]||nk}:null}
      if(!((s.up===-1&&s.dn===-1)||(s.up==null&&s.dn==null)||(Number.isInteger(s.up)&&Number.isInteger(s.dn)&&s.up>=1&&s.up<=5&&s.dn>=1&&s.dn<=5))){notes.push(`${p.n}：能力補正の形がおかしいので、補正なしにしました`);s.up=-1;s.dn=-1}
      const ls=lsOf(x.no),bad=(s.mv||[]).filter(m=>!ls.includes(m.id));
      if(bad.length){notes.push(`${p.n}：覚えない技（${bad.map(m=>m.n||mName(m.id)).join('・')}）を外しました`);s.mv=s.mv.filter(m=>!bad.includes(m))}
      if(s.mv){const seen=new Set(),dup=s.mv.filter(m=>m&&(seen.has(m.id)||!seen.add(m.id)));if(dup.length){notes.push(`${p.n}：同じ技を2回入れていたので1つにしました`);s.mv=s.mv.filter((m,k)=>s.mv.findIndex(z=>z&&z.id===m.id)===k)}if(s.mv.length>4){notes.push(`${p.n}：技が5つ以上あったので4つにしました`);s.mv=s.mv.slice(0,4)}}
      if(Array.isArray(s.sp)&&(s.sp.some(v=>v>SP_CAP||v<0)||s.sp.reduce((a,b)=>a+b,0)>SP_TOTAL)){notes.push(`${p.n}：能力ポイントが決まり（合計${SP_TOTAL}・1つ${SP_CAP}まで）を超えるので外しました`);s.sp=null}}
    out.push({...x,set:s})});
  return{mem:out,notes};
}

/* ---- 入口 ---- */
async function tbView(arg){
  setHeader('1匹から組む','#/team');
  const n=+arg;
  if(n&&byNo[n]){const b=tbBase(n);
    if(TB&&TB.start!==b&&TB.mem.length>1&&!await askConfirm({title:'作りかけのパーティがあります',text:`「${byNo[TB.start].n}から組む」の作りかけ（${TB.mem.length}匹）を消して、${byNo[b].n}から始めますか？（保存したパーティは変わりません）`,ok:'新しく始める',danger:false})){}
    else if(!TB||TB.start!==b){TB=tbNew(b);TB_HIST=[];TB_PROP=null;TB_FIND=null;tbSave()}
    cur='#/tb';setUrl('#/tb')}
  tbDraw();
}
function tbDraw(){
  if(!TB){V.innerHTML=`<div class="tbd"><p class="note" style="padding:16px">まだ始めていません。最初の1匹を選ぶと、その1匹からパーティを組めます。</p><div class="btns" style="padding:0 16px"><button class="btn btn-p" id="tb-pick">${SVG(I.plus,16)}最初の1匹を選ぶ</button></div></div>`;
    document.getElementById('tb-pick').onclick=async()=>{const no=await pickMon(0);if(no)nav('#/tb/'+tbBase(no))};return}
  const st=byNo[TB.start],tab=['find','cond','manual'].includes(TB.tab)?TB.tab:'manual';
  const fmtWarn=TB.fmt!==FMT?`<div class="mvp-warn tbd-fmtw">このパーティは<b>${tbFmtN(TB.fmt)}</b>で作り始めました。いまの形式は<b>${tbFmtN(FMT)}</b>です。集計・計算は形式ごとに別なので、どちらで続けるか選んでください。
    <div class="btns"><button class="btn btn-s" data-tbfmt="${TB.fmt}">${tbFmtN(TB.fmt)}に戻す</button><button class="btn btn-s" data-tbfmt="keep">${tbFmtN(FMT)}で続ける</button></div></div>`:'';
  /* 道の切りかえ（2026/11/14 依頼主「UI Redesign」：説明の文は出さず、番号と名前だけ） */
  const tabs=[['find','1','環境のパーティ','① 環境のパーティ'],['cond','2','条件から組む','② 条件から組む'],['manual','3','自分で組む','③ 自分で組む']];
  V.innerHTML=`<div class="tbd">
    <div class="tbd-head"><a class="av" href="#/p/${st.no}">${monArt(st)}</a><div class="row-m"><div class="row-t">${nm(st)}<span class="mvp-tag">最初の1匹</span></div>
      <div class="tbd-ctx" title="公式の一覧 ${esc(MVP_CURRENT.fetched)}">${tbFmtN(FMT)}・レギュレーション ${esc(MVP_CURRENT.reg)}</div></div></div>
    ${fmtWarn}${(d=>d?`<div class="mvp-warn tbd-fmtw">集計（PokéKit・${esc(mvpMeta(FMT).month)}）の取得から${d}日たっています。いまの環境と違う可能性があります。</div>`:'')(tbStale(FMT))}
    <div class="tbd-tabs tbd-seg" role="tablist">${tabs.map(([k,n,t,full])=>`<button role="tab" class="tbd-tab" data-tbtab="${k}" aria-selected="${tab===k}" aria-label="${full}"><span class="tbd-tn">${n}</span><b>${t}</b></button>`).join('')}</div>
    <div id="tb-body"></div>
    <div class="tbd-bar"><div class="tbd-bar-m">${TB.mem.map(x=>`<span class="av" title="${esc(byNo[x.no].n)}">${monArt(byNo[x.no])}</span>`).join('')}<small>${tab==='manual'?'':'下書き '}${TB.mem.length}/6匹</small></div>
      ${tab==='manual'?'<button class="btn btn-p" id="tb-go">パーティに入れる</button>':'<button class="btn btn-p" id="tb-go3" data-tbtab="manual">自分で組むへ</button>'}</div></div>`;
  V.querySelectorAll('[data-tbtab]').forEach(b=>b.onclick=()=>{TB.tab=b.dataset.tbtab;tbSave();tbDraw()});
  V.querySelectorAll('[data-tbfmt]').forEach(b=>b.onclick=()=>{const v=b.dataset.tbfmt;if(v==='keep'){TB.fmt=FMT;TB_PROP=null;TB_FIND=null}else setFmt(v);tbSave();tbDraw()});
  const go=document.getElementById('tb-go');if(go)go.onclick=()=>tbTransfer(TB.mem,`${formInfo(st).base}から組む`);
  const body=document.getElementById('tb-body');
  if(tab==='manual')tbManual(body);else if(tab==='find')tbFind(body);else tbCond(body);
}
/* パーティに入れる：既存の useTeam（空いている枠へ。空きがなければ確かめてから入れかえ）。育成は確かめてから */
/* 集計の型（PokéKit）の能力ポイントは計算のための仮定（MVP_SP）なので、パーティには入れない（D2。パーティの画面で決める） */
function tbForParty(mem){const notes=[];
  const out=mem.map(x=>{if(x.src==='pokekit'&&!x.spReal&&x.set&&x.set.sp){notes.push(byNo[x.no].n);return{...x,set:{...x.set,sp:null}}}return x});
  return{mem:out,notes:notes.length?[`${notes.join('・')}：集計の型には能力ポイントが無い（計算では仮に決めていた）ので、能力ポイントは入れません。パーティの画面で決めてください`]:[]}}
async function tbTransfer(mem,name){
  if(!mem.length)return;
  const V2=tbValidate(mem),F=tbForParty(V2.mem),notes=[...V2.notes,...F.notes];
  if(notes.length&&!await askConfirm({title:'入れる前に確かめてください',text:notes.join('\n'),ok:'このまま入れる',danger:false}))return;
  await useTeam(name,F.mem.map(x=>({no:x.no,set:x.set})));
}
const tbDblNote=()=>FMT==='double'?`<p class="mvp-dbl"><b>ダブルの評価はまだ完成していません。</b>1匹ずつの1対1だけで比べていて、ねこだまし・おいかぜ・トリックルームの効果・範囲技・このゆびとまれ・まもる・味方との組み合わせは計算に入っていません。</p>`:'';

/* ===================== ③ 自分で組む ===================== */
function tbManual(el){
  const tok=++TB_TOK;
  /* 2026/11/14 UI：枠は1行ずつ（名前・型の出どころの短い名前・入れかえ・外す）。育成と出典は「育成」を開いたときだけ */
  el.innerHTML=`${tbDblNote()}<div id="tb-sum"><p class="empty">分析中…（いまの${TB.mem.length}匹を、入れかえ案と同じ計算で見ています）</p></div>
    <div class="sec"><h2>あなたのパーティ（${TB.mem.length}/6）</h2>${TB_HIST.length?'<button class="btn btn-s tbd-undo" id="tb-undo">1つ前に戻す</button>':''}</div>
    <ul class="tbd-rows">${TB.mem.map((x,i)=>{const p=byNo[x.no];return `<li class="tbd-r" style="--c1:${COL[p.t[0]]};--c2:${COL[p.t[1]||p.t[0]]}">${ART_URL?`<a class="av" href="#/p/${p.no}">${monArt(p)}</a>`:`<a class="tbd-re" href="#/p/${p.no}" aria-label="${esc(p.n)}の図鑑">${typeEmblem(p)}</a>`}
      <details class="tbd-rd"><summary><b>${esc(formInfo(p).base)}${tbTyB(p)}</b><small>${tbStoneOf(x)?`<span class="tbd-six-m">メガシンカ：${esc(megaOf(x.no,tbStoneOf(x)).n)}</span>・`:''}${i===0?'最初の1匹・':''}${esc(TB_SRCS[x.src]||'')}<span class="tbd-more-l">育成 ›</span></small></summary><p class="note">${tbSetTxt(x.set)}${x.set?`<br><small>${esc(TB_SRC[x.src]||'')}${x.srcTxt?'：'+esc(x.srcTxt):''}</small>`:''}</p></details>
      <span class="tbd-rb"><button class="tbd-ib" data-tbrep="${i}" aria-label="${esc(p.n)}を入れかえる" title="入れかえる">${SVG(I.cycle,18)}</button>${i?`<button class="tbd-ib" data-tbrm="${i}" aria-label="${esc(p.n)}を外す" title="外す">${SVG(I.x,18)}</button>`:''}</span></li>`}).join('')}</ul>
    ${TB.mem.length<6?`<button class="tbd-add" data-tbadd="1"><span class="tbd-addi">${SVG(I.plus,16)}</span><span>ポケモンを追加</span><small>あと${6-TB.mem.length}匹</small></button>`:''}
    <div id="tb-an"></div>
    <div id="tb-sug"></div>
    <div id="tb-more"></div>`;
  const un=document.getElementById('tb-undo');if(un)un.onclick=()=>{const s=TB_HIST.pop();if(s){TB.mem=JSON.parse(s);tbSave();tbDraw()}};
  el.querySelectorAll('[data-tbadd]').forEach(b=>b.onclick=()=>tbPickAdd(-1));
  el.querySelectorAll('[data-tbrep]').forEach(b=>b.onclick=()=>tbPickAdd(+b.dataset.tbrep));
  el.querySelectorAll('[data-tbrm]').forEach(b=>b.onclick=async()=>{const i=+b.dataset.tbrm;if(!await tbMegaOk(i,'外す'))return;tbPush();TB.mem.splice(i,1);tbSave();tbDraw()});
  setTimeout(()=>{if(tok!==TB_TOK||!el.isConnected)return;
    let A;try{A=tbAnalyze(TB.mem)}catch(e){A={st:'error',why:String(e&&e.message||e)}}
    if(tok!==TB_TOK||!el.isConnected)return;
    const H=tbAnalyzeHTML(A,{next:true,split:true});document.getElementById('tb-sum').innerHTML=H.sum;document.getElementById('tb-an').innerHTML=H.rest;
    const mo=document.getElementById('tb-more');if(mo)mo.innerHTML=tbMoreHTML(A);
    setTimeout(()=>{if(tok!==TB_TOK||!el.isConnected)return;tbSugDraw(document.getElementById('tb-sug'),tok)},20)},30);
}
/* 追加（i<0）か入れかえ（i）。同じ種類（メガ・姿も同じ種類）は入れない。最初の1匹の入れかえは「最初の1匹から組み直す」 */
async function tbPickAdd(i){
  const no=await pickMon(0);if(!no)return;const b=tbBase(no);
  if(i===0){if(b!==TB.start)nav('#/tb/'+b);return}
  if(i>0&&!await tbMegaOk(i,'入れかえる'))return;
  if(TB.mem.some((x,k)=>k!==i&&tbFam(x.no)===tbFam(b))){toast('同じ種類のポケモンはもう入っています');return}
  if(i<0&&TB.mem.length>=6){toast('6匹そろっています');return}
  const S=mvpSet(FMT,b,{used:new Set(TB.mem.filter((_,k)=>k!==i).map(x=>x.set&&x.set.it&&x.set.it.k).filter(Boolean))});
  const e={no:b,set:S.st==='ok'?S.sv:null,src:S.st==='ok'?'pokekit':'none',srcTxt:S.st==='ok'?`${mvpSrcTxt(FMT)}（能力ポイントは仮定）`:''};
  if(S.st!=='ok')toast(`${byNo[b].n}：集計の型が組めないので、育成なしで入れました（${S.why||S.st}）`);
  tbPush();if(i<0)TB.mem.push(e);else TB.mem[i]=e;tbSave();tbDraw();
}
/* メガストーンを持つポケモン（下書きの育成で）。最後の1匹を外す・入れかえるときは確かめる（C3） */
const tbStoneOf=x=>{const k=x&&x.set&&x.set.it&&x.set.it.k;return k&&isStone(k)&&megaOf(x.no,k)?k:null};
async function tbMegaOk(i,verb){const x=TB.mem[i];if(!tbStoneOf(x)||TB.mem.some((y,k)=>k!==i&&tbStoneOf(y)))return true;
  return askConfirm({title:'メガシンカできるポケモンがいなくなります',text:`${byNo[x.no].n}はパーティでただ1匹メガストーン（${ITEMN[tbStoneOf(x)]||''}）を持っています。${verb}と、メガシンカできるポケモンがいなくなります。メガシンカなしで組むならそのままで構いません。`,ok:verb,danger:false})}
/* 1匹ずつ：何をしているか（C2／B5）。3つを分けて数える：1対1で有利・安全に交代で受けられる（いちばん痛い技で50%未満）・後出ししてから勝てる。
   そのポケモンがメガストーンを持つなら「そのポケモンがメガシンカ」の場合、ほかは「メガシンカなし」の場合で数える */
function tbMemInfo(E,mem){
  if(!E||E.st!=='ok')return [];
  const ms=mem.map(x=>prMon({no:x.no,set:x.set}));
  return mem.map((x,i)=>{const sc=E.scen.find(s=>s.u===i)||E.scen.find(s=>s.key==='none')||E.scen[0];
    const nm=r=>r.op.n;let adv=[],recv=[],sw=[],only=[],threat=[];
    sc.rows.forEach(r=>{const z=r.z[i];if(!z)return;if(z.r>=4)adv.push(r);if(z.recv)recv.push(r);if(z.sw)sw.push(r);
      const good=v=>v&&(v.r>=4||v.sw);if(good(z)&&!r.z.some((v,j)=>j!==i&&good(v)))only.push(r);
      if(z.oh&&r.op.rank<=MVP_TOPN)threat.push(r)});
    const d=prDef(ms[i]);const wt=T.filter(t=>d[t]>=2&&ms.filter((m,j)=>j!==i&&prDef(m)[t]>=2).length>=1&&!ms.some(m=>prDef(m)[t]<=.5));
    return{i,sc:sc.label,n:sc.rows.length,adv:adv.map(nm),recv:recv.map(nm),sw:sw.map(nm),only:only.map(nm),threat:threat.map(nm),wt,roles:(E.roles[i]||[]).map(r=>r.n)}});
}
const tbList=(a,n)=>a.length?a.slice(0,n||4).map(esc).join('・')+(a.length>(n||4)?` ほか${a.length-(n||4)}匹`:''):'';
/* 1匹ずつ（2026/11/14 UI）：1行に 名前・おもな役わり・いちばんの働き・気をつけること。3つの数と相手の名前は開いたときだけ */
const TB_3=[['adv','1対1で有利','1対1で撃ち合って有利（相手が先に倒れる）'],['recv','安全に受けられる','相手のいちばん痛い技でもHPの半分未満しか受けない＝交代で受けに出せる'],['sw','後出しして勝てる','交代で1発受けてから、そのあとの撃ち合いでも先に倒せる']];
function tbMemInfoHTML(f,mem){return `<ul class="tbd-mi">${f.map(z=>{const p=byNo[mem[z.i].no];
  const main=z.only.length?`${z.only.length}匹の相手に、このポケモンだけが答えられる`:z.adv.length?`${z.adv.length}匹の相手に1対1で有利`:z.recv.length?`${z.recv.length}匹の相手の攻撃を安全に受けられる`:'上位の相手に有利な対面が少ない';
  const warn=[z.threat.length?`上位の${z.threat.length}匹から一撃`:'',z.wt.length?`${z.wt.join('・')}の弱点が重なる`:''].filter(Boolean);
  return `<li><details class="tbd-mid"><summary><span class="av">${monArt(p)}</span><span class="tbd-mim"><b>${esc(formInfo(p).base)}</b><small>${z.roles.length?esc(z.roles[0])+(z.roles.length>1?` ほか${z.roles.length-1}`:''):'補助の役わりなし'}</small></span>
    <span class="tbd-mis"><span>${esc(main)}</span>${warn.length?`<small class="tbd-bad">${esc(warn.join('・'))}</small>`:''}</span></summary>
    <div class="tbd-mib"><small>上位${z.n}匹の相手に対して（${esc(z.sc)}）</small>
    <dl class="tbd-dl tbd-mi3">${TB_3.map(([k,t,d])=>`<dt title="${esc(d)}">${t} <b>${z[k].length}</b></dt><dd>${z[k].length?tbList(z[k],6):'なし'}<small>${esc(d)}</small></dd>`).join('')}</dl>
    ${z.roles.length?`<small>役わり（型の技と特性から）：${z.roles.map(esc).join('・')}</small>`:''}
    ${z.only.length?`<small>このポケモンだけが有利か後出しで答えられる相手：${tbList(z.only,6)}</small>`:''}
    ${z.threat.length?`<small class="tbd-bad">上位の相手から一撃で倒される：${tbList(z.threat,6)}</small>`:''}
    ${z.wt.length?`<small class="tbd-bad">ほかのポケモンと重なる弱点（受けられるポケモンなし）：${z.wt.map(esc).join('・')}</small>`:''}</div></details></li>`}).join('')}</ul>
  <p class="note tbd-fine">「1対1で有利」「安全に受けられる」「後出しして勝てる」は別のことです。1対1で有利でも、交代で受けに出せるとは限りません。押すと数と相手が出ます。</p>`}
/* タイプの表（C1）：タイプごとに弱点の匹数・半減以下の匹数（特性込み）と、攻撃の範囲（技の登録・型があればその攻撃技、無ければタイプ一致） */
function tbTypes(mem){
  const ms=mem.map(x=>prMon({no:x.no,set:x.set})),def=T.map(t=>({t,w:ms.filter(m=>prDef(m)[t]>=2).length,r:ms.filter(m=>prDef(m)[t]<=.5).length}));
  let est=false;const at=new Set();mem.forEach((x,i)=>{const mv=(x.set&&x.set.mv||[]).map(m=>MV[m.id]).filter(v=>v&&v[2]!==0);
    if(mv.length)mv.forEach(v=>at.add(v[1]));else{est=true;ms[i].t.forEach(t=>at.add(t))}});
  const noSE=T.filter(t=>![...at].some(a=>mult(a,[t])>=2));
  return{def,at:[...at],noSE,est};
}
/* タイプ（2026/11/14 UI）：受けられるポケモンがいない弱点だけを重い順に。18タイプの表は開いたときだけ（計算・定義は前と同じ） */
const tbTyBad=Y=>Y.def.filter(d=>d.w>=1&&!d.r).sort((a,b)=>b.w-a.w||T.indexOf(a.t)-T.indexOf(b.t));
function tbTypesHTML(Y){const bad=tbTyBad(Y),full=[...Y.def].sort((a,b)=>(b.w>=2&&!b.r)-(a.w>=2&&!a.r)||(b.w-b.r)-(a.w-a.r)||T.indexOf(a.t)-T.indexOf(b.t));
  return `<div class="tbd-blk"><h3>タイプの相性</h3>
  ${bad.length?`<ul class="tbd-tyl">${bad.map(d=>`<li class="${d.w>=2?'tbd-bad':''}">${chip(d.t)}<span>弱点 ${d.w}匹・半減以下で受けられるポケモンなし</span></li>`).join('')}</ul>`:'<p class="tbd-ok">どのタイプにも、半減以下で受けられるポケモンがいます。</p>'}
  <p class="tbd-sub">攻撃で抜群を取れないタイプ：${Y.noSE.length?Y.noSE.map(chip).join(''):'なし'}${Y.est?'<small>（技が分からないポケモンはタイプ一致の技で数えています）</small>':''}</p>
  <details class="tbd-set tbd-ty"><summary>18タイプの表を見る</summary>
  <div class="tbd-tyg">${full.map(d=>`<div class="tbd-tyr${d.w>=2&&!d.r?' tbd-bad':''}">${chip(d.t)}<span>弱点 <b>${d.w}</b></span><span>半減以下 <b>${d.r}</b></span></div>`).join('')}</div>
  <p class="note">赤い行：2匹以上が弱点で、半減以下で受けられるポケモンがいないタイプ。特性（ふゆう・ちょすい等）も入れています。半減以下で受けられても、交代で安全に受けられるとは限りません（1匹ずつの「安全に受けられる」を見てください）。タイプの数だけでパーティの良し悪しは決まりません。</p></details></div>`}
/* いまの下書きの分析：入れかえ案と同じ評価（mvpEvalTeam）＋タイプの受け・役わり・素早さ */
function tbAnalyze(mem){
  if(!MVP_DATA.sets[FMT])return{st:'nodata',why:`${tbFmtN(FMT)}のデータが無い`};
  const E=tbEval(mem);if(E.st!=='ok')return E;
  const ms=mem.map(x=>prMon({no:x.no,set:x.set})).filter(Boolean);
  const holes=prHoles(ms);
  const roles={};E.roles.forEach((rs,i)=>rs.forEach(r=>{(roles[r.k]=roles[r.k]||[]).push(i)}));
  const over=Object.entries(roles).filter(([k,v])=>v.length>=3).map(([k,v])=>({k,n:MVP_ROLES[k][0],who:v}));
  const miss=['trickroom','tailwind','pivot','hazclear','hazard'].filter(k=>!roles[k]).map(k=>MVP_ROLES[k][0]);
  const spd=mem.map((x,i)=>({i,p:ms[i]})).filter(z=>z.p).sort((a,b)=>b.p.s[5]-a.p.s[5]);
  return{st:'ok',E,holes,roles,over,miss,spd,mem,info:tbMemInfo(E,mem),types:tbTypes(mem)};
}
/* 画面の分析（2026/11/14 依頼主「UI Redesign」）：①まとめ（状態・重い弱点・いちばんの問題・次の一手）②1匹ずつ・タイプ ③くわしい数字は下の tbMoreHTML（開いたときだけ）。
   数はすべて tbAnalyze の結果のまま（新しい判定はしない） */
const TB_WKS={none:'1対1で有利に戦えるポケモンがいない',nosw:'交代で受けられるポケモンがいない',ohko:'半分以上のポケモンが一撃で倒される',nohit:'半分以上削れるポケモンがいない'};
const tbScen0=E=>E.scen.find(s=>s.key==='none')||E.scen[0];
function tbSumHTML(A,opt){
  const sc=tbScen0(A.E),crit=sc.weak.filter(w=>w.crit),by={};crit.forEach(w=>(by[w.k]=by[w.k]||[]).push(w.op.n));
  const top=Object.entries(by).sort((a,b)=>b[1].length-a[1].length||Object.keys(TB_WKS).indexOf(a[0])-Object.keys(TB_WKS).indexOf(b[0]));
  const bad=tbTyBad(A.types),heavy=bad.filter(d=>d.w>=2),other=bad.filter(d=>d.w<2);
  const meg=A.E.scen.filter(s=>s.key!==sc.key).map(s=>`${esc(s.label)}：${s.weak.filter(w=>w.crit).length}件`);
  return `<section class="tbd-sum" aria-label="いまのパーティの状態">
    <div class="tbd-sumh"><span class="tbd-big ${crit.length?'tbd-bad':'tbd-okc'}">${crit.length}</span><div><b>大きな弱点 ${crit.length}件</b><small>${esc(sc.label)}・上位${A.E.scen[0].rows.length}匹の相手に対して${meg.length?`（${meg.join('・')}）`:''}</small></div></div>
    <dl class="tbd-sumd">
      ${top.length?`<dt>いちばんの問題</dt><dd><b>${esc(TB_WKS[top[0][0]])}</b>相手 ${top[0][1].length}匹（${tbList(top[0][1],3)}）${top.length>1?`<small>ほか：${top.slice(1).map(([k,v])=>`${esc(TB_WKS[k])} ${v.length}匹`).join('・')}</small>`:''}</dd>`:''}
      ${heavy.length?`<dt>重い弱点タイプ</dt><dd>${heavy.map(d=>chip(d.t)).join('')}<small>2匹以上が弱点で、半減以下で受けられるポケモンがいない</small></dd>`:''}
      ${other.length?`<dt>ほかの弱点タイプ</dt><dd>${other.map(d=>chip(d.t)).join('')}<small>受けられるポケモンがいない</small></dd>`:''}
      ${A.miss.length?`<dt>まだいない役わり</dt><dd>${A.miss.map(esc).join('・')}<small>必ず要るわけではありません</small></dd>`:''}
    </dl>
    ${opt&&opt.next?'<div id="tb-next" class="tbd-next"><small>次の一手を計算中…</small></div>':''}</section>`}
function tbAnalyzeHTML(A,opt){
  if(A.st!=='ok'){const e=`<p class="note"><b>分析できませんでした</b>：${esc(A.why||A.st)}</p>`;return opt&&opt.split?{sum:e,rest:''}:e}
  const sum=tbSumHTML(A,opt),rest=`${A.info&&A.info.length?`<div class="tbd-blk"><h3>1匹ずつの働き</h3>${tbMemInfoHTML(A.info,A.mem)}</div>`:''}
    ${A.types?tbTypesHTML(A.types):''}`;
  return opt&&opt.split?{sum,rest}:sum+rest;
}
/* くわしい分析（開いたときだけ）：場合ごとの大きな弱点の全部・役わり・素早さ・出典（前の画面の中身をそのまま） */
function tbMoreHTML(A){
  if(!A||A.st!=='ok')return '';
  const nmI=i=>esc(formInfo(byNo[A.mem[i].no]).base);
  const rl=Object.entries(A.roles).map(([k,v])=>`${esc(MVP_ROLES[k][0])}（${v.map(nmI).join('・')}）`).join('、');
  return `<details class="tbd-set tbd-more"><summary>くわしい分析（大きな弱点の全部・役わり・素早さ・出典）</summary>
    ${mvpWeakHTML(A.E)}
    <div class="tbd-an2">
      <p><b>受けにくいタイプ</b>：${A.holes.length?A.holes.map(chip).join(''):'なし（2匹以上が弱点で、半減以下で受けられるポケモンがいないタイプはありません）'}</p>
      <p><b>役わり</b>（型の技と特性から）：${rl||'まだ見つかりません'}</p>
      ${A.over.length?`<p class="note">3匹以上が同じ役わり：${A.over.map(o=>`${esc(o.n)}（${o.who.map(nmI).join('・')}）`).join('、')}</p>`:''}
      <p><b>素早さ</b>（種族値の速い順）：${A.spd.map(z=>`${nmI(z.i)} ${z.p.s[5]}`).join('・')}</p>
    </div>
    <p class="note" style="color:var(--mute)">相手は ${esc(mvpSrcTxt(FMT))} の使用率の上位${MVP_OPPN}匹。ゲーム内の公式の集計ではありません。メガシンカは「なし」と1匹ずつの場合に分けて計算しています。</p></details>`;
}
/* ---- 候補（6匹未満）：PokéKit の型が組める・使えると確認できたポケモンを、入れたあとの6匹（いまの匹数＋1）で計算し直す ---- */
const TB_PRE=8;
function tbRowOf(fmt,no){const R=mvpRows(fmt);return R&&(R.rows.find(r=>r.no===no&&!r.stone)||R.rows.find(r=>r.no===no))||null}
/* 一緒に使われる仲間（PokéKit の tm）：いまのポケモンのだれかの使用者のうち、その候補も入れていた人の割合のいちばん高いもの */
function tbCo(fmt,mem,row){let best=null;mem.forEach(x=>{const r=tbRowOf(fmt,x.no);const t=r&&(r.tm||[]).find(([id])=>id===row.id);if(t&&(!best||t[1]>best.pc))best={pc:t[1],with:x.no}});return best}
/* 1匹を足したときを計算し直す（候補の一覧と、②の「できれば入れたいポケモン」で同じ計算） */
function tbCandEval(mem,E0,c){
  const E1=tbEval([...mem,{no:c.r.no,set:c.S.sv}]);if(E1.st!=='ok')return null;
  const C=mvpCompare(E0,E1,0,c.r.no);
  const addR=(E1.roles[E1.roles.length-1]||[]).filter(r=>!E0.roles.some(rs=>rs.some(z=>z.k===r.k)));
  const ovR=(E1.roles[E1.roles.length-1]||[]).map(r=>({r,who:E0.roles.map((rs,i)=>rs.some(z=>z.k===r.k)?i:-1).filter(i=>i>=0)})).filter(z=>z.who.length);
  const cw=prDef(prMon({no:c.r.no,set:c.S.sv})),ovT=mem.map((x,i)=>{const d=prDef(prMon({no:x.no,set:x.set}));return{i,t:T.filter(t=>cw[t]>=2&&d[t]>=2)}}).filter(z=>z.t.length);
  return{...c,E1,C,addR,ovR,ovT}}
function tbCands(mem,opt){
  opt=opt||{};const fmt=FMT,R=mvpRows(fmt);if(!R)return{st:'nodata',why:`${tbFmtN(fmt)}のデータが無い`};
  const ent=tbEntries(mem),E0=opt.E0||tbEval(mem);if(E0.st!=='ok')return E0;
  const fams=new Set(mem.map(x=>tbFam(x.no))),ng=new Set((opt.ng||[]).map(tbFam));
  const used=new Set(mvpTeamSets(ent,fmt).map(t=>t.item).filter(Boolean));
  const crit=new Map();E0.scen.forEach(s=>s.weak.filter(w=>w.crit).forEach(w=>crit.set(w.op.key,w.op)));
  const O=mvpOpps(fmt),pre=[],seen=new Set();
  mvpCtx(ent,()=>[...R.rows].sort((a,b)=>a.rank-b.rank).forEach(r=>{
    if(mvpLegal(r.no).st!=='ok'||fams.has(tbFam(r.no))||ng.has(tbFam(r.no)))return;
    if(r.stone&&(mvpStoneSt(r.stone,r.no)!=='ok'||opt.noMega||(opt.megaOnly&&opt.megaOnly!==r.no)))return;
    const id=r.no+'|'+(r.stone||'');if(seen.has(id))return;seen.add(id);
    const S=mvpSet(fmt,r.no,{stone:r.stone,used});if(S.st!=='ok')return;
    let a;try{a=mkMon(byNo[r.no],'me',savedToCalc(r.no,S.sv))}catch(e){return}
    let hit=0;O.list.forEach(op=>{if(!crit.has(op.key))return;const z=mvpMatch(a,'c:'+id+':'+JSON.stringify(S.sv),op,E0.wx);if(z&&(z.r>=4||z.sw))hit++});
    pre.push({r,S,hit,co:tbCo(fmt,mem,r)})}));
  pre.sort((x,y)=>y.hit-x.hit||((y.co&&y.co.pc)||0)-((x.co&&x.co.pc)||0)||x.r.no-y.r.no||(x.r.stone||'').localeCompare(y.r.stone||''));
  const res=pre.slice(0,opt.n||TB_PRE).map(c=>tbCandEval(mem,E0,c)).filter(Boolean);
  /* 並べ方（理由をそのまま書ける順）：新しい大きな弱点を作らない→減る大きな弱点が多い→残る大きな弱点が少ない→一緒に使われる割合→図鑑番号 */
  res.sort((x,y)=>(x.C.cm>0)-(y.C.cm>0)||y.C.cf-x.C.cf||x.C.worstC1-y.C.worstC1||((y.co&&y.co.pc)||0)-((x.co&&x.co.pc)||0)||x.r.no-y.r.no);
  return{st:'ok',E0,res,pre:pre.length,rows:R.rows.length};
}
function tbSugDraw(el,tok){
  if(!el)return;
  if(TB.mem.length>=6){el.innerHTML='<p class="empty">6匹そろいました。入れかえ案を計算中…</p>';
    setTimeout(()=>{if(tok!==TB_TOK||!el.isConnected)return;let R;try{R=mvpSwaps(tbEntries(),FMT)}catch(e){R={st:'error',why:String(e&&e.message||e)}}
      if(tok!==TB_TOK||!el.isConnected)return;el.innerHTML=`<div class="sec"><h2>6匹の入れかえ案</h2></div>`+mvpResultHTML(R).replace(/<p class="mvp-dbl">[\s\S]*?<\/p>/,'');
      el.querySelectorAll('[data-mvsw]').forEach(b=>b.onclick=async()=>{const [i,no,st]=b.dataset.mvsw.split(':');const ix=+i,n=+no;if(!TB.mem[ix])return;
        if(ix===0){toast('最初の1匹は入れかえません');return}
        const S=mvpSet(FMT,n,{stone:st||null,used:new Set(TB.mem.filter((_,k)=>k!==ix).map(x=>x.set&&x.set.it&&x.set.it.k).filter(Boolean))});if(S.st!=='ok'){toast('この型は使えなくなりました');return}
        if(!await askConfirm({title:`${byNo[TB.mem[ix].no].n}を${byNo[n].n}に入れかえますか？`,text:'「1つ前に戻す」で戻せます。',ok:'入れかえる',danger:false}))return;
        tbPush();TB.mem[ix]={no:n,set:S.sv,src:'pokekit',srcTxt:`${mvpSrcTxt(FMT)}（能力ポイントは仮定）`};tbSave();tbDraw()})},30);return}
  el.innerHTML='<p class="empty">候補を計算中…</p>';
  let R;try{R=tbCands(TB.mem)}catch(e){R={st:'error',why:String(e&&e.message||e)}}
  if(tok!==TB_TOK||!el.isConnected)return;
  const nx=document.getElementById('tb-next');
  if(R.st!=='ok'){el.innerHTML=`<p class="note"><b>候補を計算できませんでした</b>：${esc(R.why||R.st)}</p>`;if(nx)nx.innerHTML='';return}
  const nmI=i=>esc(formInfo(byNo[TB.mem[i].no]).base);
  if(nx){const c=R.res[0];nx.innerHTML=c?`<span>次の一手：<b>${esc(formInfo(byNo[c.r.mega||c.r.no]).base)}</b>を入れる（${tbCandHead(c)}）</span><a href="#tb-sug" class="tbd-lk" data-tbgo="sug">候補を見る${SVG(I.chev,14)}</a>`:'<span>候補が見つかりませんでした。</span>';
    const g=nx.querySelector('[data-tbgo]');if(g)g.onclick=e=>{e.preventDefault();el.scrollIntoView({behavior:'smooth',block:'start'})}}
  el.innerHTML=`<div class="tbd-blk"><h3>次に入れる候補</h3><p class="tbd-sub">新しい大きな弱点を作らない → 減る大きな弱点が多い順</p>
    ${R.res.map((c,k)=>tbCandCard(c,k,nmI)).join('')||'<p class="note">候補が見つかりませんでした。</p>'}
    <p class="note tbd-fine">くわしく比べた候補 ${R.res.length}匹（集計の${R.rows}匹から、M-D で使える・型が組める・持ち物が重ならないポケモンを、いまの大きな弱点の相手に有利か後出しできる数で並べた上位）。勝率ではありません。</p></div>`;
  el.querySelectorAll('[data-tbin]').forEach(b=>b.onclick=()=>{const c=R.res[+b.dataset.tbin];if(TB.mem.length>=6)return;
    tbPush();TB.mem.push({no:c.r.no,set:c.S.sv,src:'pokekit',srcTxt:`${mvpSrcTxt(FMT)}（能力ポイントは仮定）`});tbSave();tbDraw()});
  el.querySelectorAll('[data-tbvs]').forEach(b=>b.onclick=()=>{const k=+b.dataset.tbvs,c=R.res[k],box=document.getElementById('tb-cmp'+k);
    box.innerHTML=`<p class="tbd-sub">どのポケモンと入れかえたときを見ますか？</p><div class="tbd-pick" role="group">${TB.mem.map((x,i)=>i?`<button class="tbd-chipb" data-tbvi="${i}" aria-pressed="false">${nmI(i)}</button>`:'').join('')}</div><div class="tbd-cmpr"></div>`;
    box.querySelectorAll('[data-tbvi]').forEach(q=>q.onclick=()=>{const i=+q.dataset.tbvi,out=box.querySelector('.tbd-cmpr');
      box.querySelectorAll('[data-tbvi]').forEach(z=>z.setAttribute('aria-pressed',z===q));
      const E1=tbEval(TB.mem.map((x,j)=>j===i?{no:c.r.no,set:c.S.sv}:x)),C=mvpCompare(R.E0,E1,TB.mem[i].no,c.r.no,i);
      out.innerHTML=tbCmpHTML(C,i,c,nmI)+`<details class="tbd-set"><summary>くわしい比べ方</summary>${mvpCardHTML({i,outNo:TB.mem[i].no,c,S:c.S,C,E1},9).replace(/<div class="btns"[\s\S]*$/,'</div></div>')}</details>`+`<button class="tbc-sw" data-tbsw="${i}">${SVG(I.cycle,16)}${nmI(i)}と入れかえる</button>`;
      out.querySelector('[data-tbsw]').onclick=()=>{tbPush();TB.mem[i]={no:c.r.no,set:c.S.sv,src:'pokekit',srcTxt:`${mvpSrcTxt(FMT)}（能力ポイントは仮定）`};tbSave();tbDraw()}})});
}
/* 候補のカード（2026/11/14 UI）：名前・大きな弱点の増減・いちばんの理由・気をつけること。くわしい中身は開いたときだけ（中身は前と同じ） */
const tbPair0=C=>C.pairs.find(z=>z.b.key==='none')||C.pairs[0];
const tbCandHead=c=>{const z=tbPair0(c.C);return z?`大きな弱点 ${z.a.weak.filter(w=>w.crit).length} → ${z.c1}件`:'比べられる場合なし'};
const tbCandNum=c=>{const z=tbPair0(c.C);if(!z)return '比べられる場合なし';const a=z.a.weak.filter(w=>w.crit).length,b=z.c1;
  return `<span class="tbd-num">大きな弱点 <s>${a}</s><span aria-hidden="true">→</span><b class="${b<a?'tbd-up':b>a?'tbd-dn':''}">${b}</b>件</span><span class="tbd-sr">${tbCandHead(c)}</span>`};
function tbCandCard(c,k,nmI){
  const p=byNo[c.r.mega||c.r.no],C=c.C,fx=C.pairs.flatMap(z=>z.fixed.filter(w=>w.crit)),mk=C.pairs.flatMap(z=>z.made);
  const fx0=(tbPair0(C)||{fixed:[]}).fixed.filter(w=>w.crit);
  const why=fx0.length?`解決：${esc(fx0[0].op.n)}（${esc(TB_WKS[fx0[0].k])}）${fx0.length>1?` ほか${fx0.length-1}件`:''}`:c.addR.length?`加わる役わり：${c.addR.map(r=>esc(r.n)).join('・')}`:'大きな弱点は減らない';
  const trade=C.cm?`新しく大きな弱点 ${C.cm}件（${esc(mk.filter(w=>w.crit)[0].op.n)}など）`:c.ovT.length?`${esc(c.ovT[0].t.join('・'))}の弱点が${nmI(c.ovT[0].i)}と重なる`:mk.length?`小さな弱点が${mk.length}件できる`:'';
  return `<div class="pr-c tbd-c tbc"><div class="tbc-h"><a class="av" href="#/p/${p.no}">${monArt(p)}</a><div class="row-m"><div class="row-t">${nm(p)}${tbTyB(p)}</div><div class="tbc-n">${tbCandNum(c)}</div></div>
    <button class="tbc-a" data-tbin="${k}" aria-label="${esc(p.n)}を追加">${SVG(I.plus,16)}<span>追加</span></button></div>
    <ul class="tbc-l"><li class="tbc-up">${why}</li>${trade?`<li class="tbc-dn">${trade}</li>`:''}</ul>
    <div class="tbc-f">${TB.mem.length>1?`<button class="tbd-lk" data-tbvs="${k}">いまのポケモンと比べる${SVG(I.chev,14)}</button>`:''}
    <details class="tbd-set tbc-d"><summary>くわしく</summary><div class="mvp-body">
      <div class="chips"><span class="mvp-tag mvp-ok">M-D で使える（公式の一覧で確認）</span>${C.cm?'<span class="mvp-tag mvp-unv">新しい大きな弱点あり</span>':''}</div>
      ${C.pairs.map(z=>`<div class="mvp-pl">${esc(z.b.label)}：大きな弱点 ${z.a.weak.filter(w=>w.crit).length} → ${z.c1}件</div>`).join('')}
      ${C.added.map(z=>`<div class="mvp-pl">${esc(z.label)}：大きな弱点 ${z.weak.filter(w=>w.crit).length}件<small>（新しくできる場合。比べる前が無いので並べ方には入れていません）</small></div>`).join('')}
      ${fx.length?`<div class="mvp-h">なくなる大きな弱点（この候補が解決する問題）</div><ul class="mvp-up">${fx.map(w=>`<li>${mvpWkTxt(w)}</li>`).join('')}</ul>`:''}
      ${mk.length?`<div class="mvp-h">新しくできる弱点</div><ul class="mvp-dn">${mk.map(w=>`<li>${mvpWkTxt(w)}${w.crit?'（大きな弱点）':''}</li>`).join('')}</ul>`:''}
      ${c.addR.length?`<p class="note">加わる役わり：${c.addR.map(r=>esc(r.n)).join('・')}</p>`:''}
      ${c.ovR.length||c.ovT.length?`<p class="note">重なり：${[...c.ovR.map(z=>`${esc(z.r.n)}（${z.who.map(nmI).join('・')}と同じ）`),...c.ovT.map(z=>`${z.t.join('・')}が弱点（${nmI(z.i)}と同じ）`)].join('、')}</p>`:''}
      ${c.co?`<p class="note">一緒に使われる割合：${nmI(TB.mem.findIndex(x=>x.no===c.co.with))}の使用者の${c.co.pc}%（Showdown の集計。強さの証拠ではありません）</p>`:''}
      <p class="note">入れる型：${esc(c.S.txt)}${c.S.notes.length?'。'+esc(c.S.notes.join('。')):''}<br>能力ポイントは仮定。出典：${esc(mvpSrcTxt(FMT))}</p></div></details></div>
    <div class="tbd-cmp" id="tb-cmp${k}"></div></div>`;
}
/* 弱点の短い書き方（3件まで。全部は「くわしい比べ方」） */
const tbWkShort=a=>a.length?a.slice(0,3).map(w=>`${esc(w.op.n)}<small class="tbd-wk">${esc(TB_WKS[w.k])}</small>`).join('')+(a.length>3?`<small>ほか${a.length-3}件</small>`:''):'なし';
/* 入れかえたときの比べ（良くなる・悪くなる・変わらない）。数は mvpCompare のまま */
function tbCmpHTML(C,i,c,nmI){const z=tbPair0(C);if(!z)return '<p class="note">比べられる場合がありません。</p>';
  const a0=z.a.weak.filter(w=>w.crit).length,up=z.fixed.filter(w=>w.crit),dn=z.made.filter(w=>w.crit),dn2=z.made.filter(w=>!w.crit),same=a0-up.length;
  const sl=z.slot&&z.slot.a&&z.slot.b?TB_3.map(([k,t])=>[t,z.slot.a[k],z.slot.b[k]]):[];
  return `<div class="tbd-cmpv"><div class="tbc-n">${nmI(i)} → ${esc(formInfo(byNo[c.r.mega||c.r.no]).base)}：大きな弱点 ${a0} → ${z.c1}件<small>（${esc(z.b.label)}）</small></div>
    <dl class="tbd-dl">
      <dt class="tbc-up">良くなる</dt><dd>${tbWkShort(up)}</dd>
      <dt class="tbc-dn">悪くなる</dt><dd>${dn.length?`<small>大きな弱点 ${dn.length}件</small>`+tbWkShort(dn):''}${dn2.length?`<small>小さな弱点 ${dn2.length}件</small>`:''}${!dn.length&&!dn2.length?'なし':''}${C.lastMegaLost?'<small>メガシンカできるポケモンがいなくなります</small>':''}</dd>
      <dt>変わらない</dt><dd>大きな弱点 ${same}件はそのまま</dd>
      ${sl.length?`<dt>その枠の働き</dt><dd>${sl.map(([t,a,b])=>`${t} ${a}→${b}匹`).join('・')}</dd>`:''}
    </dl></div>`}
/* ===================== ① 環境のパーティを見る ===================== */
/* 上位パーティ（サーバーの seasons）：出典の種類を分ける。勝率・順位は作らない */
const TB_CAT={chk:['確認済み','ランクバトルの最終順位の登録で、運営者が証拠を確認したもの'],self:['自己申告','ランクバトルの最終順位の登録（運営者の確認はまだ）'],auto:['記事から集計','公開された記事から、2つ以上の出典で一致した事実（6匹・順位など）だけを集めたもの'],op:['運営が登録','運営者が登録したもの（証拠の確認の記録はありません）']};
/* 2026/11/18：出どころはサーバーの source（4つ）。前の「運営者の登録＝確認済み」はやめた（確認の記録がないため） */
const tbCatOf=t=>t.source==='verified'?'chk':t.source==='article'||(!t.source&&t.auto)?'auto':t.source==='operator'?'op':'self';
/* 読めなかったシーズンは黙って飛ばさず failed に残す（A2）。total＝読めたシーズンのこの形式の登録の数（標本の大きさ） */
async function tbFindLoad(fmt){
  const all=((await authFetch('/api/seasons')).seasons||[]),ss=all.filter(s=>s.n>0).slice(0,4),out=[],failed=[];let total=0;
  for(const s of ss){let j;try{j=await authFetch(`/api/seasons/${s.id}/teams?fmt=${fmt}`)}catch(e){failed.push(s.name);continue}
    const ts=Array.isArray(j&&j.teams)?j.teams:[];total+=ts.length;
    ts.forEach(t=>out.push({...t,season:s.name,sid:s.id,team:(t.team||[]).filter(x=>byNo[x.no])}))}
  if(ss.length&&failed.length===ss.length)throw new Error('上位パーティを1シーズンも読めませんでした');
  return{fmt,seasons:ss.map(s=>({id:s.id,name:s.name,start:s.start||'',end:s.end||''})),nSeasons:all.length,failed,total,teams:out,at:Date.now()};
}
/* 登録された育成：出典の値を変えずに使う（A5）。能力ポイントが決まりの範囲外なら丸めずに使わない。名前の分からない技は数えて知らせる */
function tbRegSet(raw){const s=cleanSet(raw);if(!s)return{s:null,notes:[]};const notes=[];
  if(Array.isArray(raw.sp)&&(raw.sp.length!==6||raw.sp.some(v=>!(+v>=0&&+v<=SP_CAP))||raw.sp.reduce((a,b)=>a+(+b||0),0)>SP_TOTAL)){s.sp=null;notes.push(`登録の能力ポイントが決まり（合計${SP_TOTAL}・1つ${SP_CAP}まで）の外なので使っていません`)}
  const nm=Array.isArray(raw.mv)?raw.mv.length:0;if(nm>s.mv.length)notes.push(`当サイトの表に無い技が${nm-s.mv.length}つあり、出していません`);
  const known=s.mv.length||s.it||s.ab||s.sp;return{s:known?s:null,notes}}
const tbPeriod=s=>s&&(s.start||s.end)?`${s.start||'?'}〜${s.end||'?'}`:'期間の登録なし';
function tbFind(el){
  const tok=++TB_TOK,fmt=FMT,st=byNo[TB.start],f=tbFam(TB.start);
  el.innerHTML=`${tbDblNote()}<div id="tb-teams"><p class="empty">上位パーティを読み込み中…</p></div><div id="tb-sets"></div>`;
  document.getElementById('tb-sets').innerHTML=tbSetsHTML(fmt);
  tbSetsBind(document.getElementById('tb-sets'));
  const box=document.getElementById('tb-teams');
  const draw=()=>{if(tok!==TB_TOK||!box.isConnected)return;const D=TB_FIND;
    if(D.err){box.innerHTML=`<div class="tbd-blk"><div class="tbd-hd"><span class="tbd-kind tbd-kind-real">実際のパーティ</span><h3>上位パーティ</h3></div><div class="tbd-none tbd-err" role="alert"><b>読み込めませんでした</b><p>${esc(D.err)}</p><p>下の集計（Showdown）は使えます。</p><button class="tbd-pb" id="tb-fr">もう一度読む</button></div></div>`;
      document.getElementById('tb-fr').onclick=()=>{TB_FIND=null;tbFind(el)};return}
    const all=D.teams.filter(t=>t.team.some(x=>tbFam(x.no)===f));
    const flt=TB.fflt||{cat:'all',sid:'all'};
    const list=all.filter(t=>(flt.cat==='all'||tbCatOf(t)===flt.cat)&&(flt.sid==='all'||String(t.sid)===String(flt.sid)));
    const sIdx=new Map(D.seasons.map((s,i)=>[s.id,i]));
    list.sort((a,b)=>sIdx.get(a.sid)-sIdx.get(b.sid)||(a.rank==null)-(b.rank==null)||(a.rank||0)-(b.rank||0)||(b.rate||0)-(a.rate||0)||a.id-b.id);
    TB_FIND.list=list;
    const nm0=esc(formInfo(st).base);
    const scope=D.seasons.length?`調べたシーズン：${D.seasons.map(s=>`${esc(s.name)}（${esc(tbPeriod(s))}）`).join('・')}。${tbFmtN(fmt)}の登録 ${D.total}件のうち、${nm0}が入ったもの ${all.length}件`:'';
    const part=D.failed&&D.failed.length?`<div class="mvp-warn">一部のシーズン（${D.failed.map(esc).join('・')}）を読み込めませんでした。下の一覧はそれ以外のシーズンだけです。<div class="btns"><button class="btn btn-s" id="tb-fr2">もう一度読む</button></div></div>`:'';
    /* 2026/11/14 UI：見出しと「実際のパーティ」の札だけ。調べた範囲・並べ方は開いたときに */
    box.innerHTML=`<div class="tbd-blk"><div class="tbd-hd"><span class="tbd-kind tbd-kind-real">実際のパーティ</span><h3>上位パーティ</h3><span class="tbd-cnt">${tbFmtN(fmt)}・${all.length}件</span></div>
      <details class="tbd-set tbd-about"><summary>このリストについて</summary><p class="note">当サイトの「上位パーティ」に<b>登録された実際のパーティだけ</b>です（当サイトが組んだパーティは入れません）。並びは、新しいシーズン→順位→レート（強さの点数・勝率はつけていません）。大会の結果は区別して持っていません。</p>
      ${scope?`<p class="note tbd-scope">${scope}</p>`:''}</details>${part}
      <div class="pills tbd-flt">${[['all','すべて'],...Object.entries(TB_CAT).map(([k,v])=>[k,v[0]])].map(([k,t])=>`<button class="pill" data-tbcat="${k}" aria-pressed="${flt.cat===k}">${t}</button>`).join('')}</div>
      ${D.seasons.length>1?`<div class="pills tbd-flt">${[['all','全シーズン'],...D.seasons.map(s=>[String(s.id),s.name])].map(([k,t])=>`<button class="pill" data-tbsid="${esc(k)}" aria-pressed="${String(flt.sid)===k}">${esc(t)}</button>`).join('')}</div>`:''}
      ${list.length?list.slice(0,30).map((t,k)=>tbTeamCard(t,k)).join('')+(list.length>30?`<p class="note">新しい順に30件まで出しています（ほか${list.length-30}件）。</p>`:''):tbFindEmpty(all.length,D,nm0,fmt)}</div>`;
    const fr2=document.getElementById('tb-fr2');if(fr2)fr2.onclick=()=>{TB_FIND=null;tbFind(el)};
    box.querySelectorAll('[data-tbcat]').forEach(b=>b.onclick=()=>{TB.fflt={...flt,cat:b.dataset.tbcat};tbSave();draw()});
    box.querySelectorAll('[data-tbsid]').forEach(b=>b.onclick=()=>{TB.fflt={...flt,sid:b.dataset.tbsid};tbSave();draw()});
    box.querySelectorAll('[data-tbopen]').forEach(b=>b.onclick=()=>{const t=list[+b.dataset.tbopen];tbLoadTeam(t.team.map(x=>{const R=tbRegSet(x.set);return{no:x.no,set:R.s,src:R.s?'team':'teamnoset',srcTxt:`${t.season}・${TB_CAT[tbCatOf(t)][0]}`}}),`${t.season}の上位パーティ`)});
    box.querySelectorAll('[data-tbuse]').forEach(b=>b.onclick=()=>{const t=list[+b.dataset.tbuse];tbTransfer(t.team.map(x=>({no:x.no,set:tbRegSet(x.set).s,src:'team'})),`${t.season}・${t.rank?t.rank+'位':''}`)});
    box.querySelectorAll('[data-tbcalc]').forEach(b=>b.onclick=()=>{const t=list[+b.dataset.tbcalc],o=document.getElementById('tb-tc'+b.dataset.tbcalc);
      let A;try{A=tbAnalyze(t.team.map(x=>({no:x.no,set:tbRegSet(x.set).s})))}catch(e){A={st:'error',why:String(e)}}
      o.innerHTML=`<p class="note"><b>当サイトの分析</b>（登録した人の考えではありません）</p>`+tbAnalyzeHTML(A)+tbMoreHTML(A);b.remove()});
  };
  if(TB_FIND&&TB_FIND.fmt===fmt&&(TB_FIND.teams||TB_FIND.err)){draw();return}
  tbFindLoad(fmt).then(D=>{TB_FIND=D;draw()}).catch(e=>{TB_FIND={fmt,err:String(e&&e.message||e)};draw()});
}
/* 0件のとき（A3）：読み込みの失敗と見分けがつくように、何を調べて何が無かったかを書く */
function tbFindEmpty(nAll,D,nm0,fmt){
  const [h,b]=nAll?['この絞り込みに合うパーティはありません','上の「すべて」「全シーズン」を押すと、ほかの登録も見られます。']
    :!D.seasons.length?['登録されたパーティはまだありません',`当サイトの「上位パーティ」には、まだパーティが登録されたシーズンがありません。`]
    :[`${nm0}が入ったパーティは、まだ登録されていません`,`読み込みは成功しました。調べた${D.seasons.length}シーズンの${tbFmtN(fmt)}の登録 ${D.total}件に、${nm0}が入ったものはありませんでした。当サイトはパーティを作って載せることはしません。`];
  return `<div class="tbd-none" role="status"><b>${h}</b><p>${b}</p>${nAll?'':'<p>下の集計（Showdown）は、登録とは別に見られます。②・③で組むこともできます。</p>'}</div>`}
function tbTeamCard(t,k){
  const c=tbCatOf(t),me=t.team.find(x=>tbFam(x.no)===tbFam(TB.start));const ms=me?tbRegSet(me.set).s:null;
  const sObj=(TB_FIND&&TB_FIND.seasons||[]).find(s=>s.id===t.sid);
  const res=[t.rank?`最終${t.rank}位`:'',t.rate?`レート${t.rate}`:''].filter(Boolean).join('・');
  return `<div class="pr-c tbd-c"><div class="tbd-tt"><span class="mvp-tag ${c==='chk'?'mvp-ok':''}" title="${esc(TB_CAT[c][1])}">${TB_CAT[c][0]}</span><b>${esc(t.season)}</b><small>${esc(tbPeriod(sObj))}・${tbFmtN(FMT)}</small>${res?`<span>${esc(res)}${c==='self'?'（申告）':''}</span>`:''}</div>
    <div class="tbd-six">${t.team.map(x=>tbSixOne(x.no)).join('')}</div>
    <details class="tbd-set tbd-dt"><summary>6匹の育成・出典</summary>
      <p class="note">${esc(TB_CAT[c][1])}。${c==='auto'&&t.sources&&t.sources.length?`出典：${t.sources.map(u=>`<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener nofollow">${esc(u.replace(/^https?:\/\//,'').slice(0,40))}</a>`).join('／')}`:''}</p>
      <ul class="tbd-mem">${t.team.map(x=>{const R=tbRegSet(x.set);return `<li><b>${esc(byNo[x.no].n)}</b>：${R.s?tbSetTxt(R.s):'育成の登録なし'}${R.notes.length?`<br><small>${R.notes.map(esc).join('。')}</small>`:''}</li>`}).join('')}</ul>
      ${t.team.length<6?`<p class="note">登録は${t.team.length}匹です（6匹そろっていません。足りないポケモンを当サイトで補うことはしません）。</p>`:''}
      ${t.comment?`<p class="note"><b>登録した人のひとこと</b>：<span data-notr>${esc(t.comment)}</span></p>`:''}
      <p class="note">${esc(formInfo(byNo[TB.start]).base)}の育成：${ms?tbSetTxt(ms):'登録なし'}${ms&&ms.mv.length?`。型から分かる役わり：${mvpRoles(me.no,ms.mv.map(m=>m.id),ms.ab&&ms.ab.k,ms.it&&ms.it.k).map(r=>esc(r.n)).join('・')||'特になし'}（当サイトの読み取り）`:''}</p>
      <div id="tb-tc${k}"><button class="tbd-lk" data-tbcalc="${k}">このパーティを当サイトの計算で見る${SVG(I.chev,14)}</button></div></details>
    <div class="tbd-acts"><button class="tbd-lk" data-tbopen="${k}">編集する${SVG(I.chev,14)}</button><button class="tbd-pb" data-tbuse="${k}">パーティに入れる</button></div></div>`;
}
/* 最初の1匹の集計の型（PokéKit・形式ごと）と一緒に使われる仲間 */
function tbSetsHTML(fmt){
  const R=mvpRows(fmt),st=byNo[TB.start],m=mvpMeta(fmt);if(!R||!m)return `<p class="note">${tbFmtN(fmt)}の集計のデータがありません。</p>`;
  const rows=R.rows.filter(r=>r.no===TB.start);
  const sets=rows.map(r=>{const S=mvpSet(fmt,r.no,{stone:r.stone,anyLegal:true,anyMv:true});const p=byNo[r.mega||r.no];
    const unv=r.stone&&mvpStoneSt(r.stone,r.no)!=='ok';
    return `<div class="pr-c tbd-c"><div class="row"><span class="av">${monArt(p)}</span><div class="row-m"><div class="row-t">${nm(p)}</div><div class="chips"><span class="mvp-tag">使用率 ${r.usage}%・${r.rank}位（Showdown）</span>${unv?'<span class="mvp-tag mvp-unv">メガストーンは M-D で未確認</span>':''}</div></div></div>
      <p class="note" style="padding:0 16px 10px">${S.st==='ok'?esc(S.txt):'この行からは型を組めません（'+esc(S.why||S.st)+'）'}</p></div>`}).join('');
  const base=rows.find(r=>!r.stone)||rows[0];
  const tm=(base&&base.tm||[]).map(([id,pc])=>{const z=R.rows.find(r=>r.id===id);return z?{z,pc}:null}).filter(Boolean).slice(0,10);
  return `<div class="tbd-blk"><div class="tbd-hd"><span class="tbd-kind">集計・参考</span><h3>${esc(formInfo(st).base)}の集計の型</h3></div>
    <p class="tbd-sub">${esc(mvpSrcTxt(fmt))}。ゲーム内の公式の集計ではありません。</p>
    <details class="tbd-set tbd-about"><summary>この集計について</summary><p class="note">出典：${esc(mvpSrcTxt(fmt))}（取得 ${esc(m.fetched)}）。<b>Pokémon Showdown の集計で、ゲーム内の公式の集計ではありません。</b>型は、項目ごとにいちばん多いものを組み合わせたもので、この組み合わせのまま使われているとは限りません。能力ポイントは集計に無いので、計算では仮に決めています。</p></details>
    ${sets||`<p class="note">${esc(formInfo(st).base)}は${tbFmtN(fmt)}の集計の上位150匹に入っていません。</p>`}</div>
    ${tm.length?`<div class="tbd-blk"><div class="tbd-hd"><span class="tbd-kind">集計・参考</span><h3>一緒に使われる仲間</h3></div><p class="tbd-sub">${esc(formInfo(st).base)}を使った人のうち、その仲間も入れていた人の割合（Showdown）。6匹のパーティではありません。よく使われることは強さの証拠ではありません。</p>
      <ul class="tbd-tm">${tm.map(({z,pc})=>{const p=byNo[z.mega||z.no],lg=mvpLegal(z.no).st;return `<li><span class="av">${monArt(p)}</span><span class="tbd-tmn">${esc(p.n)}${tbTyB(p)}</span><b>${pc}%</b>${lg==='ok'&&!TB.mem.some(x=>tbFam(x.no)===tbFam(z.no))&&TB.mem.length<6?`<button class="tbd-ib tbd-ibp" data-tbtm="${z.no}" data-tbst="${z.stone||''}" aria-label="${esc(p.n)}を③に追加" title="③に追加">${SVG(I.plus,18)}</button>`:lg!=='ok'?'<small>M-D で未確認</small>':''}</li>`}).join('')}</ul></div>`:''}`;
}
function tbSetsBind(el){el.querySelectorAll('[data-tbtm]').forEach(b=>b.onclick=()=>{const no=+b.dataset.tbtm,st=b.dataset.tbst||null;
  if(st&&mvpStoneSt(st,no)!=='ok'){toast('このメガストーンは M-D で使えるか未確認です');return}
  if(TB.mem.length>=6||TB.mem.some(x=>tbFam(x.no)===tbFam(no)))return;
  const S=mvpSet(FMT,no,{stone:st,used:new Set(TB.mem.map(x=>x.set&&x.set.it&&x.set.it.k).filter(Boolean))});
  tbPush();TB.mem.push({no,set:S.st==='ok'?S.sv:null,src:S.st==='ok'?'pokekit':'none',srcTxt:S.st==='ok'?`${mvpSrcTxt(FMT)}（能力ポイントは仮定）`:''});tbSave();toast(`${byNo[no].n}を③の下書きに入れました`);tbDraw()})}
/* ①②の案を③の下書きに入れる（いまの下書きに2匹以上いれば確かめる） */
async function tbLoadTeam(mem,label){
  if(!mem.some(x=>tbFam(x.no)===tbFam(TB.start))){toast('最初の1匹が入っていません');return}
  if(TB.mem.length>1&&!await askConfirm({title:'下書きを入れかえますか？',text:`③の下書き（${TB.mem.length}匹）を「${label}」に入れかえます。「1つ前に戻す」で戻せます。保存したパーティは変わりません。`,ok:'入れかえる',danger:false}))return;
  const st=mem.find(x=>tbFam(x.no)===tbFam(TB.start));const rest=mem.filter(x=>x!==st);
  tbPush();TB.mem=[{...st,no:TB.start},...rest].slice(0,6);TB.tab='manual';tbSave();tbDraw();scrTo(0,0);
}

/* ===================== ② こだわり条件で組む ===================== */
/* 必ず守る条件：入れたいポケモン（最初の1匹＋2匹まで）・入れたくないポケモン・メガシンカ（おまかせ／なし／このポケモン）。
   できれば守る条件：構築のタイプ・できれば入れたいポケモン（3匹まで）・できれば欲しい役わり/戦い方（TB_STYLE）。
   できれば守る条件を、黙って必ず守る条件として扱わない（案Bは、勝ちやすさを下げないときだけ守る。守れなければ理由を書く） */
function tbCondCheck(c){
  c={...TB_CONDDEF,...c};
  const err=[],all=[TB.start,...c.must];
  all.forEach(no=>{const lg=mvpLegal(no);if(lg.st!=='ok')err.push(`${byNo[no].n}は${lg.st==='unverified'?'M-D で使えるか未確認です':'公式の M-D の一覧にありません'}（${lg.why||''}）。入れたいポケモンから外してください。`)});
  const fams=all.map(tbFam);if(new Set(fams).size!==fams.length)err.push('同じ種類のポケモンが入れたいポケモンに2回入っています。');
  c.ng.forEach(no=>{if(fams.includes(tbFam(no)))err.push(`${byNo[no].n}は「入れたいポケモン」と「入れたくないポケモン」の両方に入っています。どちらかから外してください。`)});
  c.want.forEach(no=>{if(fams.includes(tbFam(no)))err.push(`${byNo[no].n}は「入れたいポケモン」と「できれば入れたいポケモン」の両方に入っています。どちらかから外してください。`);
    if(c.ng.some(n=>tbFam(n)===tbFam(no)))err.push(`${byNo[no].n}は「できれば入れたいポケモン」と「入れたくないポケモン」の両方に入っています。どちらかから外してください。`)});
  KD_EXCL.forEach(([x,y])=>{if(c.style.includes(x)&&c.style.includes(y))err.push(`「${tbStyleN(x)}」と「${tbStyleN(y)}」は同時に選べません。`)});
  if(c.mega&&c.mega.startsWith('must:')){const no=+c.mega.slice(5);const ks=Object.keys(MEGA).filter(k=>MEGA[k][no]);
    if(!all.includes(no))err.push('メガシンカさせたいポケモンが、入れたいポケモンに入っていません。');
    else if(!ks.length)err.push(`${byNo[no].n}はメガシンカできません。`);
    else if(!ks.some(k=>mvpStoneSt(k,no)==='ok'))err.push(`${byNo[no].n}のメガストーン（${ks.map(k=>ITEMN[k]||k).join('・')}）は、M-D で使えるか確認できていません（公式ページで確認できたのは${[...MVP_DATA.legal.newMegas,...[...MVP_MD_MEGA].map(k=>ITEMN[k])].join('・')}だけ）。メガシンカを「おまかせ」か「なし」にしてください。`)}
  return err;
}
const tbStyleN=k=>(TB_STYLE.find(x=>x[0]===k)||[k,k])[1];
/* できれば守る条件の、止めはしないが知らせること */
function tbCondWarn(c){c={...TB_CONDDEF,...c};const w=[];
  c.want.forEach(no=>{const lg=mvpLegal(no);if(lg.st!=='ok')w.push(`できれば入れたいポケモンの${byNo[no].n}は${lg.st==='unverified'?'M-D で使えるか未確認':'公式の M-D の一覧に無い'}ので、どちらの案にも入れません。`)});
  if(c.type==='tr'&&c.style.some(k=>k==='fast'||k==='mid'))w.push('トリックルームの構築と「先に動く手段」「中速」は両立しにくい条件です（どちらかを守れないことがあります）。');
  return w.filter(Boolean)}
/* 構築のタイプの役わり（58-kodawari.js の kdBuild と同じ部品） */
function tbParts(type){const tp=KD_TYPES.find(t=>t[0]===type);if(!tp||type==='auto')return{tp,req:[]};const a=tp[2]?ARCHS.find(x=>x[0]===tp[2]):null;
  return{tp,req:[...(KD_PARTS[type]||[]),...(a?a[7]:[])].filter(pt=>pt[2])}}
const tbPtOk=(pt,p)=>{try{return !!pt[1](p)}catch(e){return false}};
/* できれば守る条件を1つずつ確かめる。覚えられる技・特性・種族値で見る（育成の技に入っているかは「役わり（型から）」で別に出す） */
function tbStyleOk(k,ms){const n=ms.length,ph=ms.filter(prPhys).length;
  switch(k){case 'fast':return ms.some(m=>m.s[5]>=110||kdPrio(m));case 'mid':return ms.some(m=>m.s[5]>=100&&m.s[5]<=130);case 'heal':return ms.some(kdHeal);
    case 'clear':return ms.some(m=>kdK(m,LS_CLEAR));case 'immune':return ms.some(m=>monDef(m).some(z=>z.m===0));
    case 'resist':return Math.max(0,...T.map(t=>ms.some(m=>monDef(m).find(z=>z.t===t).m<=.5)?0:ms.filter(m=>monDef(m).find(z=>z.t===t).m>=2).length))<3;
    case 'balance':return Math.abs(ph*2-n)<=2;case 'phys':return ph*2>n;case 'spec':return (n-ph)*2>n}return false}
function tbPrefCheck(c,mem){c={...TB_CONDDEF,...c};const ms=mem.map(x=>byNo[x.no]),out=[];
  const P=tbParts(c.type);if(P.tp&&c.type!=='auto'){const miss=P.req.filter(pt=>!ms.some(m=>tbPtOk(pt,m)));out.push({k:'type',t:`構築のタイプ：${P.tp[1]}`,ok:!miss.length,miss:miss.map(pt=>pt[0])})}
  c.want.forEach(no=>out.push({k:'want',no,t:`できれば入れたいポケモン：${byNo[no].n}`,ok:mem.some(x=>tbFam(x.no)===tbFam(no))}));
  c.style.forEach(k=>out.push({k:'style',s:k,t:tbStyleN(k),ok:tbStyleOk(k,ms)}));
  return out}
/* 候補のポケモンが、まだ守れていない好みを満たすか（案Bで使う。1匹で決まるものだけ） */
function tbHelps(c,mem,no){const p=byNo[no],ms=mem.map(x=>byNo[x.no]),why=[];
  const P=tbParts(c.type);P.req.forEach(pt=>{if(!ms.some(m=>tbPtOk(pt,m))&&tbPtOk(pt,p))why.push(`構築のタイプの役わり「${pt[0]}」`)});
  c.style.forEach(k=>{if(['fast','mid','heal','clear','immune'].includes(k)&&!tbStyleOk(k,ms)&&tbStyleOk(k,[p]))why.push(tbStyleN(k))});
  return why}
function tbCond(el){
  const c=TB.cond={...TB_CONDDEF,...TB.cond},nmN=no=>esc(byNo[no].n);
  const megaOpt=[['auto','おまかせ（確認できたメガストーンだけ）'],['none','メガシンカなし'],...[TB.start,...c.must].filter(no=>Object.keys(MEGA).some(k=>MEGA[k][no])).map(no=>['must:'+no,`${byNo[no].n}をメガシンカさせる`])];
  const types=KD_TYPES.map(t=>[t[0],t[1]]);
  const tags=(arr,attr)=>arr.map(no=>`<span class="mvp-tag">${nmN(no)}<button class="tbd-x" data-${attr}="${no}" aria-label="${nmN(no)}を外す">×</button></span>`).join('');
  const W=tbCondWarn(c);
  el.innerHTML=`${tbDblNote()}<div class="tbd-cond">
    <div class="sec"><h2>必ず守る条件</h2></div>
    <div class="tbd-cr"><b>入れたいポケモン</b><div class="tbd-cl"><span class="mvp-tag">${nmN(TB.start)}（最初の1匹）</span>${tags(c.must,'tbmust-rm')}${c.must.length<2?'<button class="btn btn-s" id="tb-must">追加</button>':''}</div></div>
    <div class="tbd-cr"><b>入れたくないポケモン</b><div class="tbd-cl">${tags(c.ng,'tbng-rm')||'<small>なし</small>'}${c.ng.length<10?'<button class="btn btn-s" id="tb-ng">追加</button>':''}</div></div>
    <div class="tbd-cr"><b>メガシンカ</b><select id="tb-mega">${megaOpt.map(([k,t])=>`<option value="${k}"${c.mega===k?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="sec"><h2>できれば守る条件</h2></div>
    <div class="tbd-cr"><b>構築のタイプ</b><select id="tb-type">${types.map(([k,t])=>`<option value="${k}"${c.type===k?' selected':''}>${esc(t)}</option>`).join('')}</select></div>
    <div class="tbd-cr"><b>できれば入れたいポケモン</b><div class="tbd-cl">${tags(c.want,'tbwant-rm')||'<small>なし</small>'}${c.want.length<3?'<button class="btn btn-s" id="tb-want">追加</button>':''}</div></div>
    <div class="tbd-cr"><b>役わり・戦い方</b><div class="tbd-cl tbd-sty">${TB_STYLE.map(([k,t])=>`<button class="pill" data-tbsty="${k}" aria-pressed="${c.style.includes(k)}">${esc(t)}</button>`).join('')}</div></div>
    <p class="note">「必ず守る条件」は外しません。守れないときは理由を出して止めます。「できれば守る条件」は必ずではありません。守れたか・守れなかった理由を、案ごとに書きます。</p>
    ${W.length?`<div class="mvp-warn">${W.map(esc).join('<br>')}</div>`:''}
    <div class="btns" style="padding:0 16px"><button class="btn btn-p" id="tb-run">この条件で2つの案を作る</button></div>
    <div id="tb-prop">${TB_PROP&&TB_PROP.sig===tbCondSig()?tbPropHTML(TB_PROP):''}</div></div>`;
  const re=()=>{TB_PROP=null;TB.propSig=null;tbSave();tbDraw()};
  const add=(id,key,max)=>{const b=document.getElementById(id);if(b)b.onclick=async()=>{const no=await pickMon(0);if(!no)return;const v=tbBase(no);if(c[key].includes(v)||c[key].length>=max)return;if(key==='must'&&v===TB.start)return;c[key].push(v);re()}};
  add('tb-must','must',2);add('tb-ng','ng',10);add('tb-want','want',3);
  el.querySelectorAll('[data-tbmust-rm]').forEach(b=>b.onclick=()=>{c.must=c.must.filter(n=>n!==+b.dataset.tbmustRm);if(c.mega==='must:'+b.dataset.tbmustRm)c.mega='auto';re()});
  el.querySelectorAll('[data-tbng-rm]').forEach(b=>b.onclick=()=>{c.ng=c.ng.filter(n=>n!==+b.dataset.tbngRm);re()});
  el.querySelectorAll('[data-tbwant-rm]').forEach(b=>b.onclick=()=>{c.want=c.want.filter(n=>n!==+b.dataset.tbwantRm);re()});
  el.querySelectorAll('[data-tbsty]').forEach(b=>b.onclick=()=>{const k=b.dataset.tbsty;
    if(c.style.includes(k))c.style=c.style.filter(x=>x!==k);else{c.style=[...c.style.filter(x=>!KD_EXCL.some(([p,q])=>(p===k&&q===x)||(q===k&&p===x))),k]}re()});
  document.getElementById('tb-mega').onchange=e=>{c.mega=e.target.value;re()};
  document.getElementById('tb-type').onchange=e=>{c.type=e.target.value;re()};
  const box=document.getElementById('tb-prop');
  document.getElementById('tb-run').onclick=()=>tbPropRun(box);
  /* 同じ条件なら同じ案になる（乱数を使わない）ので、作ったことのある条件なら開き直したときに作り直す（B8） */
  if(!TB_PROP&&TB.propSig===tbCondSig())tbPropRun(box);else tbPropBind(box);
}
const tbCondSig=()=>JSON.stringify([FMT,TB.start,{...TB_CONDDEF,...TB.cond}]);
function tbPropRun(box){
  const err=tbCondCheck(TB.cond);
  if(err.length){box.innerHTML=`<div class="mvp-warn" role="alert"><b>この条件では組めません</b><ul>${err.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`;return}
  const tok=++TB_TOK;box.innerHTML='<p class="empty">案を作っています…（2つの考え方で、6匹を組んで計算し直しています）</p>';
  setTimeout(()=>{if(tok!==TB_TOK||!box.isConnected)return;
    let P;try{P=tbProps()}catch(e){P={sig:tbCondSig(),err:String(e&&e.message||e)}}
    if(tok!==TB_TOK||!box.isConnected)return;TB_PROP=P;if(!P.err){TB.propSig=P.sig;tbSave()}box.innerHTML=tbPropHTML(P);tbPropBind(box)},30);
}
/* 2つの案を作って比べる */
function tbProps(){const sig=tbCondSig(),A=tbPropPref(),B=tbPropComp();
  const cr=X=>{const s=X.E.st==='ok'&&X.E.scen.find(z=>z.key==='none');return s?s.weak.filter(w=>w.crit).length:null};
  A.critN=cr(A);B.critN=cr(B);return{sig,A,B}}
/* 案A こだわり優先：既存の「こだわり条件で組む」（kdBuild）を、入れたいポケモン＋できれば入れたいポケモンで呼ぶ。
   KD（#/pair で保存した条件）は使わず、この画面の条件だけを入れる（B1）。team・KD・PR_OUT は必ず戻す。型は当サイトが組んだ理論上のもの */
function tbPropPref(){
  const c={...TB_CONDDEF,...TB.cond};
  const want=c.want.filter(no=>mvpLegal(no).st==='ok'),ent=[TB.start,...c.must,...want].map(no=>({no,sel:false}));
  const keep={type:KD.type,big:KD.big,ng:KD.ng,mega:KD.mega,seed:KD.seed,res:KD.res,opt:KD.opt},keepOut=new Set(PR_OUT);
  let r;
  try{KD.type=c.type;KD.big=Object.keys(KD_SUB).find(k=>KD_SUB[k].some(s=>s[0]===c.type))||'auto';KD.ng=c.ng.slice();KD.mega=c.mega==='none'?0:c.mega==='auto'?2:1;KD.seed=0;
    KD.opt={...Object.fromEntries(c.style.map(k=>[k,true])),resist:c.style.includes('resist')};PR_OUT.clear();
    r=impWith(ent,()=>kdBuild())}
  finally{Object.assign(KD,keep);PR_OUT.clear();keepOut.forEach(x=>PR_OUT.add(x))}
  const lab=no=>no===TB.start?['最初の1匹（必ず守る条件）']:c.must.includes(no)?['入れたいポケモン（必ず守る条件）']:want.includes(no)?['できれば入れたいポケモン（案Aは好みを優先して入れる）']:null;
  let mem=r.mons.map((p,i)=>({no:p.no,set:toSaved(r.ss[i])||null,src:r.ss[i]&&r.ss[i].src==='data'?'pokekit':r.ss[i]&&r.ss[i].src==='top'?'team':'theory',spReal:!!(r.ss[i]&&r.ss[i].src==='data'&&r.ss[i].row&&r.ss[i].row.sp&&r.ss[i].row.sp.length),srcTxt:r.ss[i]&&r.ss[i].srcTxt||'当サイトが組んだ理論上の型（実際に使われた型ではありません）',why:lab(p.no)||(r.why[p.no]||[]).slice(0,3).map(w=>w==='最初に決めたポケモン'?'入れたいポケモン':w)}));
  mem=tbMegaFix(mem);const V2=tbValidate(mem);
  /* 2026/11/15：どの土台（上位パーティ／実際に一緒に使われる仲間／理論の補完）で組んだかを書く */
  return tbPropEval('pref',V2.mem,[...(r.basis?[r.basis.txt+(r.basis.note?'（'+r.basis.note+'）':'')]:[]),...V2.notes],null);
}
/* メガシンカの条件をそろえる：なし→メガストーンを外す／このポケモン→そのポケモンだけ（確認できたメガストーン） */
function tbMegaFix(mem){const c=TB.cond;
  if(c.mega==='none')return mem.map(x=>x.set&&x.set.it&&isStone(x.set.it.k)?{...x,set:{...x.set,it:null}}:x);
  if(c.mega.startsWith('must:')){const no=+c.mega.slice(5),k=Object.keys(MEGA).find(k=>MEGA[k][no]&&mvpStoneSt(k,no)==='ok');
    return mem.map(x=>{if(x.no===no&&k)return{...x,set:{...(x.set||{mv:[],sp:null,up:-1,dn:-1,ab:null}),it:{k,n:ITEMN[k]||k}}};return x.set&&x.set.it&&isStone(x.set.it.k)?{...x,set:{...x.set,it:null}}:x})}
  return mem}
/* 案B 勝ちやすさ寄り：入れたいポケモンから始め、入れかえ案と同じ計算で、大きな弱点がいちばん少なくなるポケモンを1匹ずつ足す（型は PokéKit の集計）。
   できれば守る条件は「いちばん良い候補より悪くならない（新しい大きな弱点を作らず、残る大きな弱点が多くならない）」ときだけ守る（B3）。
   守れなかったものは理由を残す */
function tbPropComp(){
  const c={...TB_CONDDEF,...TB.cond},fmt=FMT,used=new Set(),skip={};
  let mem=[TB.start,...c.must].map(no=>{const ms=c.mega==='must:'+no?Object.keys(MEGA).find(k=>MEGA[k][no]&&mvpStoneSt(k,no)==='ok'):null;
    let S=mvpSet(fmt,no,{stone:ms,used});if(S.st!=='ok'&&ms)S=mvpSet(fmt,no,{used});
    if(S.st==='ok'&&S.sv.it)used.add(S.sv.it.k);
    return{no,set:S.st==='ok'?S.sv:null,src:S.st==='ok'?'pokekit':'none',srcTxt:S.st==='ok'?`${mvpSrcTxt(fmt)}（能力ポイントは仮定）`:'',why:[no===TB.start?'最初の1匹（必ず守る条件）':'入れたいポケモン（必ず守る条件）']}});
  mem=tbMegaFix(mem);
  const noMega=c.mega==='none'||c.mega.startsWith('must:');
  const fx=b=>b.C.pairs.flatMap(z=>z.fixed.filter(w=>w.crit));
  const notWorse=(x,b)=>x.C.cm<=b.C.cm&&x.C.worstC1<=b.C.worstC1;
  const whyNot=(x,b)=>x.C.cm>b.C.cm?`入れると新しい大きな弱点が${x.C.cm}件できる（いちばん良い候補は${b.C.cm}件）`:`入れると大きな弱点が${x.C.worstC1}件残る（いちばん良い候補なら${b.C.worstC1}件）`;
  const addWhy=(b,extra)=>[...extra,fx(b).length?`入れると大きな弱点が${b.C.cf}件減る（${fx(b).slice(0,2).map(w=>w.op.n).join('・')}など）`:'大きな弱点は減らないが、候補の中で悪くならない',...(b.co?[`一緒に使われる割合 ${b.co.pc}%（Showdown。強さの証拠ではない）`]:[])];
  const wantLeft=c.want.filter(no=>mvpLegal(no).st==='ok');
  while(mem.length<6){
    const E0=tbEval(mem);if(E0.st!=='ok')break;
    const R=tbCands(mem,{ng:c.ng,noMega,n:8,E0});
    if(R.st!=='ok'||!R.res.length)break;
    const best=R.res[0];let pick=null,extra=[];
    /* できれば入れたいポケモン（順に）：集計の型で計算し、いちばん良い候補より悪くならなければ入れる */
    for(const no of wantLeft.slice()){if(mem.some(x=>tbFam(x.no)===tbFam(no))){wantLeft.splice(wantLeft.indexOf(no),1);continue}
      const r=tbRowOf(fmt,no);const S=r?mvpSet(fmt,no,{stone:noMega?null:(r.stone||null),used:new Set(mvpTeamSets(tbEntries(mem),fmt).map(t=>t.item).filter(Boolean))}):null;
      wantLeft.splice(wantLeft.indexOf(no),1);
      if(!r||!S||S.st!=='ok'){skip['want:'+no]=r?`集計の型が組めない（${S&&S.why||''}）ので、勝ちやすさを比べられない`:`${tbFmtN(fmt)}の集計（上位150匹）に無いので、勝ちやすさを比べられない`;continue}
      const x=R.res.find(z=>z.r.no===no)||tbCandEval(mem,E0,{r,S,co:tbCo(fmt,mem,r)});
      if(!x){skip['want:'+no]='計算できなかった';continue}
      if(notWorse(x,best)){pick=x;extra=['できれば入れたいポケモン（勝ちやすさを下げないので入れた）'];break}
      skip['want:'+no]=whyNot(x,best)}
    /* まだ守れていない役わり・戦い方を満たす候補（勝ちやすさの順に見て、いちばん良い候補より悪くならないもの） */
    if(!pick)for(const x of R.res){const h=tbHelps(c,mem,x.r.no);if(h.length&&notWorse(x,best)){if(x!==best){pick=x;extra=[`できれば守る条件（${h.join('・')}）を満たす。いちばん良い候補と比べて悪くならない`]}break}}
    const b=pick||best;if(!pick){const h=tbHelps(c,mem,b.r.no);if(h.length)extra=[`できれば守る条件（${h.join('・')}）も満たす`]}
    mem.push({no:b.r.no,set:b.S.sv,src:'pokekit',srcTxt:`${mvpSrcTxt(fmt)}（能力ポイントは仮定）`,why:addWhy(b,extra)});
  }
  const V2=tbValidate(mem);
  return tbPropEval('comp',V2.mem,V2.notes,skip);
}
/* 案の評価と、条件を守れたか。できれば守る条件は案ごとに理由つき */
// Require comparable evidence in every Mega/no-Mega scenario; never accept
// the permissive "not evaluated" path of the ordinary replacement gate.
function tbJointGate(E0,E1,no,i){
  if(E0?.st!=='ok'||E1?.st!=='ok'||!E0.scen?.length||E0.scen.length!==E1.scen?.length||E1.dup?.length)return false;
  const keys=rows=>{
    if(!Array.isArray(rows)||!rows.length||rows.some(r=>typeof r.op?.key!=='string'||!r.op.key||!Array.isArray(r.z)||r.z.length!==E0.mem.length||r.z.some(v=>!v)))return null;
    const k=new Set(rows.map(r=>r.op.key));return k.size===rows.length?k:null;
  };
  if(E0.fmt!==E1.fmt||E0.ver!==E1.ver||!Array.isArray(E0.mem)||!Array.isArray(E1.mem)||E0.mem.length!==E1.mem.length||E0.mem.some((v,j)=>v.no!==E1.mem[j].no))return false;
  if(new Set(E0.scen.map(v=>v.key)).size!==E0.scen.length||new Set(E1.scen.map(v=>v.key)).size!==E1.scen.length)return false;
  if(!E0.scen.every(a=>{const b=E1.scen.find(z=>z.key===a.key);if(!b)return false;const x=keys(a.rows),y=keys(b.rows);return x&&y&&x.size===y.size&&[...x].every(k=>y.has(k));}))return false;
  const C=mvpCompare(E0,E1,no,no,i);
  return C.pairs.length===E0.scen.length&&!C.lost.length&&!C.added.length&&!C.roleLoss&&C.cm===0&&C.pairs.every(p=>p.n1<=p.n0)&&C.net>0;
}
function tbJointOptimize(mem,fmt,evalTeam=tbEval){
  const result={mem,changed:[],attempts:0};
  if(fmt!=='double'||mem.length!==6||mem.some(x=>!x.set))return result;
  let current=mem.slice(),E0=evalTeam(current);
  if(E0?.st!=='ok')return result;
  for(let i=0;i<current.length;i++){
    const x=current[i],base=x.set,p=byNo[x.no];
    // Preserve user and real recorded sets. Only optimize generated or inferred builds.
    if(!p||!['theory','pokekit'].includes(x.src)||x.spReal||!base.ab?.k||!base.it?.k||!Array.isArray(base.sp)||base.mv?.length!==4||isStone(base.it.k))continue;
    if(mvpLegal(x.no).st!=='ok')continue;
    try{
      const original={fmt:'double',ab:base.ab.k,item:base.it.k,moves:base.mv.map(m=>m.id),sp:base.sp.slice(),up:base.up,dn:base.dn};
      const R=monGuide(p,{jointOnly:original,noAxis:true,jointLimit:12});
      if(!R)continue;
      const used=new Set(current.filter((_,j)=>j!==i).map(v=>v.set?.it?.k).filter(Boolean));
      for(const v of R.best||[]){
        const sv=impJointSaved(x.no,base,v.x,used);if(!sv)continue;
        // Retain all original utility moves and widely used attacks.
        const pct=impUsePct(x.no,null);
        if(base.mv.some(m=>!sv.mv.some(n=>n.id===m.id)&&((pct[m.id]||0)>=IMP_USED||IMP_KEEP.has(MD[m.id]?.[3])||!MV[m.id])))continue;
        if(sv.mv.some(m=>IMP_NOMV.has(MD[m.id]?.[3])))continue;
        const next=current.map((y,j)=>j===i?{...y,set:sv,src:'theory',spReal:false,srcTxt:'当サイトの統合比較による理論上の育成案（実戦での使用実績ではありません）'}:y);
        result.attempts++;
        const E1=evalTeam(next);if(!tbJointGate(E0,E1,x.no,i))continue;
        current=next;E0=E1;result.changed.push(x.no);break;
      }
    }catch(e){/* unsupported candidate: preserve the original build */}
  }
  result.mem=current;return result;
}
function tbPropEval(kind,mem,notes,skip){
  const c={...TB_CONDDEF,...TB.cond};
  if(FMT==='double'){const R=tbJointOptimize(mem,FMT);mem=R.mem;if(R.changed.length)notes=[...notes,'統合育成比較：'+R.changed.map(no=>byNo[no].n).join('・')+'（固定条件の個体比較と既存の全体対面評価を通過した理論案）'];}
  const E=tbEval(mem);
  const req=[{t:`入れたいポケモン（${[TB.start,...c.must].map(n=>byNo[n].n).join('・')}）`,ok:[TB.start,...c.must].every(n=>mem.some(x=>tbFam(x.no)===tbFam(n)))},
    {t:'入れたくないポケモンを入れない',ok:!mem.some(x=>c.ng.some(n=>tbFam(n)===tbFam(x.no)))},
    {t:`メガシンカ：${c.mega==='none'?'なし':c.mega==='auto'?'おまかせ':byNo[+c.mega.slice(5)].n+'をメガシンカ'}`,ok:c.mega==='none'?!mem.some(x=>x.set&&x.set.it&&isStone(x.set.it.k)):c.mega.startsWith('must:')?mem.some(x=>x.no===+c.mega.slice(5)&&x.set&&x.set.it&&isStone(x.set.it.k)):true},
    {t:'6匹そろう',ok:mem.length===6},
    {t:'同じ持ち物を2匹に持たせない',ok:(its=>new Set(its).size===its.length)(mem.map(x=>x.set&&x.set.it&&x.set.it.k).filter(Boolean))}];
  const pref=tbPrefCheck(c,mem).map(q=>{if(q.ok)return q;
    const why=q.k==='want'?(mvpLegal(q.no).st!=='ok'?'M-D で使えると確認できない':kind==='comp'?(skip&&skip['want:'+q.no])||'候補の計算に入らなかった':'入れられなかった')
      :q.k==='type'?`足りない役わり：${q.miss.join('・')}${kind==='comp'?'（勝ちやすさを下げずに満たせる候補が、上位の候補に無かった）':''}`
      :kind==='comp'?'勝ちやすさを下げずに満たせる候補が、上位の候補に無かった':'組み合わせの都合で満たせなかった';
    return{...q,why}});
  return{kind,mem,notes,E,req,pref,info:tbMemInfo(E,mem),roles:E.st==='ok'?E.roles:null};
}
/* 2つの案（2026/11/14 依頼主「UI/UX Overhaul」）：条件は上で1回だけ（案ごとの ✓／△）→ 比べる数 → 同じ形の2枚（6匹の絵・名前・タイプ）→ くわしくは開いたときだけ。
   数・判定は tbProps の結果のまま */
const TB_PLAN={pref:['A','案A こだわり優先','あなたの条件を優先'],comp:['B','案B 勝ちやすさ寄り','弱点の少なさを優先（必ず守る条件は守る）']};
function tbPropHTML(P){
  if(P.err)return `<p class="note"><b>案を作れませんでした</b>：${esc(P.err)}</p>`;
  const A=P.A,B=P.B,mk=v=>v===true?'<span class="tbd-y">✓</span>':v===false?'<span class="tbd-n">△</span>':'<span class="tbd-z">―</span>';
  const reqRows=A.req.map((r,i)=>`<tr><th>${esc(r.t)}</th><td>${r.ok?'<span class="tbd-y">✓</span>':'<span class="tbd-no">×</span>'}</td><td>${B.req[i]&&B.req[i].ok?'<span class="tbd-y">✓</span>':'<span class="tbd-no">×</span>'}</td></tr>`).join('');
  const prefRows=A.pref.map((r,i)=>`<tr><th>${esc(r.t)}</th><td>${mk(r.ok)}</td><td>${mk(B.pref[i]&&B.pref[i].ok)}</td></tr>`).join('');
  const pc=X=>X.pref.length?`${X.pref.filter(q=>q.ok).length}/${X.pref.length}`:'―';
  const d=A.critN!=null&&B.critN!=null?A.critN-B.critN:null;
  const verdict=d==null?'':d>0?`案Bの方が ${d}件少ない`:d<0?`案Aの方が ${-d}件少ない`:'同じ';
  const one=X=>{const [k,title,sub]=TB_PLAN[X.kind],E=X.E,f=X.info||[];
    const scen=E.st==='ok'?E.scen.map(s=>`${esc(s.label)}：${s.weak.filter(w=>w.crit).length}件`).join('・'):'計算できませんでした';
    return `<div class="tbd-plan" data-plan="${k}"><div class="tbd-ph"><span class="tbd-pk">${k}</span><div><b>${title}</b><small>${sub}</small></div></div>
      <div class="tbd-six">${X.mem.map(x=>tbSixOne(x.no,x.set)).join('')}</div>
      <dl class="tbd-pm"><div><dt>大きな弱点</dt><dd><b>${X.critN==null?'―':X.critN}</b>件</dd></div><div><dt>できれば守る条件</dt><dd><b>${pc(X)}</b></dd></div><div><dt>型</dt><dd>${X.kind==='pref'?'理論上の型':'集計の型'}</dd></div></dl>
      ${X.notes.length?`<p class="tbd-fix">直したところ ${X.notes.length}件<small>${X.notes.map(esc).join('。')}</small></p>`:''}
      <div class="tbd-acts"><button class="tbd-lk" data-tbpo="${k}">編集する${SVG(I.chev,14)}</button><button class="tbd-pb" data-tbpu="${k}">パーティに入れる</button></div>
      <details class="tbd-set tbd-dt"><summary>1匹ずつの理由・働き・育成</summary><ul class="tbd-mem">${X.mem.map((x,i)=>{const z=f[i];return `<li><b>${esc(byNo[x.no].n)}</b>：${(x.why||[]).map(esc).join('／')||'―'}
        ${z?`<br><small>役わり（型から）：${z.roles.map(esc).join('・')||'特になし'}</small><br><small>1対1で有利 ${z.adv.length}・安全に受けられる ${z.recv.length}・後出しして勝てる ${z.sw.length}（相手${z.n}匹・${esc(z.sc)}）</small>${z.only.length?`<br><small>このポケモンだけが答えられる相手：${tbList(z.only)}</small>`:''}${z.threat.length||z.wt.length?`<br><small class="tbd-bad">持ちこむ弱み：${[z.threat.length?`上位の${tbList(z.threat,3)}から一撃`:'',z.wt.length?`${z.wt.join('・')}の弱点がほかのポケモンと重なる`:''].filter(Boolean).map(esc).join('。')}</small>`:''}`:''}
        <br><small>${tbSetTxt(x.set)}（${esc(TB_SRC[x.src]||'')}）</small></li>`}).join('')}</ul></details>
      <details class="tbd-set tbd-dt"><summary>計算のくわしい結果</summary><p class="note">${scen}</p>
        ${X.pref.some(q=>!q.ok)?`<p class="note"><b>守れなかった条件</b>：${X.pref.filter(q=>!q.ok).map(q=>`${esc(q.t)}（${esc(q.why)}）`).join('。')}</p>`:''}
        ${E.st==='ok'?mvpWeakHTML(E):''}</details></div>`};
  return `<div class="tbd-blk"><h3>2つの案</h3>
    <div class="tbd-cmpbox"><div class="tbd-cmph">大きな弱点<small>メガシンカなしの場合・上位20匹の相手</small></div>
      <div class="tbd-cmpn"><span><i>A</i><b>${A.critN==null?'―':A.critN}</b>件</span><span class="tbd-vs">vs</span><span><i>B</i><b>${B.critN==null?'―':B.critN}</b>件</span>${verdict?`<em>${verdict}</em>`:''}</div>
      <p class="tbd-fine">大きな弱点＝上位の相手1匹ごとに「有利に戦えるポケモンがいない」などの困りごとを数えた数。少ないほど勝ちやすいとは限らず、勝率が高いという意味ではありません。どちらの案も理論上の計算です。</p></div>
    <table class="tbd-ct"><thead><tr><th>条件</th><th>A</th><th>B</th></tr></thead>
      <tbody><tr class="tbd-ctg"><th colspan="3">必ず守る条件</th></tr>${reqRows}${prefRows?`<tr class="tbd-ctg"><th colspan="3">できれば守る条件</th></tr>${prefRows}`:''}</tbody></table>
    <div class="tbd-plans">${one(A)}${one(B)}</div>
    <p class="tbd-fine">どちらも同じ条件なら同じ案になります（乱数を使っていません）。△の理由は各案の「計算のくわしい結果」に。</p></div>`;
}
function tbPropBind(box){if(!box)return;
  box.querySelectorAll('[data-tbpo]').forEach(b=>b.onclick=()=>{const X=TB_PROP[b.dataset.tbpo];tbLoadTeam(X.mem.map(x=>({no:x.no,set:x.set,src:x.src,srcTxt:x.srcTxt})),X.kind==='pref'?'案A こだわり優先':'案B 勝ちやすさ寄り')});
  box.querySelectorAll('[data-tbpu]').forEach(b=>b.onclick=()=>{const X=TB_PROP[b.dataset.tbpu];tbTransfer(X.mem,`${formInfo(byNo[TB.start]).base}・${X.kind==='pref'?'案A':'案B'}`)})}
