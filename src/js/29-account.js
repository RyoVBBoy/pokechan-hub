
/* ===================== アカウント（ログイン・プロフィール） =====================
   ログインの仕組みは Firebase Authentication を使う（パスワードは当サイトでは扱わない）。
   設定値は GitHub の Variables から組み立て時に window.PC_CONFIG に入る。未設定なら「準備中」と表示。
   Firebase の部品は、アカウント画面を開いたときにだけ読み込む（ほかの画面は重くならない）。 */
const PCF=(window.PC_CONFIG&&window.PC_CONFIG.firebase&&window.PC_CONFIG.firebase.apiKey)?window.PC_CONFIG.firebase:null;
const FB_VER='10.14.1';
const AUTH_MOBILE=/iP(hone|ad|od)|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true;
/* ログインの窓口をサイトの中に置けるアドレス（functions/__ が動く Cloudflare Pages。2026/11/09 独自ドメイン game-kids.app を追加） */
const AUTH_HOSTS=(window.PC_CONFIG&&Array.isArray(window.PC_CONFIG.authHosts)&&window.PC_CONFIG.authHosts)||['game-kids.app','www.game-kids.app','pokechan-hub.pages.dev'];   /* 試し公開は、組み立てで渡された試し用のアドレスだけ */
const AUTH_SAMEORIGIN=AUTH_MOBILE&&AUTH_HOSTS.includes(location.hostname);
/* gen＝ログインしている人が変わるたびに増える番号（G02）。通信の前後で変わっていたら、その答えは前の人のものとして捨てる */
const AUTH={fb:null,user:null,profile:undefined,ready:false,wait:null,gen:0};
async function fbLoad(){
  if(AUTH.fb)return AUTH.fb;
  if(!PCF)throw new Error('ログインは準備中です');
  let app,au;
  try{app=await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-app.js`);au=await import(`https://www.gstatic.com/firebasejs/${FB_VER}/firebase-auth.js`)}
  catch(e){throw new Error('ログインの準備ができませんでした。電波のよいところで、ページを読み込み直してください（広告ブロックなどの機能が原因のこともあります）。')}
  /* スマホでは、ログインの窓口をこのサイトの中（/__/auth/…、functions/__ で Firebase に取り次ぐ）にして、画面を切りかえる方式でログインする。
     スマホのブラウザは、ログイン画面とサイトのアドレスが違うと失敗するため。パソコンは今まで通り（別の窓で開く） */
  const cfg={...PCF};if(AUTH_SAMEORIGIN)cfg.authDomain=location.host;
  const a=app.initializeApp(cfg);const auth=au.getAuth(a);auth.languageCode='ja';
  AUTH.redir=AUTH_SAMEORIGIN&&au.getRedirectResult?au.getRedirectResult(auth).catch(e=>{AUTH.redirectErr=e}):Promise.resolve();
  AUTH.fb={au,auth};
  AUTH.wait=new Promise(res=>au.onAuthStateChanged(auth,u=>{acAuthChanged(u);res()}));
  return AUTH.fb;
}
/* ログインしている人が変わった（起動・ログイン・ログアウト・別のアカウント）ときの処理。テストからも直接呼ぶ */
function acAuthChanged(u){const ch=(AUTH.user&&AUTH.user.uid)!==(u&&u.uid);if(ch&&typeof pushOwnerSet==='function')pushOwnerSet(u?u.uid:'');if(ch&&typeof MEDIA_T!=='undefined')for(const k of Object.keys(MEDIA_T))delete MEDIA_T[k];AUTH.user=u;if(ch){AUTH.gen++;AUTH.profile=u?undefined:null;refreshBrand();if(typeof aiAuthChanged==='function')aiAuthChanged(u&&u.uid)}if(u){if(ch)acOwner(u.uid);try{localStorage.setItem('pcin','1')}catch(e){}if(ch&&typeof teamSync==='function')setTimeout(()=>teamSync(true),0)}else if(ch){try{localStorage.removeItem('pcin')}catch(e){}}AUTH.ready=true;if(ch&&['account'].includes(keyOf(cur)))accountView()}
/* この端末のパーティ・お気に入り・戦術メモがだれのものか（localStorage pcowner＝ログインした人の uid。2026/11/12）。
   前と違う人がログインしたら、前の人のデータを新しい人のアカウントに送らないよう、端末の分を消してからサーバーの分を読む。
   まだだれのものでもない（ログインする前に作った）データは、はじめてログインした人のものにする（前と同じ） */
function acOwner(uid){
  let prev='';try{prev=localStorage.getItem('pcowner')||''}catch(e){}
  if(prev&&prev!==uid&&typeof userLocalReset==='function')userLocalReset();
  try{localStorage.setItem('pcowner',uid)}catch(e){}
}
/* ログアウト：まだ送っていない変更を送ってから、この端末の分を消す（サーバーには残るので、もう一度ログインすれば戻る） */
async function acSignOut(){
  const ok=typeof userFlush==='function'?await userFlush():true;
  if(!ok&&!await askConfirm({title:'まだ保存できていない変更があります',text:'サーバーにつながりませんでした。このままログアウトすると、この端末で最後に変えたパーティ・お気に入り・戦術メモが消えることがあります。電波のよいところでもう一度お試しください。',ok:'ログアウトする'}))return false;
  if(typeof pushDetach==='function')await Promise.race([pushDetach(),new Promise(r=>setTimeout(r,4000))]);
  const {au,auth}=AUTH.fb;await au.signOut(auth);
  acForget();
  return true;
}
function acForget(){
  if(typeof userLocalReset==='function')userLocalReset();
  /* AI の会話・書きかけ・待っている答えも消す（ログアウト・アカウントの削除） */
  if(typeof aiReset==='function')aiReset();
  try{localStorage.removeItem('pcowner');localStorage.removeItem('pcin')}catch(e){}
}
async function authFetch(path,body){
  /* 呼んだ時点の人（user・gen）で最後まで通す。途中でログイン中の人が変わったら、答えは捨てる（stale）＝前の人のデータを今の人の画面・端末に入れない */
  const g=AUTH.gen,u=AUTH.user;
  const stale=()=>Object.assign(new Error('アカウントが切りかわりました'),{stale:true,status:0});
  const h={'Content-Type':'application/json'};
  if(u)h.Authorization='Bearer '+await u.getIdToken();
  if(AUTH.gen!==g)throw stale();
  let r;try{r=await fetch(COMM_API+path,body?{method:'POST',headers:h,body:JSON.stringify(body)}:{headers:h})}catch(e){throw new Error('通信できませんでした。電波のよいところでもう一度試してください。')}
  const j=await r.json().catch(()=>({}));
  if(AUTH.gen!==g)throw stale();
  if(!r.ok){if(r.status===403&&j.consent&&AUTH.profile){AUTH.profile.need_consent=true;setTimeout(()=>acConsent(),0)}throw Object.assign(new Error(j.error||'通信エラー'),{status:r.status,consent:!!j.consent})}return j;
}
/* 新しい版の利用規約・プライバシーポリシーへの同意（G10）。同意しないあいだは、見ることはできるが書きこめない（サーバーが断る） */
let AC_CONSENT_OPEN=false;
async function acConsent(){
  if(AC_CONSENT_OPEN||!AUTH.user||!AUTH.profile||!AUTH.profile.need_consent)return false;AC_CONSENT_OPEN=true;
  try{const yes=await askConfirm({title:'利用規約・プライバシーポリシーが新しくなりました',text:'変更点：AI による読み取りを、運営者が外部の会社の利用条件を確かめるまで止めていること、メッセージ・通知・運営者の操作の記録の扱い、保存の期間などを書き足しました。内容は「利用規約」「プライバシーポリシー」の画面で読めます。同意すると、投稿・メッセージなどを続けて使えます（同意しなくても、見ることはできます）。',ok:'同意する',danger:false});
    if(!yes)return false;
    const j=await authFetch('/api/me/consent',{ver:LEGAL_VER});AUTH.profile=j.user||AUTH.profile;toast('同意しました');return true}
  catch(e){toast(e.message||'同意を送れませんでした');return false}finally{AC_CONSENT_OPEN=false}
}
async function loadProfile(force){
  if(!AUTH.user){AUTH.profile=null;refreshBrand();return null}
  if(AUTH.profile!==undefined&&!force)return AUTH.profile;
  const j=await authFetch('/api/me');AUTH.profile=j.user||null;AUTH.email=j.email||AUTH.user.email;AUTH.deleted=!!j.deleted;
  /* 前にアカウントを削除した（サイトのデータは消えた）が、ログインの記録だけ残っている人に知らせる（G02） */
  if(j.user&&j.user.need_consent)setTimeout(()=>acConsent(),0);
  if(j.deleted&&!AUTH.delNoted){AUTH.delNoted=true;toast('このアカウントのデータは削除済みです。ログインの記録だけが残っています。続けて使うときは、プロフィールを作り直してください')}
  refreshBrand();return AUTH.profile;
}
const authErr=e=>{const c=e&&e.code||'';return({
  'auth/popup-closed-by-user':'ログインの画面が閉じられました。','auth/cancelled-popup-request':'ログインの画面が閉じられました。',
  'auth/invalid-email':'メールアドレスの形が正しくありません。','auth/invalid-action-code':'ログイン用のリンクが古いか、すでに使われています。もう一度メールを送ってください。',
  'auth/expired-action-code':'ログイン用のリンクの期限が切れています。もう一度メールを送ってください。','auth/network-request-failed':'通信できませんでした。電波のよいところでもう一度試してください。',
  'auth/too-many-requests':'短い時間に何度も試したため、少し時間をおいてください。','auth/requires-recent-login':'安全のため、もう一度ログインしてから操作してください。',
  'auth/unauthorized-domain':'このアドレスはログインの許可リストに入っていません（運営者の設定が必要です）。','auth/operation-not-allowed':'このログイン方法はまだ有効になっていません。'
})[c]||(e&&e.message)||'うまくいきませんでした。'};
/* メールのリンクから戻ってきたときの処理（?mode=signIn&oobCode=... が付いて開かれる） */
async function finishEmailLink(){
  const {au,auth}=await fbLoad();
  if(!au.isSignInWithEmailLink(auth,location.href))return false;
  let email='';try{email=localStorage.getItem('pcmail')||''}catch(e){}
  if(!email){email=(await askText('確認のため、ログインに使ったメールアドレスを入れてください','メールアドレス'))||'';}
  if(!email)return false;
  await au.signInWithEmailLink(auth,email,location.href);
  try{localStorage.removeItem('pcmail')}catch(e){}
  history.replaceState(null,'',location.pathname+'#/account');
  return true;
}
/* o：{type,value,max}（はじめはメールの欄＝前と同じ） */
function askText(title,label,o2={}){
  return new Promise(res=>{const o=document.createElement('div');o.className='psheet';
    o.innerHTML=`<div class="psheet-bg"></div><div class="psheet-p" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3><div class="cform" style="padding:0"><label>${esc(label)}${o2.type==='text'?`<input type="text" id="ask-v" autocomplete="off" maxlength="${o2.max||200}" value="${esc(o2.value||'')}">`:'<input type="email" id="ask-v" autocomplete="email">'}</label></div><button class="psheet-o" id="ask-ok">決定</button><button class="psheet-x">やめる</button></div>`;
    document.body.appendChild(o);requestAnimationFrame(()=>o.classList.add('on'));
    const done=v=>{o.classList.remove('on');setTimeout(()=>o.remove(),180);res(v)};
    o.querySelector('.psheet-bg').onclick=()=>done(null);o.querySelector('.psheet-x').onclick=()=>done(null);
    o.querySelector('#ask-ok').onclick=()=>done(o.querySelector('#ask-v').value.trim())});
}
async function accountView(){
  setHeader('アカウント','#/community');
  if(!PCF){V.innerHTML=`<p class="empty" style="padding:40px 24px">ログイン機能は準備中です。もうしばらくお待ちください。</p>`;return}
  V.innerHTML='<p class="empty">読み込み中…</p>';
  try{await fbLoad();if(new URLSearchParams(location.search).get('oobCode'))await finishEmailLink();await AUTH.wait;await AUTH.redir}catch(e){V.innerHTML=`<div class="bnote" style="margin:16px">${esc(authErr(e))}</div>`;return}
  if(keyOf(cur)!=='account')return;
  const {au,auth}=AUTH.fb;
  /* ログインしていない */
  if(!AUTH.user){
    V.innerHTML=`<div id="ac-root">
    <p class="note" style="padding-top:16px">ログインすると、<b>パーティをスマホでもパソコンでも同じに使える</b>ようになり、プロフィールを作ってタイムラインで投稿・フォローもできます。図鑑や計算などはログインしなくても使えます。</p>
    <div class="btns"><button class="btn btn-p" id="ac-google">Googleでログイン</button></div>
    ${window.PC_CONFIG.apple?'<div class="btns" style="padding-top:0"><button class="btn btn-s" id="ac-apple">Appleでログイン</button></div>':''}
    <div class="sec"><h2>メールでログイン</h2></div>
    <p class="note" style="padding-top:0">メールアドレスにログイン用のリンクを送ります。パスワードは不要です。</p>
    <div class="cform" style="padding:0 16px"><label>メールアドレス<input type="email" id="ac-mail" autocomplete="email" placeholder="you@example.com"></label></div>
    <div class="btns"><button class="btn btn-s" id="ac-send">ログイン用のリンクを送る</button></div>
    <div id="ac-msg"></div>
    <p class="note" style="color:var(--mute)">ログインすると、<a href="#/terms" style="color:var(--acc)">利用規約</a>と<a href="#/privacy" style="color:var(--acc)">プライバシーポリシー</a>に同意したことになります。13歳未満の方は利用できません。</p></div>`;
    const msg=t=>{document.getElementById('ac-msg').innerHTML=`<div class="bnote" style="margin:8px 16px">${esc(t)}</div>`};
    if(AUTH.redirectErr){msg(authErr(AUTH.redirectErr));AUTH.redirectErr=null}
    const pop=async prov=>{try{if(AUTH_SAMEORIGIN){await au.signInWithRedirect(auth,prov);return}await au.signInWithPopup(auth,prov)}catch(e){if(e.code==='auth/popup-blocked'){await au.signInWithRedirect(auth,prov)}else msg(authErr(e))}};
    document.getElementById('ac-google').onclick=()=>pop(new au.GoogleAuthProvider());
    const ap=document.getElementById('ac-apple');if(ap)ap.onclick=()=>{const p=new au.OAuthProvider('apple.com');p.addScope('email');p.addScope('name');pop(p)};
    document.getElementById('ac-send').onclick=async()=>{
      const email=document.getElementById('ac-mail').value.trim();if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){msg('メールアドレスを正しく入れてください。');return}
      try{await au.sendSignInLinkToEmail(auth,email,{url:location.origin+location.pathname+'?login=mail',handleCodeInApp:true});
        try{localStorage.setItem('pcmail',email)}catch(e){}
        msg(`${email} にログイン用のリンクを送りました。メールを開いてリンクを押してください（届かないときは迷惑メールのフォルダも確かめてください）。`)}catch(e){msg(authErr(e))}};
    return;
  }
  /* ログイン済み：プロフィールの確認 */
  let prof;try{prof=await loadProfile()}catch(e){V.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}</div><div class="btns"><button class="btn btn-s" id="ac-out">ログアウト</button></div>`;document.getElementById('ac-out').onclick=()=>acSignOut();return}
  const form=(p,first)=>`<div class="cform" style="padding:0 16px">
      <label>ユーザーID（半角英数字と _ の3〜15文字）<input id="ac-h" value="${esc(p?p.handle:'')}" maxlength="15" autocapitalize="off" autocomplete="off" placeholder="例：trainer_01"></label>
      <label>表示名（20文字まで）<input id="ac-n" value="${esc(p?p.name:'')}" maxlength="20" placeholder="例：トレーナー"></label>
      <label>自己紹介（160文字まで）<textarea id="ac-b" maxlength="160" rows="3" placeholder="よく使うポケモン・ルールなど">${esc(p?p.bio:'')}</textarea></label>
      ${first?`<label class="ac-agree"><input type="checkbox" id="ac-ag"> <span><a href="#/terms" style="color:var(--acc)">利用規約</a>と<a href="#/privacy" style="color:var(--acc)">プライバシーポリシー</a>に同意します（13歳以上です）</span></label>`:''}
    </div><div class="btns"><button class="btn btn-p" id="ac-save">${first?'プロフィールを作る':'保存する'}</button></div><div id="ac-msg"></div>`;
  const bindSave=first=>{document.getElementById('ac-save').onclick=async()=>{
    const b={handle:document.getElementById('ac-h').value.trim(),name:document.getElementById('ac-n').value.trim(),bio:document.getElementById('ac-b').value.trim()};
    if(first){if(!document.getElementById('ac-ag').checked){document.getElementById('ac-msg').innerHTML='<div class="bnote" style="margin:8px 16px">同意のチェックを入れてください。</div>';return}b.agree=true}
    try{const j=await authFetch('/api/me',b);AUTH.profile=j.user;refreshBrand();toast(first?'プロフィールを作りました':'保存しました');accountView()}
    catch(e){document.getElementById('ac-msg').innerHTML=`<div class="bnote" style="margin:8px 16px">${esc(e.message)}</div>`}}};
  if(!prof){
    V.innerHTML=`<div id="ac-root"><p class="note" style="padding-top:16px">ログインできました。最後に、ほかの人に表示されるプロフィールを作りましょう。ユーザーIDはあとから変えられます。</p>${form(null,true)}
    <div class="btns"><button class="btn btn-s" id="ac-out">ログアウト</button></div></div>`;
    bindSave(true);document.getElementById('ac-out').onclick=()=>acSignOut();return;
  }
  /* 2026/11/11 依頼主「X のアカウント画面と同じに」：上に自分のカード（アイコン・名前・@ID・ログイン中のメール・「自分のページを見る」）、
     その下は1行ずつのリスト（プロフィールを編集＝画面の上に開く編集〔69-profile-edit.js〕・非公開の切りかえ・メッセージ設定・表示とテーマ・フォローのリクエスト）、
     いちばん下にログアウト（赤い文字）・アカウントを削除・利用規約とプライバシーポリシー。図鑑や計算などのリンク（下のフッター）はこの画面では出さない */
  const mail=AUTH.email||AUTH.user.email||'';
  V.innerHTML=`<div id="ac-root" class="ac2">
    <section class="ac-card ac2-card">
      <div class="ac2-top"><span class="ac-av ac2-av" style="background:${avCol(prof.handle)}" data-notr>${avIn(prof)}</span>
        <a class="ac2-me" href="#/u/${esc(prof.handle)}">自分のページを見る</a></div>
      <div class="ac2-n"><b data-notr>${esc(prof.name)}</b><span id="ac2-lk"${prof.private?'':' hidden'} aria-label="非公開のアカウント">${SVG(I.lock,15)}</span></div>
      <small class="ac2-h" data-notr>@${esc(prof.handle)}</small>
      ${prof.bio?`<p class="ac2-bio" data-notr>${esc(prof.bio)}</p>`:''}
      ${mail?`<div class="ac2-mail">${SVG(I.mail,15)}<span>ログイン中：<span data-notr>${esc(mail)}</span></span><em>ほかの人には表示されません</em></div>`:''}
    </section>
    <section class="sm-sec ac2-sec" aria-label="プロフィール"><h3 class="sm-sh">プロフィール</h3>
      <button class="dr-row" id="ac-edit">${drRowIn(I.user,'プロフィールを編集','',drChev())}</button></section>
    <section class="sm-sec ac2-sec" aria-label="プライバシーと安全"><h3 class="sm-sh">プライバシーと安全</h3>
      <label class="dr-row pv-row ac2-pv">${drRowIn(I.lock,'アカウントを非公開にする（鍵垢）','許可したユーザーのみに投稿とメッセージを公開します',`<input type="checkbox" class="pv-sw" data-priv${prof.private?' checked':''} role="switch" aria-checked="${!!prof.private}" aria-label="アカウントを非公開にする">`)}</label>
      <button class="dr-row" data-ac2="dm">${drRowIn(I.mail,'メッセージ設定','',`<span class="dr-rv" id="ac2-dmv">${acDmTxt()}</span>${drChev()}`)}</button>
      <label class="dr-row pv-row ac2-pp">${drRowIn(I.bell||I.mail,'通知にメッセージの中身を出す','オフにすると、スマホの通知は「メッセージが届きました」だけになります（ロック画面で見えないように）',`<input type="checkbox" class="pv-sw" data-ppv${prof.push_preview!==false?' checked':''} role="switch" aria-checked="${prof.push_preview!==false}" aria-label="通知にメッセージの中身を出す">`)}</label>
      <label class="dr-row pv-row ac2-rc">${drRowIn(I.mail,'既読を表示する','オンにした人どうしの1対1のメッセージで、相手が読んだかを表示します',`<input type="checkbox" class="pv-sw" data-rcpt${prof.dm_receipts?' checked':''} role="switch" aria-checked="${!!prof.dm_receipts}" aria-label="既読を表示する">`)}</label>
      ${drLink('#/requests',I.user,'フォローのリクエスト')}
      ${drLink('#/relations',I.user,'ミュートとブロック')}</section>
    <section class="sm-sec ac2-sec" aria-label="表示"><h3 class="sm-sh">表示</h3>
      <button class="dr-row" data-ac2="disp">${drRowIn(I.palette,'表示・テーマ','',`<span class="dr-rv" id="ac2-dsv">${acDispTxt()}</span>${drChev()}`)}</button></section>
    <section class="sm-sec ac2-sec ac2-end" aria-label="ログアウト">
      <button class="dr-row ac2-out" id="ac-out">${drRowIn(I.logout,'ログアウト','','')}</button>
      <button class="dr-row ac2-del" id="ac-del">${drRowIn(I.trash,'アカウントを削除','','')}</button></section>
    <p class="ac2-legal"><a href="#/terms">利用規約</a><span aria-hidden="true">・</span><a href="#/privacy">プライバシーポリシー</a></p></div>`;
  document.getElementById('ac-edit').onclick=()=>profEditOpen();
  V.querySelector('[data-ac2=dm]').onclick=()=>settingsOpen('dmfrom');
  V.querySelector('[data-ac2=disp]').onclick=()=>settingsOpen();
  /* 非公開の切りかえ（66-messages.js の privRowBind と同じ確かめ方・同じ保存先。行の見た目はこの画面のまま） */
  const pv=V.querySelector('.ac2-pv [data-priv]');
  pv.onchange=async()=>{const on=pv.checked;
    if(!on&&!await askConfirm({title:'アカウントを公開しますか？',text:'だれでも投稿を見られるようになり、待っているフォローのリクエストはすべて許可されます。',ok:'公開する',danger:false})){pv.checked=true;return}
    pv.disabled=true;
    try{await authFetch('/api/me/private',{on});if(AUTH.profile)AUTH.profile.private=on;if(typeof haptic==='function')haptic();
      pv.setAttribute('aria-checked',String(on));document.getElementById('ac2-lk').hidden=!on;toast(on?'アカウントを非公開にしました':'アカウントを公開しました')}
    catch(e){pv.checked=!on;toast(e.message)}finally{pv.disabled=false}};
  /* 通知に中身を出す（2026/12/01） */
  const pp=V.querySelector('.ac2-pp [data-ppv]');
  if(pp)pp.onchange=async()=>{const on=pp.checked;pp.disabled=true;
    try{await authFetch('/api/me/pushpreview',{on});if(AUTH.profile)AUTH.profile.push_preview=on;pp.setAttribute('aria-checked',String(on));toast(on?'通知にメッセージの中身を出します':'通知にメッセージの中身を出しません')}
    catch(e){pp.checked=!on;toast(e.message)}finally{pp.disabled=false}};
  /* 既読を表示する（2026/12/01）：はじめはオフ。オフなら相手の既読も見えない */
  const rc=V.querySelector('.ac2-rc [data-rcpt]');
  if(rc)rc.onchange=async()=>{const on=rc.checked;rc.disabled=true;
    try{await authFetch('/api/me/dmreceipts',{on});if(AUTH.profile)AUTH.profile.dm_receipts=on;rc.setAttribute('aria-checked',String(on));toast(on?'既読を表示します':'既読を表示しません')}
    catch(e){rc.checked=!on;toast(e.message)}finally{rc.disabled=false}};
  document.getElementById('ac-out').onclick=async()=>{if(!await askConfirm({title:'ログアウトしますか？',text:'もう一度ログインすれば、パーティや投稿はそのまま使えます。',ok:'ログアウト'}))return;if(await acSignOut())toast('ログアウトしました')};
  document.getElementById('ac-del').onclick=async()=>{
    const v=await askText(`削除すると元に戻せません。確認のため、ユーザーID（${prof.handle}）を入れてください`,'ユーザーID');
    if(v!==prof.handle){if(v!=null)toast('ユーザーIDが一致しませんでした');return}
    try{await authFetch('/api/me/delete',{});await AUTH.user.delete();AUTH.profile=null;acForget();refreshBrand();toast('アカウントを削除しました')}
    catch(e){toast(authErr(e));if(e.code==='auth/requires-recent-login'){await au.signOut(auth);acForget()}}
  };
}
/* アカウントの画面の右の表示（メッセージ設定・表示とテーマ）。設定の画面（65-settings.js）で変えて閉じたら acSync で入れかえる */
const acDmTxt=()=>AUTH.profile&&AUTH.profile.dm_from==='following'?'フォローしている人だけ':'だれでも';
const acDispTxt=()=>({auto:'端末に合わせる',light:'ライト',dark:'ダーク'}[THEME_PREF])+'・'+L(ACCENTS[ACCENT][0],ACCENTS[ACCENT][1]);
function acSync(){const a=document.getElementById('ac2-dmv'),b=document.getElementById('ac2-dsv');if(a)a.textContent=acDmTxt();if(b)b.textContent=acDispTxt()}
/* メールのリンクから開かれたときは、アカウント画面へ */
(function(){try{const q=new URLSearchParams(location.search);if(q.get('oobCode')&&q.get('mode')==='signIn'&&PCF){cur='#/account';setUrl('#/account')}}catch(e){}})();
