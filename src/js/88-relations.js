/* ===================== ミュートとブロック（2026/12/01 監査） =====================
   前は「@〇〇 の投稿を表示しない」を端末の localStorage pcmute にだけ入れていた。その結果
   ①ほかの端末では効かない ②同じ端末で別の人がログインしても前の人のミュートが残る ③1ページ分がすべてミュートの人だと「まだ投稿がありません」と出る。
   いまはログイン中ならサーバー（POST /api/me/relation、social.js の user_rel）に入れ、タイムライン・検索・返信・お知らせはサーバーで抜く。
   ブロック＝お互いに投稿・プロフィールが見えず、フォロー・返信・いいね・リポスト・メッセージができない（サーバーで断る）。
   ログインしていない人のミュートは前と同じく端末だけ（pcmute）。はじめてログインしたとき、その人のミュートとしてサーバーに移す（relMigrate）。
   アカウントを変えると端末の pcmute も消す（33-sync.js の userLocalReset） */
async function relSet(handle,kind){
  if(!(typeof AUTH!=='undefined'&&AUTH.profile)){
    if(kind==='block'){toast('ブロックするにはログインしてください');nav('#/account');return false}
    const s=muted(),k=String(handle).toLowerCase();if(kind==='mute')s.add(k);else s.delete(k);lsW('pcmute',[...s].slice(-500));return true}
  try{await authFetch('/api/me/relation',{handle,kind});
    if(kind==='none'){const s=muted();if(s.delete(String(handle).toLowerCase()))lsW('pcmute',[...s])}
    return true}
  catch(e){toast(e.message);return false}
}
/* ミュート・ブロックを選ぶ（投稿の「…」とプロフィールの「…」から）。done は変えたあとに呼ぶ */
async function relMenu(handle,state,done){
  const st=state||{};
  const opts=[st.muted?`@${handle} のミュートを解除`:`@${handle} をミュート`,st.blocking?`@${handle} のブロックを解除`:`@${handle} をブロック`];
  const c=await pickSheet(`@${handle}`,opts,'ミュート：あなたの画面に投稿とお知らせを出しません（相手には知らされません）。ブロック：お互いに投稿が見えず、フォロー・返信・いいね・メッセージができなくなります。');
  if(!c)return;
  if(c===opts[0]){if(!await relSet(handle,st.muted?'none':'mute'))return;toast(st.muted?`@${handle} のミュートを解除しました`:`@${handle} をミュートしました`)}
  else{
    if(!st.blocking&&!await askConfirm({title:`@${handle} をブロックしますか？`,text:'お互いの投稿が見えなくなり、フォロー・返信・いいね・リポスト・メッセージができなくなります。お互いのフォローは外れます。相手には通知されません。',ok:'ブロック'}))return;
    if(!await relSet(handle,st.blocking?'none':'block'))return;toast(st.blocking?`@${handle} のブロックを解除しました`:`@${handle} をブロックしました`)}
  done&&done();
}
/* ログインしたとき、ログイン前に端末で入れたミュートをその人のものとしてサーバーへ移す（移せたものだけ端末から消す） */
let REL_MIG=false;
async function relMigrate(){
  if(REL_MIG||!(typeof AUTH!=='undefined'&&AUTH.profile))return;REL_MIG=true;
  const s=muted();if(!s.size)return;
  /* 移している途中で別の人に切りかわったら、残りを新しい人に送らない（切りかえで端末のミュートは userLocalReset が消す） */
  const who=AUTH.user&&AUTH.user.uid;
  for(const h of [...s]){if(!AUTH.user||AUTH.user.uid!==who||!AUTH.profile)return;
    try{await authFetch('/api/me/relation',{handle:h,kind:'mute'});s.delete(h)}catch(e){if(e.status===404)s.delete(h)}}
  if(AUTH.user&&AUTH.user.uid===who)lsW('pcmute',[...s]);
}
/* #/relations：ミュート・ブロックしているアカウントの一覧と解除 */
async function relationsView(){
  let tab='mute';try{if(sessionStorage.getItem('pcrelt')==='block')tab='block'}catch(e){}
  setHeader('ミュートとブロック','#/account');
  const here=cur;V.innerHTML='<p class="empty">読み込み中…</p>';
  const prof=await twAuth();if(cur!==here)return;
  if(!prof){const loc=[...muted()];
    V.innerHTML=`<div class="bnote" style="margin:16px">ログインしていないので、この端末だけのミュートです（${loc.length}人）。<a href="#/account" style="color:var(--acc)">ログイン</a>すると、ほかの端末でも同じになり、ブロックも使えます。</div>
      ${loc.length?`<div class="fw-card">${loc.map(h=>fwRowHTML({handle:h,name:'@'+h},{btns:'<button class="btn btn-s fw-b" data-un="none">解除</button>'})).join('')}</div>`:''}`;
    V.onclick=async e=>{const b=e.target.closest('[data-un]');if(!b)return;const h=b.closest('[data-fh]').dataset.fh;await relSet(h,'none');relationsView()};return}
  let j;try{j=await authFetch('/api/me/relations')}catch(e){V.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}<div class="btns"><button class="btn btn-s" id="rel-re">もう一度読む</button></div></div>`;
    document.getElementById('rel-re').onclick=()=>relationsView();return}
  if(cur!==here)return;
  const draw=()=>{const list=j[tab];
    V.innerHTML=`<div class="fw-seg" role="tablist" aria-label="ミュートとブロック">
      <button role="tab" data-relt="mute" aria-selected="${tab==='mute'}">ミュート（${j.mute.length}）</button><button role="tab" data-relt="block" aria-selected="${tab==='block'}">ブロック（${j.block.length}）</button></div>
      <p class="note fw-note">${tab==='mute'?'ミュートした人の投稿・お知らせは、あなたの画面に出ません。相手には知らされません。':'ブロックした人とは、お互いに投稿が見えず、フォロー・返信・いいね・メッセージができません。'}</p>
      ${list.length?`<div class="fw-card">${list.map(x=>fwRowHTML(x,{btns:`<button class="btn btn-s fw-b" data-un="none">${tab==='mute'?'ミュートを解除':'ブロックを解除'}</button>`})).join('')}</div>`
        :`<div class="dm-empty">${SVG(I.user,34)}<b>${tab==='mute'?'ミュートしている人はいません':'ブロックしている人はいません'}</b><span>投稿の「…」やプロフィールの「…」から設定できます。</span></div>`}`;
    V.querySelectorAll('[data-relt]').forEach(b=>b.onclick=()=>{if(b.dataset.relt===tab)return;tab=b.dataset.relt;try{sessionStorage.setItem('pcrelt',tab)}catch(e){}draw()})};
  draw();
  V.onclick=async e=>{const b=e.target.closest('[data-un]');if(!b)return;const row=b.closest('[data-fh]'),h=row.dataset.fh;b.disabled=true;
    if(await relSet(h,'none')){j[tab]=j[tab].filter(x=>x.handle!==h);toast(tab==='mute'?`@${h} のミュートを解除しました`:`@${h} のブロックを解除しました`);draw()}else b.disabled=false};
}
