/* ===================== メッセージ（1対1・グループ）と非公開アカウント（2026/11/11 依頼主の要望） =====================
   下のメニューの5つ目＝「メッセージ」（#/messages）。前の「コミュニティ」は左のメニューから開く。
   ・#/messages：個人／グループの切りかえ（sessionStorage pcdmk）と「新しいメッセージ」
   ・#/messages/ID：1対1の会話（プロフィールの ✉ から）／#/messages/g/番号：グループ／#/messages/new：相手を選ぶ
   ・相手が非公開アカウント（鍵垢）で、許可されたフォロワーでも相手からフォローされてもいないときは、
     入力欄を止めて DM_LOCKED_T を出す（サーバー worker/src/dm.js も同じ条件で断る）
   ・外部のSNS・連絡先（URL・ID・メール・電話番号）は送れない。打っている間にも dmOutsideC で知らせる（サーバーの dmOutside と同じ決まり） */
const DM_LOCKED_T='このユーザーは非公開アカウントのためメッセージを送信できません';
const DM={timer:0,last:0,key:'',dmN:0};
const DM_SNS_C=['discord','ディスコ','でぃすこ','twitter','ツイッター','ついったー','instagram','インスタ','いんすた','tiktok','ティックトック','てぃっくとっく',
  'facebook','フェイスブック','kakao','カカオ','telegram','テレグラム','wechat','skype','スカイプ','snapchat','bluesky','threads.net','ラインid','ラインやって','ライン交換','らいん','lineid','x.com','gmail','icloud','yahoo','メアド','メールアドレス','電話番号','でんわばんごう'];
