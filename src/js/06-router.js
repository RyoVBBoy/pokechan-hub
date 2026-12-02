/* ===================== ルーター ===================== */
let cur='';try{cur=location.hash}catch(e){}
function setUrl(h,push){try{history[push?'pushState':'replaceState'](null,'',h)}catch(e){}}
let ROOTS=['','dex','tools','team','messages'];  /* 27-games.js の drawNav() がゲームに合わせて入れ直す */
const keyOf=h=>(h||'').replace(/^#\/?/,'').split('/')[0];
const scrollMem={};let depth=0;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
function nav(h,dir){
  if(h===cur){route();return}
  scrollMem[cur]=scrY();
  const fromK=keyOf(cur),toK=keyOf(h);
  if(!dir)dir=ROOTS.includes(toK)&&ROOTS.includes(fromK)?'tab':'fwd';
  cur=h;setUrl(h,true);depth++;
  transit(dir,dir==='tab'?(scrollMem[h]||0):0);
}
function transit(dir,y){
  const run=()=>{route();scrTo(0,y||0);HD.classList.remove('hide');lastY=y||0};
  if(reduceMotion){run();return}
  if(document.startViewTransition){
    document.documentElement.dataset.dir=dir;
    try{const t=document.startViewTransition(run);t.ready.catch(()=>{});t.finished.catch(()=>{}).finally(()=>{delete document.documentElement.dataset.dir})}catch(e){run()}
  }else{
    run();V.classList.remove('vt-fallback','fwd','back');void V.offsetWidth;V.classList.add('vt-fallback');if(dir==='fwd'||dir==='back')V.classList.add(dir);
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest&&e.target.closest('a[href^="#/"]');
  if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey)return;
  e.preventDefault();
  const h=a.getAttribute('href');
  if(a.hasAttribute('data-back')){if(depth>0){history.back()}else{nav(h,'back')}return}
  /* 下（PCは左）のタブ：ほかのタブから来たら、そのタブで最後に開いていた画面へ。
     いるタブをもう一度押したら、そのタブの最初の画面へ（最初の画面にいるなら上までスクロール） */
  if(a.classList.contains('tb')){
    const g=a.dataset.k;
    if(navGroup(keyOf(cur))===g){if(h===cur)scrTo({top:0,behavior:reduceMotion?'auto':'smooth'});else nav(h,'tab');return}
    const mem=TABMEM[g];nav(mem&&mem!==cur?mem:h,'tab');return;
  }
  nav(h);
});
const NAVG={ai:'tools',help:'tools',learn:'tools',arch:'tools',season:'tools',replay:'tools',item:'tools',word:'tools',move:'tools',ability:'tools',p:'search',dex:'search',cmp:'search',types:'tools',assist:'tools',pip:'tools',calc:'tools',meta:'tools',battle:'tools',guide:'tools',sources:'tools',verify:'tools',
  games:'-',memo:'tools',kodawari:'team',tb:'team',team:'team',share:'team',pair:'team',tier:'tools',contact:'-',messages:'messages',requests:'',relations:'',bookmarks:'',edit:'team',import:'team',report:'team',community:'-',news:'-',lobby:'-',bbs:'-',thread:'-',rules:'-',admin:'-',account:'-',tl:'',u:'',n:'',notif:'',terms:'-',privacy:'-'};
