/* ===================== 利用の定着（週ごとのコホート）の計測 — 既定で無効（2026/12/04 事業の基盤） =====================
   有効になるのは、config/public.json の analytics.retention が true で、かつサーバーの RETENTION_ENABLED='1' のときだけ。
   利用者を見分ける番号・クッキーは使わない。端末の中（localStorage pcrt）に「はじめて来た週の月曜日の日付」と「最後に数えた週」だけを置き、
   サーバーには {c:'はじめて来た週の月曜（日本時間）', w:何週目} を、その端末で1週に1回だけ送る（同じ週に来た人はみな同じ値）。
   はじめて主な機能を使ったときは {a:同じ週, w:何週目} を1回だけ（定着の前の「使い始め」＝アクティベーション）。
   限界：端末・ブラウザごとの数（同じ人の2台は2人）。端末の記録を消すと新しい人に見える。iPhone の Safari は、7日以上サイトを開かないと
   端末の記録を消すことがあるため、長い期間の定着は少なめに出る。*/
const RT_CORE=['calc_done','dex_find','diag_done','assist_done','pair_done','kd_done','import_ok','replay_ok','oppread_ok'];
const RT_MAXW=12;
function rtOn(){try{return !!(window.PC_CONFIG&&window.PC_CONFIG.analytics&&window.PC_CONFIG.analytics.retention===true)}catch(e){return false}}
/* 日本時間のその週の月曜日（YYYY-MM-DD） */
function rtWeek(ms){const d=new Date(ms+9*36e5);const wd=(d.getUTCDay()+6)%7;return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()-wd)).toISOString().slice(0,10)}
const rtWeeks=(c,w)=>Math.round((Date.parse(w+'T00:00:00Z')-Date.parse(c+'T00:00:00Z'))/(7*864e5));
/* 送る中身を決める（純粋な関数：st＝端末の記録、戻り値＝{st:新しい記録, send:[送るもの]}） */
function rtStep(st,now,kind){
  st=st&&typeof st==='object'&&/^\d{4}-\d{2}-\d{2}$/.test(st.c||'')?{...st}:null;
  const wk=rtWeek(now),send=[];
  if(!st)st={c:wk,s:null,a:0};
  let w=rtWeeks(st.c,wk);
  if(!(w>=0)){st={c:wk,s:null,a:0};w=0}           /* 時計が戻った・おかしな記録は、はじめからにする */
  if(w>RT_MAXW)return{st,send};                    /* 13週より前の人は数えない（表は12週目まで） */
  if(kind==='visit'&&st.s!==wk){st.s=wk;send.push({c:st.c,w})}
  if(kind==='core'&&!st.a){st.a=1;send.push({a:st.c,w})}
  return{st,send};
}
/* 止める合図（Global Privacy Control・Do Not Track）が出ている端末は、記録も送信もしない（2026/12/04 事業の点検） */
function rtOptOut(){try{return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1'}catch(e){return false}}
function rtRun(kind){
  let st=null;try{st=JSON.parse(localStorage.getItem('pcrt')||'null')}catch(e){}
  const r=rtStep(st,Date.now(),kind);
  try{localStorage.setItem('pcrt',JSON.stringify(r.st))}catch(e){return []}
  if(navigator.webdriver||/^file:|\/\/(localhost|127\.)/.test(location.href)||typeof COMM_API==='undefined'||!COMM_API)return r.send;
  r.send.forEach(b=>navigator.sendBeacon(COMM_API+'/api/hit',new Blob([JSON.stringify(b)],{type:'text/plain'})));
  return r.send;
}
/* 同じ端末の2つのタブが同時に開いても1回だけ送るよう、使えるブラウザでは Web Locks で読む→書く→送るを1つずつにする */
function rtTick(kind){
  try{
    if(!rtOn()||rtOptOut())return [];
    if(navigator.locks&&navigator.locks.request){navigator.locks.request('pcrt',()=>{try{rtRun(kind)}catch(e){}});return []}
    return rtRun(kind);
  }catch(e){return []}
}
/* 訪問ごとに1回（このタブの最初の画面だけ）。印 pcrtv は、有効で・止める合図がないときだけ書く
   （2026/12/04 本番の確認：前は無効でも hitSend が印を書いていた。送信はしていなかった） */
function rtVisit(){
  try{
    if(!rtOn()||rtOptOut())return false;
    if(sessionStorage.getItem('pcrtv'))return false;
    sessionStorage.setItem('pcrtv','1');rtTick('visit');return true;
  }catch(e){return false}
}