function dmOutsideC(text){
  const s=String(text).normalize('NFKC').toLowerCase();
  const z=s.replace(/[\s​-‍⁠﻿・･\-‐_*'"`|\/\\()（）「」【】]+/g,'');
  if(/https?:|www\.|:\/\/|[a-z0-9-]+\.(com|net|org|jp|gg|me|io|app|co|ly|tv|xyz|link|cc|be|info|biz|to|dev|page|site)\b/.test(s))return '外部のURL（リンク）は送れません。';
  if(/[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z.]{2,}/.test(s))return 'メールアドレスは送れません。';
  if(DM_SNS_C.some(w=>z.includes(w))||/(^|[^a-z])line([^a-z]|$)/.test(s)||/(^|[^a-z])(dc|ig|insta|tw)\s*[:：]/.test(s))return '外部のSNS・連絡先の名前やIDは送れません。';
  if(/@[a-z0-9_.]{2,}/.test(s)||/(^|[^a-z])id\s*[:：は=]/.test(s))return 'IDは送れません。';
  if(/0\d{9,10}/.test(s.replace(/[\s\-‐ー()（）]/g,'')))return '電話番号は送れません。';
  return null;
}
/* ---- 非公開アカウント（鍵垢）の切りかえ：アカウントの画面と、左のメニューの「設定とプライバシー」 ---- */
function privRowHTML(p,compact){
  const on=!!(p&&p.private);
  return `<label class="pv-row${compact?' pv-row--c':''}">${SVG(I.lock,18)}<span class="pv-t"><b>アカウントを非公開にする（鍵垢）</b>
    <small>${on?'オン：投稿を見られるのは許可したフォロワーだけ。メッセージも、許可したフォロワーか自分がフォローしている人からしか届きません。':'オフ：だれでも投稿を見られ、メッセージを送れます。'}</small></span>
    <input type="checkbox" class="pv-sw" data-priv${on?' checked':''} role="switch" aria-checked="${on}"></label>`;
}
/* 設定の画面（65-settings.js）の「アカウント＆セキュリティ」の1行 */
const privSetRowHTML=p=>`<label class="dr-row pv-dr">${drRowIn(I.lock,'アカウントを非公開にする（鍵垢）','',`<input type="checkbox" class="pv-sw" data-priv${p&&p.private?' checked':''} role="switch" aria-checked="${!!(p&&p.private)}" aria-label="アカウントを非公開にする（鍵垢）">`)}</label>`;
function privRowBind(root){
  root.querySelectorAll('[data-priv]').forEach(cb=>cb.onchange=async()=>{
    const on=cb.checked;
    if(!on&&!await askConfirm({title:'アカウントを公開しますか？',text:'だれでも投稿を見られるようになり、待っているフォローのリクエストはすべて許可されます。',ok:'公開する',danger:false})){cb.checked=true;return}
    cb.disabled=true;
    try{await authFetch('/api/me/private',{on});if(AUTH.profile)AUTH.profile.private=on;haptic();
      toast(on?'アカウントを非公開にしました':'アカウントを公開しました');
      const row=cb.closest('.pv-row,.pv-dr');if(row)row.outerHTML=row.classList.contains('pv-dr')?privSetRowHTML(AUTH.profile):privRowHTML(AUTH.profile,row.classList.contains('pv-row--c'));privRowBind(root)}
    catch(e){cb.checked=!on;toast(e.message)}finally{cb.disabled=false}});
}
/* ---- 下のメニューの印（読んでいないメッセージの数） ---- */
function dmBadge(n){
  DM.dmN=n;
  document.querySelectorAll('.tb[data-k="messages"]').forEach(t=>{let b=t.querySelector('.tb-badge');
    if(!n){b&&b.remove();return}if(!b){b=document.createElement('i');b.className='tb-badge';t.appendChild(b)}b.textContent=n>9?'9+':n});
}
const dmAgo=t=>{const d=new Date(t),n=new Date();return d.toDateString()===n.toDateString()?`${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`:ago(t)};
const dmTime=t=>{const d=new Date(t);return `${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
const dmDay=t=>{const d=new Date(t),n=new Date();if(d.toDateString()===n.toDateString())return '今日';const y=new Date(n-864e5);if(d.toDateString()===y.toDateString())return '昨日';
  return `${d.getFullYear()!==n.getFullYear()?d.getFullYear()+'年':''}${d.getMonth()+1}月${d.getDate()}日`};
const dmAv=(u,sz)=>`<span class="tw-av dm-av" style="background:${avCol(u.handle||'')}${sz?`;width:${sz}px;height:${sz}px`:''}" data-notr>${avIn(u)}</span>`;
const dmGroupAv=c=>`<span class="dm-gav">${(c.members||[]).slice(0,2).map(u=>dmAv(u)).join('')||`<span class="tw-av dm-av">${SVG(I.user,18)}</span>`}</span>`;
function dmStop(){clearInterval(DM.timer);DM.timer=0;if(DM.vis){document.removeEventListener('visibilitychange',DM.vis);DM.vis=null}document.body.classList.remove('dm-talk')}
async function messagesView(){
  dmStop();
  const seg=cur.replace(/^#\/?/,'').split('/').slice(1);
  if(seg[0]==='new')return dmNewView();
  if(seg[0]==='g'&&/^\d+$/.test(seg[1]||''))return dmTalkView({conv:+seg[1]});
  if(seg[0]&&/^[A-Za-z0-9_]{3,15}$/.test(seg[0]))return dmTalkView({handle:seg[0]});
  return dmListView();
}
const dmKind=()=>{try{const k=sessionStorage.getItem('pcdmk');return k==='group'||k==='req'?k:'dm'}catch(e){return 'dm'}};
function dmNeedLogin(prof){
  if(prof)return false;
  V.innerHTML=`<div class="dm-empty">${SVG(I.mail,40)}<b>メッセージ</b><span>ログインしてプロフィールを作ると、ほかのトレーナーと1対1やグループでメッセージをやりとりできます。</span>
    <a class="btn btn-p" href="#/account">${typeof AUTH!=='undefined'&&AUTH.user?'プロフィールを作る':'ログインする'}</a></div>`;
  return true;
}
/* メッセージの検索（2026/12/01）：言葉・送った人・日付。自分が入っている会話だけ（サーバーで確かめる）。押すとその会話のそのメッセージへ */
function dmSearchBind(){
  const q=document.getElementById('dm-q'),f=document.getElementById('dm-qf'),ds=document.getElementById('dm-qs'),du=document.getElementById('dm-qu'),res=document.getElementById('dm-res'),list=document.getElementById('dm-list');
  if(!q)return;let t=null,seq=0;
  const day=(v,end)=>{if(!v)return '';const d=new Date(v+'T00:00:00');if(isNaN(d))return '';return String(d.getTime()+(end?864e5:0))};
  const run=async()=>{const k=q.value.trim(),fh=f.value.trim().replace(/^@/,'');
    if(!k&&!fh){res.hidden=true;res.innerHTML='';list.hidden=false;return}
    const my=++seq;res.hidden=false;list.hidden=true;res.innerHTML='<p class="empty">検索中…</p>';
    const p=new URLSearchParams({q:k,from:fh});if(day(ds.value))p.set('since',day(ds.value));if(day(du.value,1))p.set('until',day(du.value,1));
    try{const j=await authFetch('/api/dm/search?'+p);if(my!==seq)return;
      res.innerHTML=j.results.length?`<p class="note" style="padding:8px 16px 0">${j.results.length}${j.next?'件以上':'件'}見つかりました</p>`+j.results.map(x=>{
        const where=x.kind==='group'?esc(x.title):'@'+esc(x.with||'');
        const href=x.kind==='group'?'#/messages/g/'+x.conv:'#/messages/'+esc(x.with||'');
        return `<a class="row dm-row" href="${href}" data-jump="${x.id}" data-jk="${x.kind==='group'?'g'+x.conv:esc((x.with||'').toLowerCase())}"><div class="row-m"><div class="dm-l1"><b data-notr>${x.mine?'あなた':esc(x.user?x.user.name:'')}</b><span class="tw-t" data-notr>${where}</span><span class="dm-at">${dmAgo(x.created_at)}</span></div>
          <div class="dm-l2" data-notr>${dmHl(x.body,k)}</div></div></a>`}).join('')
        :'<div class="dm-empty"><b>見つかりませんでした</b><span>言葉を変えるか、しぼりこみを外してください。</span></div>'}
    catch(e){if(my===seq)res.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}</div>`}};
  const soon=()=>{clearTimeout(t);t=setTimeout(run,300)};
  [q,f].forEach(x=>x.oninput=soon);[ds,du].forEach(x=>x.onchange=run);
  res.onclick=e=>{const a=e.target.closest('[data-jump]');if(!a)return;try{sessionStorage.setItem('pcdmjump',JSON.stringify({k:a.dataset.jk,id:+a.dataset.jump}))}catch(err){}};
}
/* 見つけた言葉に印（本文は esc してから） */
function dmHl(body,k){const t=esc(body);if(!k)return t;const e=esc(k);const i=t.toLowerCase().indexOf(e.toLowerCase());return i<0?t:t.slice(0,i)+'<mark>'+t.slice(i,i+e.length)+'</mark>'+t.slice(i+e.length)}
/* 書きかけのメッセージ（2026/12/01）：会話ごとに端末に残す（localStorage pcdmdraft、ログインしている人ごと・30日）。送れたら消す。アカウントを変えると消す */
const DMD_KEY='pcdmdraft';
function dmDraftAll(){try{return JSON.parse(localStorage.getItem(DMD_KEY)||'{}')||{}}catch(e){return {}}}
function dmDraftRaw(k){const me=typeof AUTH!=='undefined'&&AUTH.user?AUTH.user.uid:'';const a=dmDraftAll()[me];const d=a&&a[k];return d&&Date.now()-d.at<30*864e5?d:null}
function dmDraftGet(k){const d=dmDraftRaw(k);return d?d.t:''}
/* cid＝その文を送ろうとしたときの番号。返事が届かないまま読み直しても、同じ文なら同じ番号で送り直す（届いていれば二重にならない） */
function dmDraftSet(k,t,cid){const me=typeof AUTH!=='undefined'&&AUTH.user?AUTH.user.uid:'';if(!me)return;const all=dmDraftAll();const a=all[me]=all[me]||{};
  if(t){const old=a[k];a[k]={t:String(t).slice(0,600),at:Date.now(),...(cid?{cid}:old&&old.cid&&old.t===String(t).slice(0,600)?{cid:old.cid}:{})}}else delete a[k];try{localStorage.setItem(DMD_KEY,JSON.stringify(all))}catch(e){storeWarn()}}
