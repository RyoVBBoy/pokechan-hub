
/* スクロールはページ全体ではなく body の中で行う（iPhone の Safari でアドレスバーが縮んで、下のメニューがずれないように）。
   window.scrollY / scrollTo の代わりに scrY() / scrTo() を使う */
/* 2026/12/01：iOS のステータスバー（時計のあたり）をタップしたときの「一番上へ」は、ページそのもののスクロールにしか効かない。
   ホーム画面から開いたとき（アドレスバーがないので、上の理由が当てはまらない）は、ページそのものでスクロールする（html.rs）。
   localStorage pcrootscroll＝'1' で必ずページそのもの、'0' で必ず body の中（確かめる用・戻す用）。
   スクロールの合図は SCROLL_EV で受ける（ページそのもののスクロールは html ではなく window に届くため） */
const ROOT_SCROLL=(()=>{let f=null;try{f=localStorage.getItem('pcrootscroll')}catch(e){}
  if(f==='1')return true;if(f==='0')return false;
  return navigator.standalone===true||!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches)})();
if(ROOT_SCROLL)document.documentElement.classList.add('rs');
const SCROLLER=ROOT_SCROLL?(document.scrollingElement||document.documentElement):document.body;
const SCROLL_EV=ROOT_SCROLL?window:document.body;
const scrY=()=>SCROLLER.scrollTop;
const scrTo=(a,b)=>typeof a==='object'?SCROLLER.scrollTo(a):SCROLLER.scrollTo(a||0,b||0);

/* iPhone の Safari は「拡大しない」設定を無視するので、2本指でのズームとダブルタップのズームをここで止める（2026/11/03） */
['gesturestart','gesturechange'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