const navGroup=k=>NAVG[k]??(k||'');
/* タブごとに最後に開いていた画面（このタブを閉じるまで覚える） */
const TABMEM=(()=>{try{return JSON.parse(sessionStorage.getItem('pctabmem')||'{}')||{}}catch(e){return{}}})();
function rememberTab(){const g=navGroup(keyOf(cur));if(!ROOTS.includes(g))return;TABMEM[g]=cur||'#/';try{sessionStorage.setItem('pctabmem',JSON.stringify(TABMEM))}catch(e){}}
function route(){
  if(typeof aiPartyClose==='function')aiPartyClose();
  const [k,a]=cur.replace(/^#\/?/,'').split('/');
  document.querySelectorAll('.tb').forEach(e=>{
    const on=e.dataset.k===navGroup(k);
    on?e.setAttribute('aria-current','page'):e.removeAttribute('aria-current')});
  moveTbPill();
  closeSheet();
  if(k!=='messages'&&typeof dmStop==='function')dmStop();
  /* AI の画面（#/ai）では下の入力欄と重なるので、右下の⚡（相性を調べる）を出さない */
  if(k!=='ai')document.body.classList.remove('ai-on','ai-kb');
  document.getElementById('fabwrap').hidden=!curGame().fab||k==='ai'||(k==='types'||k==='battle'||k==='kodawari'||k==='tb'||k==='messages'||(k==='pair'&&(location.hash==='#/pair/kd'||(()=>{try{return sessionStorage.getItem('pcprmode')==='kd'}catch(e){return false}})())));
  fabMode();if(typeof fabDock==='function')fabDock();
  drawSide();rememberTab();if(typeof hitSend==='function')hitSend(k);
  ({'':home,ai:()=>aiView(),memo:memoView,kodawari:kodawariView,news:newsView,dex,p:detail,types:typesView,cmp:cmpView,team:teamView,guide,battle:battleView,assist:assistView,pip:pipView,sources:sourcesView,verify:verifyView,import:importView,edit:editView,calc:calcView,meta:metaView,report:reportView,lobby:lobbyView,bbs:bbsView,thread:threadView,rules:rulesView,admin:a=>lazyRun('admin',()=>adminView(a)),tools:toolsView,community:communityView,messages:messagesView,requests:requestsView,relations:relationsView,bookmarks:bookmarksView,help:helpView,games:gamesView,account:accountView,search:searchView,learn:learnView,arch:archView,season:seasonView,replay:replayView,item:itemView,word:wordView,move:moveView,ability:abilityView,tl:tlView,share:shareView,pair:pairView,tb:tbView,tier:tierView,contact:contactView,u:userView,n:noteView,notif:notifView,terms:termsView,privacy:privacyView})[k||'']?.(a);
  if(typeof howtoTip==='function')howtoTip(k);
  /* 見出しの影。次のフレームへ遅らせる案は、同じ条件で比べて速くならなかった（2026/12/01、perf-bench の C）ので、前のまま */
  HD.classList.toggle('sc',scrY()>4);
}
/* 使う画面でだけ読む部品（tools/build.mjs が src/js/lazy.json から作る chunk）。1回だけ読む。読めなければ知らせて、もう一度押せるようにする */
const LAZY_P={};
function lazyLoad(name){
  const map=typeof LAZY_CHUNKS!=='undefined'?LAZY_CHUNKS:{};if(!map[name])return Promise.resolve();
  return LAZY_P[name]||(LAZY_P[name]=new Promise((res,rej)=>{const s=document.createElement('script');s.src=map[name];s.onload=()=>res();
    s.onerror=()=>{delete LAZY_P[name];s.remove();rej(new Error('この画面の部品を読み込めませんでした。通信を確かめて、もう一度開いてください。'))};document.head.append(s)}));
}
function lazyRun(name,f){const here=cur;
  if(typeof LAZY_CHUNKS!=='undefined'&&LAZY_CHUNKS[name]&&!LAZY_P[name])V.innerHTML='<p class="empty">読み込み中…</p>';
  lazyLoad(name).then(()=>{if(cur===here)f()}).catch(e=>{if(cur===here)V.innerHTML=`<div class="bnote" style="margin:16px">${esc(e.message)}<div class="btns"><button class="btn btn-s" id="lazy-re">もう一度</button></div></div>`;const b=document.getElementById('lazy-re');if(b)b.onclick=()=>route()})}
function onPop(){
  const h=location.hash;if(h===cur)return;
  scrollMem[cur]=scrY();cur=h;depth=Math.max(0,depth-1);
  transit('back',scrollMem[h]||0);
}
addEventListener('popstate',onPop);
addEventListener('hashchange',onPop);