async function dmListView(){
  dmStop();setHeader('メッセージ');
  const kind=dmKind();
  V.innerHTML=`<div class="dm-top"><div class="dm-seg" role="tablist" aria-label="会話の種類">
      <button role="tab" data-dmk="dm" aria-selected="${kind==='dm'}">${SVG(I.user,16)}個人</button><button role="tab" data-dmk="group" aria-selected="${kind==='group'}">${SVG(I.grid,16)}グループ</button></div>
    <a class="btn btn-p dm-new" href="#/messages/new" aria-label="新しいメッセージ">${SVG(I.mail,17)}<span>新しいメッセージ</span></a></div>
    <div class="dm-sch"><div class="srch">${SVG(I.search,18)}<input id="dm-q" type="search" placeholder="メッセージを検索" aria-label="メッセージを検索" autocomplete="off" maxlength="40"></div>
      <details class="dm-sopt"><summary>しぼりこみ</summary><label>送った人のID <input id="dm-qf" placeholder="例：ren" maxlength="16" autocomplete="off"></label>
        <label>この日から <input id="dm-qs" type="date"></label><label>この日まで <input id="dm-qu" type="date"></label></details></div>
    <div id="dm-res" hidden></div>
    <button class="bback dm-reqb" id="dm-reqb" hidden></button>
    ${kind==='req'?'<p class="note" style="padding:4px 16px 0">あなたがフォローしていない人からの最初のメッセージです。許可するまで、相手にはあなたが読んだかは伝わらず、通知に名前も中身も出ません。</p>':''}
    <div id="dm-push" class="dm-push"></div><div id="dm-list"><p class="empty">読み込み中…</p></div>`;
  V.querySelectorAll('[data-dmk]').forEach(b=>b.onclick=()=>{if(b.dataset.dmk===dmKind())return;try{sessionStorage.setItem('pcdmk',b.dataset.dmk)}catch(e){}haptic();dmListView()});
  {const rb=document.getElementById('dm-reqb');if(rb)rb.onclick=()=>{try{sessionStorage.setItem('pcdmk',dmKind()==='req'?'dm':'req')}catch(e){}dmListView()}}
  const prof=await twAuth();if(keyOf(cur)!=='messages')return;
  const box=document.getElementById('dm-list');if(!box)return;
  if(!prof){V.querySelector('.dm-top').remove();dmNeedLogin(prof);return}
  /* この端末で通知がオフなら、オンにする欄を出す（オンなら何も出さない） */
  if(typeof pushRow==='function'){let w=0;const show=()=>{const el=document.getElementById('dm-push');if(!el)return;if(!PUSH.ready&&w++<15){setTimeout(show,200);return}pushResync();pushRow(el,true)};show()}
  /* 一覧も5秒ごとに読み直し、変わったときだけ描き直す（リアルタイム、2026/11/11） */
  const here=cur;let last='';
  const fill=async()=>{
    const j=await authFetch('/api/dm?kind='+kind);if(cur!==here||!document.getElementById('dm-list'))return;
    /* メッセージのリクエスト（知らない人からの最初のメッセージ）：数があるときだけ入口を出す */
    {const rb=document.getElementById('dm-reqb');if(rb){rb.hidden=!(j.requests>0)&&kind!=='req';rb.textContent=kind==='req'?'← メッセージに戻る':`メッセージのリクエスト（${j.requests}件）`}}
    const sig=JSON.stringify(j.convs);if(sig===last)return;last=sig;
    box.innerHTML=j.convs.length?j.convs.map(c=>{
      const u=c.members[0]||{handle:'',name:'（退会したユーザー）'};
      const href=c.kind==='group'?'#/messages/g/'+c.id:'#/messages/'+esc(u.handle);
      const title=c.kind==='group'?esc(c.title):esc(u.name);
      const sub=c.kind==='group'?`${c.n}人`:`@${esc(u.handle)}`;
      return `<a class="row dm-row${c.unread?' dm-unread':''}" href="${href}">${c.kind==='group'?dmGroupAv(c):dmAv(u)}
        <div class="row-m"><div class="dm-l1"><b data-notr>${title}</b>${c.kind!=='group'&&typeof tipsBadge==='function'?tipsBadge(u):''}${c.kind!=='group'&&u.private?SVG(I.lock,13):''}<span class="tw-t" data-notr>${sub}</span><span class="dm-at">${dmAgo(c.last_at)}</span></div>
        <div class="dm-l2" data-notr>${c.last_mine?'<span class="dm-you">あなた：</span>':''}${esc(c.last)}</div></div>${c.unread?`<i class="dm-badge">${c.unread}</i>`:''}</a>`}).join('')
      :`<div class="dm-empty">${SVG(kind==='group'?I.grid:I.mail,36)}<b>${kind==='group'?'グループはまだありません':'メッセージはまだありません'}</b>
        <span>${kind==='group'?'「新しいメッセージ」から、メンバーを選んでグループを作れます。':'トレーナーのプロフィールの ✉ か「新しいメッセージ」から送れます。'}</span></div>`;
    dmBadgeRefresh();
  };
  dmSearchBind();
  try{await fill()}catch(e){box.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}</div>`;return}
  DM.timer=setInterval(()=>{if(cur!==here){dmStop();return}if(!document.hidden)fill().catch(()=>{})},5e3);
  DM.vis=()=>{if(!document.hidden)fill().catch(()=>{})};document.addEventListener('visibilitychange',DM.vis);
}
/* ---- 相手を選ぶ（個人は1人、グループは複数＋名前） ---- */
async function dmNewView(){
  const kind=dmKind();
  setHeader(kind==='group'?'グループを作る':'新しいメッセージ','#/messages');
  const prof=await twAuth();if(keyOf(cur)!=='messages')return;
  if(dmNeedLogin(prof))return;
  const sel=new Map();
  V.innerHTML=`<div class="dm-seg dm-seg--w" role="tablist" aria-label="会話の種類" style="margin:12px 16px 0">
      <button role="tab" data-dmk="dm" aria-selected="${kind==='dm'}">${SVG(I.user,16)}個人</button><button role="tab" data-dmk="group" aria-selected="${kind==='group'}">${SVG(I.grid,16)}グループ</button></div>
    ${kind==='group'?`<div class="cform" style="padding:12px 16px 0"><label>グループの名前（30文字まで）<input id="dm-gt" maxlength="30" placeholder="例：構築相談の会"></label></div><div id="dm-sel" class="dm-sel"></div>`:''}
    <div class="srch" style="margin:12px 16px">${SVG(I.search,18)}<input id="dm-q" placeholder="名前かユーザーIDで探す" autocomplete="off" aria-label="相手を探す"></div>
    <div id="dm-res"><p class="note" style="color:var(--mute)">${kind==='group'?'メンバーにする人を探して選んでください（自分を入れて20人まで）。':'メッセージを送る相手を探してください。'}</p></div>
    ${kind==='group'?`<div class="btns"><button class="btn btn-p" id="dm-mk" disabled>グループを作る</button></div><div id="dm-msg"></div>`:''}`;
  V.querySelectorAll('[data-dmk]').forEach(b=>b.onclick=()=>{try{sessionStorage.setItem('pcdmk',b.dataset.dmk)}catch(e){}dmNewView()});
  const q=document.getElementById('dm-q'),res=document.getElementById('dm-res');
  const drawSel=()=>{const el=document.getElementById('dm-sel');if(!el)return;
    el.innerHTML=[...sel.values()].map(u=>`<button class="dm-chip" data-un="${esc(u.handle)}" data-notr>${esc(u.name)} ×</button>`).join('');
    el.querySelectorAll('[data-un]').forEach(b=>b.onclick=()=>{sel.delete(b.dataset.un);drawSel();search()});
    document.getElementById('dm-mk').disabled=!sel.size};
  let tm=0,seq=0;
  const search=async()=>{const v=q.value.trim();if(!v)return;const my=++seq;
    try{const j=await authFetch('/api/search?q='+encodeURIComponent(v.replace(/^[#＃@]/,'')));if(my!==seq)return;
      const us=(j.users||[]).filter(u=>u.handle!==prof.handle);
      res.innerHTML=us.length?us.map(u=>`<button class="row dm-pick" data-h="${esc(u.handle)}">${dmAv(u)}<div class="row-m"><div class="dm-l1"><b data-notr>${esc(u.name)}</b>${u.private?SVG(I.lock,13):''}<span class="tw-t" data-notr>@${esc(u.handle)}</span></div>
        ${u.bio?`<div class="dm-l2" data-notr>${esc(u.bio)}</div>`:''}</div>${kind==='group'?`<span class="dm-ck${sel.has(u.handle)?' on':''}">${sel.has(u.handle)?'✓':''}</span>`:''}</button>`).join('')
        :'<p class="empty">見つかりませんでした。</p>';
      res.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{const u=us.find(x=>x.handle===b.dataset.h);
        if(kind!=='group'){nav('#/messages/'+u.handle);return}
        if(sel.has(u.handle))sel.delete(u.handle);else{if(sel.size>=19){toast('グループは20人までです');return}sel.set(u.handle,u)}
        drawSel();search()});
    }catch(e){res.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}</div>`}};
  q.oninput=()=>{clearTimeout(tm);tm=setTimeout(search,250)};
  q.onkeydown=e=>{if(e.key==='Enter'){clearTimeout(tm);search()}};
  const mk=document.getElementById('dm-mk');
  if(mk)mk.onclick=async()=>{const title=document.getElementById('dm-gt').value.trim(),msg=document.getElementById('dm-msg');
    if(!title){msg.innerHTML='<div class="bnote" style="margin:8px 16px">グループの名前を入れてください。</div>';return}
    mk.disabled=true;
    try{const j=await authFetch('/api/dm/group',{title,handles:[...sel.keys()]});toast('グループを作りました');nav('#/messages/g/'+j.conv)}
    catch(e){msg.innerHTML=`<div class="bnote" style="margin:8px 16px">${esc(e.message)}</div>`;mk.disabled=false}};
  setTimeout(()=>q.focus(),60);
}
/* ---- 会話の画面 ---- */
/* 2026/11/18 §16 G2：グループでは、ほかの人の続けて送ったメッセージのはじめにだけ、28px のアイコンと名前（どちらもその人のプロフィールへ）。
   続きかどうかは描いたあとに dmRuns が隣どうしで決める（新しく届いた分・前を読み込んだ分の境目でも同じになるように） */
