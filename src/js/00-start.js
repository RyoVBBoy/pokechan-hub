
/* スクロールはページ全体ではなく body の中で行う（iPhone の Safari でアドレスバーが縮んで、下のメニューがずれないように）。
   window.scrollY / scrollTo の代わりに scrY() / scrTo() を使う */
/* 2026/12/01：iOS のステータスバー（時計のあたり）をタップしたときの「一番上へ」は、ページそのもの（ルート）のスクロールにしか効かない。
   iPhone・iPad（iOS の WebKit）では、ページそのものでスクロールする（html.rs）。Android・パソコンは今までどおり body の中。
   ・ホーム画面から開いたとき：いつも（アドレスバーがないので、上の理由が当てはまらない）
   ・Safari のタブ：RS_SAFARI_TAB が true のとき（いまは true。アドレスバーが縮むと下のメニューの位置が変わるので、iPhone の実機で確かめてから true にした）
   切りかえ：アドレスに ?rootscroll=1 / ?rootscroll=0 を付けて開くと、その端末で必ずルート／必ず body（localStorage pcrootscroll に覚える。?rootscroll=auto で元に戻す）。
   スクロールの合図は SCROLL_EV で受ける（ページそのもののスクロールは html ではなく window に届くため） */
const RS_SAFARI_TAB=true;  /* 2026/12/01 依頼主が iPhone の Safari のタブで確かめて「問題なし」 */
const IOS_WK=/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const ROOT_SCROLL=(()=>{let f=null;
  try{const m=/[?&]rootscroll=(1|0|auto)\b/.exec(location.search);
    if(m){if(m[1]==='auto')localStorage.removeItem('pcrootscroll');else localStorage.setItem('pcrootscroll',m[1]);
      history.replaceState(history.state,'',location.pathname+location.search.replace(/([?&])rootscroll=(1|0|auto)\b&?/,'$1').replace(/[?&]$/,'')+location.hash)}}catch(e){}
  try{f=localStorage.getItem('pcrootscroll')}catch(e){}
  if(f==='1')return true;if(f==='0')return false;
  if(!IOS_WK)return false;
  return RS_SAFARI_TAB||navigator.standalone===true||!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)})();
if(ROOT_SCROLL)document.documentElement.classList.add('rs');
const SCROLLER=ROOT_SCROLL?(document.scrollingElement||document.documentElement):document.body;
const SCROLL_EV=ROOT_SCROLL?window:document.body;
const scrY=()=>SCROLLER.scrollTop;
/* ルートのとき：
   ・戻る・進むのスクロール位置はルーター（06-router.js の scrollMem）が決める。ブラウザが先に位置を戻すと、前の画面の位置を覚えまちがえるため
   ・画面を止めている間（設定の画面など＝html が overflow:hidden）に、キーボードなどでページが動いても、外したら元の位置に戻す（同じ画面のままのときだけ） */
if(ROOT_SCROLL){try{history.scrollRestoration='manual'}catch(e){}
  let lockY=null,lockH='';
  const rsLock=()=>{const on=getComputedStyle(document.documentElement).overflowY==='hidden';
    if(on&&lockY===null){lockY=SCROLLER.scrollTop;lockH=location.hash}
    else if(!on&&lockY!==null){const y=lockY;lockY=null;if(location.hash===lockH&&Math.abs(SCROLLER.scrollTop-y)>1)SCROLLER.scrollTo(0,y)}};
  const rsObs=()=>new MutationObserver(rsLock).observe(document.body,{attributes:true,attributeFilter:['class','style']});
  if(document.body)rsObs();else document.addEventListener('DOMContentLoaded',rsObs)}
const scrTo=(a,b)=>typeof a==='object'?SCROLLER.scrollTo(a):SCROLLER.scrollTo(a||0,b||0);

/* iPhone の Safari は「拡大しない」設定を無視するので、2本指でのズームとダブルタップのズームをここで止める（2026/11/03） */
/* ページの拡大（2026/12/01 監査・依頼主の決定「元に戻せる形で用意、iPhone で確かめてから採用」）：
   ZOOM_OK のときだけ、viewport の制限・2本指の止め・html/body の touch-action を外し、ブラウザの拡大を使えるようにする（WCAG 1.4.4・1.4.10）。
   はじめはオフ（いままでどおり）。?zoom=1／0 を付けて開くか、設定の「文字サイズ」の切りかえで、この端末に覚える（localStorage pczoom）。
   画像を大きく見る画面（twViewer）は自分の拡大のまま（画像は touch-action:none）。全員に使うときは ZOOM_DEFAULT を true に */
const ZOOM_DEFAULT=false;
const ZOOM_OK=(()=>{try{const q=new URLSearchParams(location.search).get('zoom');
  if(q==='1'||q==='0'){localStorage.setItem('pczoom',q==='1'?'on':'off');const u=new URL(location.href);u.searchParams.delete('zoom');history.replaceState(null,'',u.pathname+u.search+u.hash)}
  const v=localStorage.getItem('pczoom');return v==='on'?true:v==='off'?false:ZOOM_DEFAULT}catch(e){return ZOOM_DEFAULT}})();
function zoomApply(on){
  const m=document.querySelector('meta[name=viewport]');
  if(m)m.setAttribute('content',on?'width=device-width, initial-scale=1.0, viewport-fit=cover':'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover');
  document.documentElement.classList.toggle('zoom-ok',!!on);
}
if(ZOOM_OK)zoomApply(true);
['gesturestart','gesturechange'].forEach(t=>document.addEventListener(t,e=>{if(!document.documentElement.classList.contains('zoom-ok'))e.preventDefault()},{passive:false}));