const dmHead=m=>m.user?`<a class="tw-av dm-sav" href="#/u/${esc(m.user.handle)}" style="background:${avCol(m.user.handle)}" aria-label="${esc(m.user.name)}のプロフィール" data-notr>${avIn(m.user)}</a><a class="dm-who" href="#/u/${esc(m.user.handle)}" data-notr>${esc(m.user.name)}</a>`
  :`<span class="tw-av dm-sav dm-sav--gone" aria-hidden="true">${SVG(I.user,14)}</span><span class="dm-who" data-notr>（退会したユーザー）</span>`;
function dmBubbles(msgs,group,prevAt){
  let out='',pd=prevAt?dmDay(prevAt):'';
  for(const m of msgs){
    const d=dmDay(m.created_at);if(d!==pd){out+=`<div class="dm-day"><span>${d}</span></div>`;pd=d}
    const g=group&&!m.mine;
    out+=`<div class="dm-m${m.mine?' me':''}${g?' dm-g':''}" data-id="${m.id}"${g?` data-u="${esc(m.user?m.user.handle:'')}"`:''}>${g?dmHead(m):''}
      ${m.quote&&!m.hid?`<button class="dm-q" data-qid="${m.quote.id}">${m.quote.gone?'（消えたメッセージ）':`<b data-notr>${esc(m.quote.name)}</b><span data-notr>${m.quote.hid?'（表示できないメッセージ）':esc(m.quote.body)}</span>`}</button>`:''}
      ${m.hid?dmHidHTML(m):`${m.body?`<div class="dm-b" data-notr>${esc(m.body).replace(/\n/g,'<br>')}</div>`:''}${m.att&&typeof attHTML==='function'?attHTML(m.att):''}`}<div class="dm-tm">${dmTime(m.created_at)}${m.hid?'':` <button class="dm-rp" data-rp="${m.id}" data-rpn="${esc(m.mine?'あなた':m.user?m.user.name:'')}" data-rpb="${esc(String(m.body||'').slice(0,60))}" aria-label="このメッセージに返信">返信</button>`}</div></div>`;
  }
  return out;
}
/* ブロックの関係にある人のメッセージ（2026/12/01）：本文はサーバーが送らない。自分がブロックした人のものだけ「表示する」で1件ずつ読める・通報できる */
function dmHidHTML(m){
  return m.hid==='mine'?`<div class="dm-b dm-hid"><span>ブロックしているユーザーのメッセージです。</span><span class="dm-hid-b"><button class="bback" data-dmrev="${m.id}">表示する</button><button class="bback" data-dmrep="${m.id}">通報</button></span></div>`
    :`<div class="dm-b dm-hid"><span>このメッセージは表示できません。</span></div>`;
}
function dmHidBind(log,conv){
  if(!log||log.__hidB)return;log.__hidB=1;
  log.addEventListener('click',async e=>{
    const rv=e.target.closest('[data-dmrev]'),rp=e.target.closest('[data-dmrep]');if(!rv&&!rp)return;
    const c=typeof conv==='function'?conv():conv;if(!c)return;
    if(rv){rv.disabled=true;try{const j=await authFetch(`/api/dm/${c}/msg/${rv.dataset.dmrev}`);const b=rv.closest('.dm-b');
        b.classList.remove('dm-hid');b.setAttribute('data-notr','');b.innerHTML=esc(j.msg.body).replace(/\n/g,'<br>')+`<span class="dm-hid-b"><button class="bback" data-dmrep="${j.msg.id}">通報</button></span>`}
      catch(err){toast(err.message);rv.disabled=false}return}
    const reason=await pickSheet('通報の理由を選んでください',REPORT_REASONS,'運営者がメッセージの本文を確かめます。');if(!reason)return;
    try{await authFetch(`/api/dm/${c}/msg/${rp.dataset.dmrep}/report`,{reason});toast('通報しました。ご協力ありがとうございます')}catch(err){toast(err.message)}});
}
function dmRuns(log){if(!log)return;
  log.querySelectorAll('.dm-m.dm-g').forEach(el=>{const p=el.previousElementSibling;
    el.classList.toggle('cont',!!(p&&p.classList.contains('dm-g')&&p.dataset.u===el.dataset.u))})}
async function dmTalkView(o){
  setHeader('メッセージ','#/messages');
  V.innerHTML='<p class="empty">読み込み中…</p>';
  const here=cur;const prof=await twAuth();if(cur!==here)return;
  if(dmNeedLogin(prof))return;
  if(o.handle&&o.handle.toLowerCase()===prof.handle.toLowerCase()){V.innerHTML='<p class="empty">自分にはメッセージを送れません。</p>';return}
  let j;
  /* 検索から来たとき：そのメッセージまでを読む（続きはふだんの読み取りで下に足される） */
  const dk=o.conv?'g'+o.conv:String(o.handle||'').toLowerCase();let jump=0;
  try{const jp=JSON.parse(sessionStorage.getItem('pcdmjump')||'null');sessionStorage.removeItem('pcdmjump');if(jp&&jp.k===dk)jump=+jp.id||0}catch(e){}
  try{j=await authFetch((o.conv?'/api/dm/'+o.conv:'/api/dm/with/'+o.handle)+(jump?'?before='+(jump+1):''))}catch(e){if(cur===here)V.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}</div>`;return}
  if(cur!==here)return;
  const group=!!j.conv&&typeof j.conv==='object';
  const u=j.user,conv=group?j.conv.id:j.conv;
  let convId=conv,lastId=j.msgs.length?j.msgs[j.msgs.length-1].id:0,lastAt=j.msgs.length?j.msgs[j.msgs.length-1].created_at:0;
  setHeader(group?esc(j.conv.title):esc(u.name),'#/messages');
  document.body.classList.add('dm-talk');
  const head=group?`<div class="dm-peer"><span class="dm-gav">${j.conv.members.slice(0,3).map(x=>dmAv(x)).join('')}</span><div class="row-m"><b data-notr>${esc(j.conv.title)}</b>
      <span class="tw-t" data-notr>${j.conv.members.length+1}人：あなた・${j.conv.members.map(x=>esc(x.name)).join('・')}</span></div><button class="btn btn-s dm-leave" id="dm-leave">抜ける</button></div>`
    :`<a class="dm-peer" href="#/u/${esc(u.handle)}">${dmAv(u,40)}<div class="row-m"><b data-notr>${esc(u.name)}${typeof tipsBadge==='function'?tipsBadge(u):''}${u.private?SVG(I.lock,14):''}</b><span class="tw-t" data-notr>@${esc(u.handle)}${u.private?'・非公開アカウント':''}</span></div><span class="chev">${SVG(I.chev,18)}</span></a>`;
  const lock=!j.can;
  V.innerHTML=`<div class="dm-talkv">${head}
    <div class="dm-log" id="dm-log">${j.more?'<button class="bback dm-older" id="dm-older">前のメッセージを読む</button>':''}${j.msgs.length?dmBubbles(j.msgs,group):`<div class="dm-first">${lock?'':`<b>${group?'グループを作りました':esc(u.name)+'さんとのメッセージ'}</b><span>最初のメッセージを送ってみましょう。対戦の相談やあいさつなど、このサイトの中でやりとりしてください。</span>`}</div>`}</div>
    <div class="dm-safe">${SVG(I.lock,13)}外部のSNS・連絡先（URL・ID・メール・電話番号）は送れません。知らない人に個人情報を教えないでください。</div>
    <div class="dm-comp${lock?' locked':''}">
      ${lock?`<div class="dm-lock" role="alert">${SVG(I.lock,20)}<div><b>${esc(j.reason||DM_LOCKED_T)}</b>${j.reason===DM_LOCKED_T||!j.reason?`<span>フォローのリクエストを送り、許可されるとメッセージを送れるようになります。</span><a class="btn btn-s" href="#/u/${esc(u.handle)}" style="margin-top:8px">プロフィールを見る</a>`:''}</div></div>`:''}
      <div class="dm-in"><textarea id="dm-t" rows="1" maxlength="500" placeholder="${lock?'送信できません':'メッセージを入力'}" aria-label="メッセージ" ${lock?'disabled':''}></textarea>
      <button class="dm-send" id="dm-send" aria-label="送信" disabled>${SVG('<path d="M4 12 20 4l-6.5 16-2.6-6.9z"/><path d="m10.9 13.1 4.6-4.6"/>',20)}</button></div>
      <div class="dm-warn" id="dm-warn" role="status"></div></div></div>`;
  const log=document.getElementById('dm-log'),ta=document.getElementById('dm-t'),sb=document.getElementById('dm-send'),warn=document.getElementById('dm-warn');
  dmRuns(log);dmHidBind(log,()=>convId);
  /* メッセージのリクエスト：許可する・消す・ブロック */
  if(j.request&&!group){const rb=document.createElement('div');rb.className='bnote dm-reqbar';rb.innerHTML=`<b>${esc(u.name)}さんからのメッセージのリクエストです</b><span>許可すると、ふつうのメッセージの一覧に入ります。</span><div class="btns"><button class="btn btn-p" data-rq="accept">許可する</button><button class="btn btn-s" data-rq="decline">削除</button><button class="btn btn-s" data-rq="block">ブロック</button></div>`;
    log.before(rb);rb.onclick=async e=>{const b=e.target.closest('[data-rq]');if(!b)return;
      if(b.dataset.rq==='block'){relMenu(u.handle,{},()=>nav('#/messages'));return}
      try{await authFetch(`/api/dm/${convId}/${b.dataset.rq}`,{});if(b.dataset.rq==='accept'){rb.remove();toast('メッセージを許可しました')}else{toast('リクエストを削除しました');nav('#/messages')}}catch(err){toast(err.message)}}}
  /* 返信の引用：「返信」を押すと入力欄の上に札。送ると reply_to。引用を押すとそのメッセージへ */
  let rq=null;
  const rqBox=()=>{let el=document.getElementById('dm-rq');if(!el){el=document.createElement('div');el.id='dm-rq';ta.closest('.dm-in').before(el)}
    el.innerHTML=rq?`<span class="twc-attc">返信先：<b data-notr>${esc(rq.n)}</b><span data-notr>${esc(rq.b)}</span><button aria-label="返信をやめる" data-rqx>${SVG(I.x,13)}</button></span>`:'';
    const x=el.querySelector('[data-rqx]');if(x)x.onclick=()=>{rq=null;rqBox()}};
  log.addEventListener('click',e=>{const r=e.target.closest('[data-rp]');if(r){rq={id:+r.dataset.rp,n:r.dataset.rpn,b:r.dataset.rpb};rqBox();ta.focus();return}
    const q=e.target.closest('[data-qid]');if(q){const t=log.querySelector(`.dm-m[data-id="${q.dataset.qid}"]`);if(t){t.scrollIntoView({block:'center',behavior:reduceMotion?'auto':'smooth'});t.classList.add('dm-hit');setTimeout(()=>t.classList.remove('dm-hit'),1600)}else toast('前のメッセージを読むと表示できます')}});
  if(jump){const el=log.querySelector(`[data-id="${jump}"]`);if(el){el.classList.add('dm-hit');requestAnimationFrame(()=>el.scrollIntoView({block:'center'}))}}
  /* 送信の状態：サーバーが受け取った＝「送信済み」、2人とも既読を見せる設定なら相手が読んだ＝「既読」。分からないことは書かない */
  let seen=typeof j.seen==='number'?j.seen:null;
  const mark=()=>{log.querySelectorAll('.dm-st').forEach(x=>x.remove());const mine=[...log.querySelectorAll('.dm-m.me[data-id]')];const last=mine[mine.length-1];if(!last)return;
    const id=+last.dataset.id;last.insertAdjacentHTML('beforeend',`<div class="dm-st" role="status">${seen!==null&&seen>=id?'既読':'送信済み'}</div>`)};
  const toBottom=()=>scrTo(0,SCROLLER.scrollHeight);
  if(!jump)requestAnimationFrame(toBottom);
  /* 送ろうとしているゲームのデータ（パーティの「Game Kid/s で共有」→「メッセージで送る」から。この会話で送るまで残す） */
  let datt=null;try{datt=JSON.parse(sessionStorage.getItem('pcdmatt')||'null')}catch(e){}
  const dattBox=()=>{let el=document.getElementById('dm-att');if(!el){el=document.createElement('div');el.id='dm-att';ta.closest('.dm-in').before(el)}
    el.innerHTML=datt&&!lock?`<span class="twc-attc">${SVG(I.grid,14)}添付：${esc(datt.data&&datt.data.name||'パーティ')}（${(datt.data&&datt.data.mons||[]).length}匹）<button aria-label="添付を外す" data-dattrm>${SVG(I.x,13)}</button></span>`:'';
    const r=el.querySelector('[data-dattrm]');if(r)r.onclick=()=>{datt=null;try{sessionStorage.removeItem('pcdmatt')}catch(e){}dattBox();check()}};
  const check=()=>{const v=ta.value.trim(),w=v?dmOutsideC(v):null;warn.textContent=w?w+'（このサイトの中でやりとりしてください）':[...ta.value].length>450?`あと${500-[...ta.value].length}文字`:'';
    warn.classList.toggle('bad',!!w);sb.disabled=lock||(!v&&!datt)||!!w;
    ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,140)+'px'};
  ta.oninput=()=>{check();dmDraftSet(dk,ta.value.trim()?ta.value:'')};
  /* 書きかけを戻す */
  {const d=dmDraftGet(dk);if(d&&!lock){ta.value=d;check()}}
  dattBox();check();
  mark();
  ta.onkeydown=e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();sb.click()}};
  /* polled＝読み取りで見た最後の番号。送ったメッセージの番号では進めない（2026/12/01 監査：
     相手のメッセージがこちらの送信の直前に届いていると、送信の番号まで進めてしまい、その1件を読み飛ばしていた） */
  const add=(msgs,fromSend)=>{if(!msgs.length)return;const f=log.querySelector('.dm-first');if(f)f.remove();
    const near=SCROLLER.scrollHeight-scrY()-SCROLLER.clientHeight<160;
    log.insertAdjacentHTML('beforeend',dmBubbles(msgs.filter(m=>!log.querySelector(`[data-id="${m.id}"]`)),group,lastAt));
    dmRuns(log);if(!fromSend)lastId=Math.max(lastId,...msgs.map(m=>m.id));lastAt=msgs[msgs.length-1].created_at;if(near)toBottom()};
  /* 送信の番号 cid：返事が届かずにもう一度押しても、同じ文なら同じ番号で送るので二重にならない（サーバーが前の1件を返す） */
  let pend=null;
  const newCid=()=>{try{return [...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,'0')).join('')}catch(e){return Date.now().toString(36)+Math.random().toString(36).slice(2,12)}};
  sb.onclick=async()=>{const v=ta.value.trim();if((!v&&!datt)||sb.disabled)return;sb.disabled=true;
    const pk=v+(datt?'|att':'');
    if(!pend||pend.v!==pk){const d=dmDraftRaw(dk);pend={v:pk,cid:d&&d.cid&&d.t.trim()===v&&!datt?d.cid:newCid()}}
    dmDraftSet(dk,ta.value,pend.cid);
    warn.textContent='送信中…';warn.classList.remove('bad');
    try{const r=await authFetch('/api/dm/send',{...(convId?{conv:convId}:{to:u.handle}),body:v,cid:pend.cid,...(datt?{att:datt}:{}),...(rq&&convId?{reply_to:rq.id}:{})});convId=r.conv;pend=null;rq=null;rqBox();
      {const rbar=document.querySelector('.dm-reqbar');if(rbar)rbar.remove()}
      if(datt){datt=null;try{sessionStorage.removeItem('pcdmatt')}catch(e){}dattBox()}
      /* 送っている間に書きかえた文は消さない */
      if(ta.value.trim()===v){ta.value='';dmDraftSet(dk,'')}check();add([r.msg],true);mark();toBottom();haptic()}
    catch(e){if(e.status===403&&e.message===DM_LOCKED_T){dmTalkView(o);return}
      /* 書いた文は残す。もう一度押すと同じ番号で送り直す（届いていれば二重にならない） */
      warn.textContent=e.message+(e.status&&e.status<500&&e.status!==429?'':'（もう一度押すと送り直します）');warn.classList.add('bad');sb.disabled=false}};
  const ol=document.getElementById('dm-older');
  if(ol)ol.onclick=async()=>{const first=log.querySelector('.dm-m');const b=first?+first.dataset.id:0;ol.disabled=true;
    try{const r=await authFetch((group?'/api/dm/'+conv:'/api/dm/with/'+u.handle)+'?before='+b);const h0=SCROLLER.scrollHeight,y0=scrY();
      ol.insertAdjacentHTML('afterend',dmBubbles(r.msgs,group));dmRuns(log);if(!r.more)ol.remove();else ol.disabled=false;scrTo(0,y0+SCROLLER.scrollHeight-h0)}catch(e){toast(e.message);ol.disabled=false}};
  const lv=document.getElementById('dm-leave');
  if(lv)lv.onclick=async()=>{if(!await askConfirm({title:'グループを抜けますか？',text:'抜けると、このグループのメッセージは見られなくなります。',ok:'抜ける'}))return;
    try{await authFetch('/api/dm/'+conv+'/leave',{});toast('グループを抜けました');nav('#/messages')}catch(e){toast(e.message)}};
  /* 新しいメッセージを2秒ごとに読む（この画面を開いて見ている間だけ。2026/11/11 依頼主「リアルタイムで」、前は4秒）。ほかのアプリから戻ったときはすぐ読む */
  let busy=false;
  const poll=async()=>{if(cur!==here){dmStop();return}if(document.hidden||!convId||busy)return;busy=true;
    try{const r=await authFetch((group?'/api/dm/'+conv:'/api/dm/with/'+u.handle)+'?after='+lastId);if(cur===here){add(r.msgs);if(typeof r.seen==='number'&&r.seen!==seen){seen=r.seen;mark()}}}catch(e){}finally{busy=false}};
  DM.timer=setInterval(poll,2e3);DM.vis=()=>{if(!document.hidden)poll()};document.addEventListener('visibilitychange',DM.vis);
  dmBadgeRefresh();
}
async function dmBadgeRefresh(){try{if(!(AUTH&&AUTH.profile))return;const j=await authFetch('/api/dm/unread');dmBadge(j.unread)}catch(e){}}
