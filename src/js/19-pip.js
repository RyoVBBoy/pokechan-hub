/* ===================== PiP（ピクチャ・イン・ピクチャ）で早見カード ===================== */
/* カードを canvas に描き、動画にして端末の PiP 機能で画面に浮かべます。
   PiP の中は操作できないため、再生／一時停止でカードを切り替えます。
   mode：'battle'＝選出アシスト（バトル中に見る）、'build'＝育成画面（ゲームで育成するときに見る）。 */
const PIP={cv:null,vid:null,page:0,pages:[],timer:null,auto:false,icons:{},ready:false,mode:'battle',bidx:0,ball:false};
const PIP_W=600,PIP_H=750;
function pipIcons(){
  if(PIP.ready)return Promise.resolve();
  return Promise.all(T.map(t=>new Promise(res=>{const im=new Image();
    im.onload=()=>{PIP.icons[t]=im;res()};im.onerror=()=>res();
    im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="96" height="96" fill="#fff" style="color:#fff">${TICON[t].replace(/currentColor/g,'#fff')}</svg>`)}))).then(()=>{PIP.ready=true});
}
/* ---- カードの種類と設定 ---- */
const PCARDS=[['plan','選出プラン'],['weak','弱点まとめ'],['speed','素早さ順'],['dmg','ダメージ早見'],['sets','相手の型'],['type','タイプ相性'],['memo','戦術メモ']];
const PIP_NOOPP=['type','memo'];
const PPRESET={jissen:['plan','memo','speed','dmg','sets'],hajime:['weak','type','sets']};
/* 切り替えの間隔（2026/11/27 依頼主：3/4/6/8秒→4/6/8/10秒、10秒が「おすすめ」。はじめは4秒のまま）。
   前に保存した3秒は4秒に移し、ほかの値（4/6/8）はそのまま。一覧にない値ははじめの4秒。 */
const PIP_SECS=[4,6,8,10],PIP_SEC_REC=10,PIP_SEC_DEF=4;
const pipSecFix=v=>{v=+v;return v===3?4:PIP_SECS.includes(v)?v:PIP_SEC_DEF};
PIP.cfg=(()=>{try{const c=JSON.parse(localStorage.getItem('pcpip')||'null');if(c&&Array.isArray(c.cards)&&c.cards.length){const f=pipSecFix(c.sec);if(f!==c.sec){c.sec=f;try{localStorage.setItem('pcpip',JSON.stringify(c))}catch(e){}}return c}}catch(e){}return{cards:[...PPRESET.jissen],sec:PIP_SEC_DEF}})();
const pipSave=()=>{try{localStorage.setItem('pcpip',JSON.stringify(PIP.cfg))}catch(e){}};
/* 間隔のボタン（どの PiP の入口でも同じもの） */
const pipSecHTML=()=>`<div class="mx2" style="margin-bottom:6px">${L('切り替えの間隔','Interval')}</div><div class="pills" style="padding:0 0 12px" id="pip-sec">${PIP_SECS.map(n=>`<button class="pill" data-ps="${n}" aria-pressed="${n===PIP.cfg.sec}">${L(`${n}秒`,`${n}s`)}${n===PIP_SEC_REC?`<small class="pip-rec">${L('おすすめ','Recommended')}</small>`:''}</button>`).join('')}</div>`;
const pipSecClick=e=>{const ps=e.target.closest('[data-ps]');if(!ps)return false;PIP.cfg.sec=pipSecFix(ps.dataset.ps);pipSave();pipSetUI();pipSchedule();return true};
let ITJR=null;const itemJa=k=>{if(!ITJR){ITJR={};Object.entries(ITJ).forEach(([n,v])=>{if(!ITJR[v])ITJR[v]=n})}return ITJR[k]||null};
function pipData(){
  if(PIP.mode==='build')return pipBuildPages();
  const opp=opp6.map(n=>byNo[n]).filter(Boolean);
  let A=null;
  if(team.length>=4&&opp.length){
    try{
      const myNos=team.map(x=>x.no),result=asAnalyze(myNos,opp6,oppPredict(myNos,opp6).w);
      if(!result.none)A=result;
    }catch(e){}
  }
  const pages=[];
  /* 相手をまだ入れていないとき（ツールの PiP から）は、相手がいなくても作れるカード（タイプ相性・パーティの戦術メモ）だけ */
  const cards=opp.length?PIP.cfg.cards:PIP.cfg.cards.filter(c=>PIP_NOOPP.includes(c));
  if(!opp.length){cards.forEach(c=>{if(c==='type')pages.push({kind:'type'});else if(c==='memo')pages.push(...memoPipPages([]))});return pages.length?pages:[{kind:'type'}]}
  PIP.cfg.cards.forEach(c=>{
    if(c==='plan')pages.push({kind:'plan',A,opp});
    else if(c==='weak')pages.push({kind:'sum',opp});
    else if(c==='speed')pages.push({kind:'speed',A,opp});
    else if(c==='dmg')pages.push({kind:'dmg',A,opp});
    else if(c==='type')pages.push({kind:'type'});
    else if(c==='sets')opp.forEach(p=>pages.push({kind:'one',p,j:A?.opNos.indexOf(p.no)??-1,A}));
    else if(c==='memo')pages.push(...memoPipPages(opp));
  });
  return pages.length?pages:[{kind:'sum',opp}];
}
const FF='-apple-system,"Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP",sans-serif';
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function tIcon(g,t,x,y,s){g.fillStyle=COL[t];g.beginPath();g.arc(x+s/2,y+s/2,s/2,0,Math.PI*2);g.fill();const im=PIP.icons[t];if(im)g.drawImage(im,x+s*.2,y+s*.2,s*.6,s*.6)}
function pill(g,txt,x,y,bg,fg,fs){g.font=`800 ${fs}px ${FF}`;const w=g.measureText(txt).width+fs*1.1;rr(g,x,y,w,fs*1.7,fs*.85);g.fillStyle=bg;g.fill();g.fillStyle=fg;g.fillText(txt,x+fs*.55,y+fs*1.22);return w}
function fitTxt(g,t,x,y,max,fs,w){let f=fs;do{g.font=`${w||700} ${f}px ${FF}`;f--}while(g.measureText(t).width>max&&f>12);g.fillText(t,x,y)}
const pct=v=>Math.min(999,Math.round(v));
function pipDraw(){
  const g=PIP.cv.getContext('2d'),pg=PIP.pages[PIP.page]||PIP.pages[0];
  g.fillStyle='#000';g.fillRect(0,0,PIP_W,PIP_H);g.textBaseline='alphabetic';g.textAlign='left';
  const title=t=>{g.fillStyle='#e7e9ea';g.font=`800 36px ${FF}`;g.fillText(t,28,62)};
  const foot=()=>{g.fillStyle='#71767b';g.font=`600 21px ${FF}`;g.textAlign='left';g.fillText(`${PIP.page+1} / ${PIP.pages.length}`,28,PIP_H-24);g.textAlign='right';g.fillText(L(`▶ ${PIP.cfg.sec}秒ごとに次へ　⏸ 固定`,`▶ next every ${PIP.cfg.sec}s　⏸ hold`),PIP_W-28,PIP_H-24);g.textAlign='left'};
  const need=t=>{g.fillStyle='#71767b';g.font=`700 26px ${FF}`;g.fillText(t,28,130)};
  if(!pg){foot();return}
  if(pg.kind==='build'){pipDrawBuild(g,pg);foot();return}
  if(pg.kind==='team'){pipDrawTeam(g,pg);foot();return}
  if(pg.kind==='memo'){memoPipDraw(g,pg);foot();return}
  if(pg.kind==='type'){
    title('タイプ相性　技→ばつぐんの相手');
    const rh=(PIP_H-130)/18;
    T.forEach((a,k)=>{const y=86+k*rh;tIcon(g,a,28,y,rh-6);g.fillStyle='#71767b';g.font=`800 ${rh*.5}px ${FF}`;g.fillText('→',28+rh+2,y+rh*.62);
      let x=28+rh+34;T.filter(d=>mult(a,[d])>=2).forEach(d=>{tIcon(g,d,x,y+2,rh-10);x+=rh-4});
      if(!T.some(d=>mult(a,[d])>=2)){g.fillStyle='#5b6167';g.font=`600 ${rh*.45}px ${FF}`;g.fillText('なし',x,y+rh*.62)}});
    foot();return;
  }
  if(pg.kind!=='one'&&(!pg.opp||!pg.opp.length)){title('相手を入れてください');foot();return}
  if(pg.kind==='sum'){
    title('相手の6匹　弱点まとめ');
    const rowH=Math.min(104,(PIP_H-150)/pg.opp.length);
    pg.opp.forEach((p,j)=>{const y=96+j*rowH;
      g.strokeStyle='#2f3336';g.lineWidth=2;g.beginPath();g.moveTo(20,y+rowH-6);g.lineTo(PIP_W-20,y+rowH-6);g.stroke();
      p.t.forEach((t,k)=>tIcon(g,t,28+k*34,y+6,30));
      g.fillStyle='#e7e9ea';g.font=`800 30px ${FF}`;g.fillText(p.n,100,y+32);
      g.textAlign='right';g.fillStyle='#71767b';g.font=`700 22px ${FF}`;g.fillText(`最速${maxSpe(p)}`,PIP_W-28,y+30);g.textAlign='left';
      const wk=defTable(p.t).filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]);let x=28;
      wk.forEach(([t,m])=>{if(x>PIP_W-110)return;x+=pill(g,`${t}${m>=4?'×4':''}`,x,y+44,m>=4?'#f4212e':COL[t],m>=4?'#fff':ONC[t],20)+8});
      if(!wk.length){g.fillStyle='#71767b';g.font=`600 20px ${FF}`;g.fillText('弱点なし',28,y+70)}});
    foot();return;
  }
  if(pg.kind==='plan'){
    title('選出プラン');const A=pg.A;
    if(!A){need('編成でパーティ（4匹以上）を登録すると表示されます');foot();return}
    const row=(i,tag,y,col)=>{const m=A.M[i];
      pill(g,tag,28,y,col,'#fff',22);m.p.t.forEach((t,k)=>tIcon(g,t,110+k*34,y+2,30));
      g.fillStyle='#e7e9ea';g.font=`800 32px ${FF}`;g.fillText(m.p.n,184,y+30);
      const hits=A.O.map((o,j)=>({o,d:A.D[i][j],min:asMinDealt(A,i,j),tie:A.weatherTies?.[i]?.[j]})).filter(x=>x.min>=50).sort((a,b)=>b.min-a.min);
      g.fillStyle='#c4c9cc';fitTxt(g,hits.length?`狙い：${hits[0].o.p.n}に${hits[0].tie?`天気で約${asTieDamage(hits[0].tie,'dealt')}`:`${hits[0].d.mv?.n||'攻撃'}で約${pct(hits[0].d.pct)}%`}`:'この型では50%以上削れる相手を確認できません',28,y+72,PIP_W-56,23,600)};
    g.fillStyle='#c4c9cc';fitTxt(g,[asMegaLabel(A.M,A.megaI),A.wx?asWeatherLabel(A.wx):''].filter(Boolean).join('／'),28,112,PIP_W-56,23,600);
    let y=134;A.lead.forEach(i=>{row(i,'先発',y,'#1d9bf0');y+=112});
    g.strokeStyle='#2f3336';g.lineWidth=2;g.beginPath();g.moveTo(20,y-12);g.lineTo(PIP_W-20,y-12);g.stroke();y+=8;
    A.back.forEach(i=>{row(i,'控え',y,'#536471');y+=112});
    foot();return;
  }
  if(pg.kind==='speed'){
    title('素早さ順（相手は最速想定）');const A=pg.A;const L=[];
    if(A)A.best.forEach(i=>L.push({n:A.M[i].p.n,t:A.M[i].p.t,v:A.M[i].st[5],me:1}));
    pg.opp.forEach(p=>{const v=maxSpe(p),d=LIVE.csv[p.no];const sc=d&&d.it.find(([n,pc])=>nrm(n)==='choicescarf'&&pc>=15);L.push({n:p.n,t:p.t,v,me:0,sc:sc?Math.floor(v*1.5):0})});
    L.sort((a,b)=>b.v-a.v);const rh=Math.min(56,(PIP_H-150)/L.length);
    L.forEach((e,k)=>{const y=86+k*rh;rr(g,20,y,PIP_W-40,rh-6,10);g.fillStyle=e.me?'rgba(29,155,240,.18)':'rgba(244,33,46,.12)';g.fill();
      g.fillStyle=e.me?'#1d9bf0':'#f4212e';g.font=`800 ${rh*.42}px ${FF}`;g.fillText(e.me?'自分':'相手',32,y+rh*.6);
      e.t.forEach((t,q)=>tIcon(g,t,100+q*(rh-14),y+5,rh-16));
      g.fillStyle='#e7e9ea';g.font=`800 ${rh*.48}px ${FF}`;g.fillText(e.n,100+2*(rh-14)+10,y+rh*.62);
      g.textAlign='right';g.font=`800 ${rh*.5}px Inter,${FF}`;g.fillText(String(e.v),PIP_W-36,y+rh*.64);
      if(e.sc){g.fillStyle='#ffd400';g.font=`700 ${rh*.34}px ${FF}`;g.fillText(`スカーフ${e.sc}`,PIP_W-110,y+rh*.62)}g.textAlign='left'});
    if(!A){g.fillStyle='#71767b';g.font=`600 20px ${FF}`;g.fillText('パーティを登録すると自分も並びます',28,PIP_H-60)}
    foot();return;
  }
  if(pg.kind==='dmg'){
    title('ダメージ早見（自分→相手）');const A=pg.A;
    if(!A){need('編成でパーティ（4匹以上）を登録すると表示されます');foot();return}
    const rows=A.best,cw=(PIP_W-170)/A.O.length,top=96;
    A.O.forEach((o,j)=>{const x=150+j*cw;tIcon(g,o.p.t[0],x+cw/2-17,top,34);g.fillStyle='#c4c9cc';g.textAlign='center';fitTxt(g,o.p.n.slice(0,4),x+cw/2,top+62,cw-4,18,700);g.textAlign='left'});
    const rh=Math.min(120,(PIP_H-top-150)/rows.length);
    rows.forEach((i,k)=>{const y=top+84+k*rh;g.fillStyle='#e7e9ea';fitTxt(g,A.M[i].p.n,28,y+rh*.55,118,26,800);
      A.O.forEach((o,j)=>{const d=A.D[i][j],tie=A.weatherTies?.[i]?.[j],x=150+j*cw,p=asMinDealt(A,i,j),lab=tie?'天気で変動':d.mv?asWithWeather(A.wx,()=>withWx(A.M[i],o,()=>koShort(koInfo(dmgRolls(A.M[i],d.mv,o,{}),o.max)))):'—';
        rr(g,x+3,y+4,cw-6,rh-10,12);g.fillStyle=p>=100?'#00ba7c':p>=50?'rgba(0,186,124,.4)':p>=34?'rgba(0,186,124,.16)':'#16181c';g.fill();
        g.fillStyle=p>=50?'#fff':'#8b98a5';g.textAlign='center';g.font=`800 ${Math.min(30,cw*.38)}px ${FF}`;g.fillText(lab,x+cw/2,y+rh*.5);
        g.font=`600 ${Math.min(17,cw*.24)}px Inter,${FF}`;g.fillText(tie?asTieDamage(tie,'dealt'):p?pct(p)+'%':'',x+cw/2,y+rh*.5+22);g.textAlign='left'})});
    g.fillStyle='#71767b';g.font=`600 19px ${FF}`;g.fillText('確1＝確定1発、乱1＝乱数1発（乱数16段階で計算）',28,PIP_H-62);
    foot();return;
  }
  /* 相手の型（1匹ずつ） */
  const A=pg.A,p=A?.O[pg.j]?.p||pg.p;
  p.t.forEach((t,k)=>tIcon(g,t,28+k*58,30,52));
  g.fillStyle='#e7e9ea';fitTxt(g,p.n,28+p.t.length*58+10,74,PIP_W-60-p.t.length*58,50,800);
  g.fillStyle='#71767b';g.font=`700 24px ${FF}`;g.fillText(`${p.t.join('・')}　素早さ ${p.s[5]}（最速${maxSpe(p)}）`,28,124);
  const tb=defTable(p.t);let y=158;
  const lineOf=(lab,arr,col)=>{g.fillStyle=col;g.font=`800 24px ${FF}`;g.fillText(lab,28,y+26);let x=130,yy=y;
    if(!arr.length){g.fillStyle='#71767b';g.font=`600 22px ${FF}`;g.fillText('なし',x,y+26)}
    arr.forEach(([t,m])=>{const s=`${t}${m>=4?'×4':m===.25?'×¼':''}`;g.font=`800 22px ${FF}`;const w=g.measureText(s).width+24;if(x+w>PIP_W-24){x=130;yy+=44}x+=pill(g,s,x,yy,m>=4?'#f4212e':COL[t],m>=4?'#fff':ONC[t],22)+8});
    y=yy+52};
  lineOf('弱点',tb.filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]),'#ff7a00');
  const imm=tb.filter(x=>x[1]===0);if(imm.length)lineOf('無効',imm,'#8b98a5');
  const d=LIVE.csv[pg.p.no];
  if(d){
    const mvn=d.mv.map(([n,pc])=>{const id=MVKA[nrm(n)];return id&&mName(id)?[mName(id),pc]:null}).filter(Boolean).slice(0,4);
    const its=d.it.map(([n,pc])=>[itemJa(nrm(n))||n,pc]).slice(0,2),abs=d.ab.map(([n,pc])=>[ABN[ABK[nrm(n)]]||n,pc]).slice(0,1);
    g.fillStyle='#e7e9ea';g.font=`800 24px ${FF}`;g.fillText('よく使われる型',28,y+26);y+=36;g.fillStyle='#c4c9cc';
    fitTxt(g,mvn.map(([n,pc])=>`${n}${Math.round(pc)}%`).join('・'),28,y+24,PIP_W-56,22,600);y+=36;
    fitTxt(g,`持ち物 ${its.map(([n,pc])=>`${n}${Math.round(pc)}%`).join('・')}　特性 ${abs.map(([n])=>n).join('')}`,28,y+24,PIP_W-56,22,600);y+=48;
  }
  if(A&&pg.j>=0){
    const j=pg.j,best=A.best.map(i=>({i,d:A.D[i][j],min:asMinDealt(A,i,j),tie:A.weatherTies?.[i]?.[j]})).sort((a,b)=>b.min-a.min)[0];
    const thr=asThreats(A).find(x=>x.j===j)?.hits[0];
    g.fillStyle='#00ba7c';g.font=`800 24px ${FF}`;g.fillText('攻める',28,y+26);
    g.fillStyle='#e7e9ea';fitTxt(g,best&&best.d.mv?`${A.M[best.i].p.n}の${best.tie?`（天気で約${asTieDamage(best.tie,'dealt')}）`:`${best.d.mv.n}（約${pct(best.d.pct)}%）`}`:'—',130,y+26,PIP_W-158,24);y+=46;
    g.fillStyle='#f4212e';g.font=`800 24px ${FF}`;g.fillText('警戒',28,y+26);
    g.fillStyle='#e7e9ea';fitTxt(g,thr&&thr.r.mv?`${thr.r.mv.n}で${A.M[thr.i].p.n}に約${pct(thr.r.pct)}%${thr.weather?`（${thr.weather}）`:''}`:'—',130,y+26,PIP_W-158,24);
  }
  foot();
}
function pipGo(d){PIP.page=(PIP.page+d+PIP.pages.length)%PIP.pages.length;pipDraw()}
/* ---- 動画ファイル（MP4）を作って、端末標準の PiP で表示 ----
   カード1枚＝選んだ間隔（4/6/8/10秒）の動画を作り、ループ再生します。再生中は自動で次のカードへ、一時停止でそのカードに止まります。
   JavaScriptが止められても（ゲーム中でも）動画の機能だけで動きます。 */
const PIP_CFG={mux:'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.1/build/mp4-muxer.js'};
if(window.__PIP_CFG)Object.assign(PIP_CFG,window.__PIP_CFG);
const SEG_=()=>pipSecFix(PIP.cfg.sec);
PIP.state='idle';
function pipSetUI(){
  document.querySelectorAll('[data-ps]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.ps===PIP.cfg.sec));
  const pc=document.getElementById('pip-cards');if(!pc)return;const a=PIP.cfg.cards;
  const noOpp=keyOf(cur)==='pip'&&!opp6.length;
  pc.innerHTML=PCARDS.map(([k,l])=>{const i=a.indexOf(k),off=noOpp&&!PIP_NOOPP.includes(k);return `<button class="pill${off?' pill-off':''}" data-pc="${k}" aria-pressed="${i>=0}"${off?' title="相手を入れると表示されます"':''}>${i>=0?`<b class="pn">${i+1}</b>`:''}${l}</button>`}).join('');
  document.querySelectorAll('[data-pp]').forEach(b=>b.setAttribute('aria-pressed',JSON.stringify(PPRESET[b.dataset.pp])===JSON.stringify(a)));
}
function pipUI(){
  pipSetUI();
  const b=document.getElementById(PIP.mode==='build'?'ed-pip':'as-pip'),m=document.getElementById('pip-msg');if(!b)return;
  b.disabled=PIP.state!=='ready';
  b.textContent=PIP.state==='building'?L('カードを準備中…','Preparing cards…'):PIP.state==='fail'?L('この端末では作れませんでした','Not supported on this device'):L('PiPで表示','Show in PiP');
  if(m&&PIP.state==='fail')m.textContent='動画を作れませんでした：'+(PIP.err||'')+'。iOS 16.4以降のSafari、またはパソコンのChromeでお試しください。';
}
async function pipEncodeWC(g=PIP.gen){
  if(!window.VideoEncoder||!window.VideoFrame)throw new Error('VideoEncoder非対応');
  if(!window.Mp4Muxer)await loadScript(PIP_CFG.mux);
  const W=PIP_W,H=PIP_H,fps=2;let pick=null;
  for(const c of [{codec:'avc1.42001f',m:'avc'},{codec:'avc1.4d0028',m:'avc'},{codec:'vp09.00.10.08',m:'vp9'}]){
    try{const r=await VideoEncoder.isConfigSupported({codec:c.codec,width:W,height:H,bitrate:800000,framerate:fps});if(r.supported){pick=c;break}}catch(e){}}
  if(!pick)throw new Error('対応する動画形式なし');
  const muxer=new Mp4Muxer.Muxer({target:new Mp4Muxer.ArrayBufferTarget(),video:{codec:pick.m,width:W,height:H},fastStart:'in-memory'});
  let err=null;const enc=new VideoEncoder({output:(ch,meta)=>muxer.addVideoChunk(ch,meta),error:e=>{err=e}});
  enc.configure({codec:pick.codec,width:W,height:H,bitrate:800000,framerate:fps});
  const per=SEG_()*fps,dt=1e6/fps;
  for(let k=0;k<PIP.pages.length;k++){pipStaleCheck(g);PIP.page=k;pipDraw();
    for(let f=0;f<per;f++){const fr=new VideoFrame(PIP.cv,{timestamp:Math.round((k*per+f)*dt),duration:Math.round(dt)});enc.encode(fr,{keyFrame:f===0});fr.close()}}
  await enc.flush();if(err)throw err;muxer.finalize();
  return{blob:new Blob([muxer.target.buffer],{type:'video/mp4'}),rate:1};
}
async function pipEncodeRec(g=PIP.gen){
  if(!window.MediaRecorder||!PIP.cv.captureStream)throw new Error('録画非対応');
  const type=['video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));if(!type)throw new Error('録画形式なし');
  const st=PIP.cv.captureStream(10),rec=new MediaRecorder(st,{mimeType:type}),chunks=[];
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
  const done=new Promise(r=>rec.onstop=r);rec.start(200);
  try{for(let k=0;k<PIP.pages.length;k++){pipStaleCheck(g);PIP.page=k;for(let i=0;i<10;i++){pipDraw();await new Promise(r=>setTimeout(r,100))}}}
  finally{rec.stop();await done;st.getTracks().forEach(t=>t.stop())}
  return{blob:new Blob(chunks,{type:type.split(';')[0]}),rate:1/SEG_()};
}
/* iPhone・iPad のホーム画面から開いたとき（G09・T51）：WebKit の不具合（https://bugs.webkit.org/show_bug.cgi?id=303885、2026/12/02 に確かめた時点で未解決＝NEW）で、
   requestPictureInPicture() が失敗するのに pictureInPictureEnabled は true と答える。試すのは止めないが、前もって理由と代わり（Safari のタブで開く・下の動画をそのまま再生）を書く */
const PIP_IOS_PWA=(()=>{try{return IOS_WK&&(navigator.standalone===true||!!(window.matchMedia&&matchMedia('(display-mode: standalone)').matches))}catch(e){return false}})();
const PIP_IOS_PWA_TXT=()=>L('ホーム画面から開いた iPhone・iPad では、iOS の不具合で PiP が開かないことがあります（2026年12月時点で Apple 側で未解決）。開かないときは、Safari のタブでこのサイトを開いて使うか、下の動画をそのまま再生してください。','On iPhone/iPad Home Screen apps, PiP may not open because of an iOS bug (unresolved as of Dec 2026). Open this site in a Safari tab, or play the video below.');
let pipT=null;
/* 作り直しの世代（G09・T49）：新しい作り直しが始まったら、古い作り直しは途中で止め、結果も書かない */
const pipStaleCheck=g=>{if(g!==PIP.gen)throw Object.assign(new Error('stale'),{stale:true})};
const PIP_LOAD_MS=8000;
function pipSchedule(){clearTimeout(pipT);pipT=setTimeout(pipBuild,500)}
function pipBattleKey(){
  const ns=[...opp6,...team.map(x=>x.no)];
  const top=topReady()?[TOPT.at,TOPT.n]:null;
  return JSON.stringify([FMT,opp6,team.map(x=>[x.no,x.axis,x.set]),ns.map(n=>LIVE.csv[n]),top,PIP.cfg]);
}
async function pipBuild(){
  if(PIP.mode==='battle'&&!opp6.length&&keyOf(cur)!=='pip')return;
  const sig=PIP.mode==='build'?JSON.stringify(['build',PIP.bidx,PIP.ball,team,PIP.cfg.sec]):pipBattleKey();
  if(PIP.sig===sig&&(PIP.state==='ready'||PIP.state==='building'))return;
  /* 世代を進め、前の作り直しが終わるまで待つ（同じキャンバス・ページ番号を2つの作り直しで取り合わない）。待っている間にもっと新しいものが来たら、これはやめる */
  const g=PIP.gen=(PIP.gen||0)+1,prev=PIP.lock;
  PIP.sig=sig;PIP.state='building';PIP.err='';pipUI();
  let release;PIP.lock=new Promise(r=>release=r);
  try{
    if(prev)await prev;
    pipStaleCheck(g);
    await pipIcons();pipStaleCheck(g);PIP.pages=pipData();
    if(!PIP.cv){PIP.cv=document.createElement('canvas');PIP.cv.width=PIP_W;PIP.cv.height=PIP_H}
    let r=null;try{r=await pipEncodeWC(g)}catch(e){if(e.stale)throw e;PIP.err=e.message||String(e)}
    if(!r)r=await pipEncodeRec(g);
    pipStaleCheck(g);
    if(PIP.url)URL.revokeObjectURL(PIP.url);PIP.url=URL.createObjectURL(r.blob);
    if(!PIP.vid){const v=document.createElement('video');v.muted=true;v.loop=true;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');v.controls=true;v.preload='auto';v.className='pipv';PIP.vid=v}
    const v=PIP.vid;v.src=PIP.url;v.defaultPlaybackRate=r.rate;v.playbackRate=r.rate;
    /* 準備ができたかは、動画の合図（loadedmetadata）で確かめる。前は3秒たてば合図がなくても「準備できました」にしていた（G09・T50）。
       エラー・時間切れは失敗として出す */
    const ok=await new Promise(res=>{if(v.readyState>=1)return res(true);
      const t=setTimeout(()=>res(false),PIP_LOAD_MS);
      v.onloadedmetadata=()=>{clearTimeout(t);res(true)};v.onerror=()=>{clearTimeout(t);res(false)}});
    pipStaleCheck(g);
    if(!ok)throw new Error(L('動画を読み込めませんでした（この端末で再生できる形式ではないか、時間がかかりすぎました）','The video could not be loaded'));
    v.playbackRate=r.rate;PIP.rate=r.rate;PIP.path=r.rate===1?'wc':'rec';
    const box=document.getElementById('pip-box');if(box&&!box.contains(v)){box.innerHTML='';box.appendChild(v)}
    PIP.state='ready';
  }catch(e){
    if(e&&e.stale)return;   /* 新しい作り直しが状態を書く */
    if(g===PIP.gen){PIP.state='fail';PIP.err=e.message||String(e);PIP.sig=''}
  }finally{release()}
  if(g===PIP.gen)pipUI();
}
/* ボタンを押した瞬間に PiP を頼む（待ち時間を挟むとiPhoneが許可しないため） */
function pipStart(){
  const msg=t=>{const el=document.getElementById('pip-msg');if(el)el.textContent=t};
  if(PIP.state!=='ready'){pipBuild();return}
  const v=PIP.vid;
  /* 2026/12/01 監査：前は頼んだだけで「PiPで表示中です」と出していた（iPhone の webkitSetPresentationMode は失敗しても何も言わない）。
     いまは端末の合図（enterpictureinpicture・webkitpresentationmodechanged）で開いた・閉じたを確かめてから書く。PIP.on＝いま開いているか */
  const onMsg=()=>msg(L(`PiPで表示中です。再生中は${SEG_()}秒ごとに次のカード、一時停止でそのカードに止まります。ホームやゲームに切り替えても残ります。`,`Showing in PiP. While playing it moves to the next card every ${SEG_()}s; pause to hold a card. It stays when you switch to the game.`));
  if(!v.__pipL){v.__pipL=1;
    const set=on=>{if(PIP.on===on)return;PIP.on=on;if(on)onMsg();else msg(L('PiPを閉じました。もう一度「PiPで表示」を押すと開きます。','PiP closed. Press the button again to reopen it.'))};
    v.addEventListener('enterpictureinpicture',()=>set(true));v.addEventListener('leavepictureinpicture',()=>set(false));
    v.addEventListener('webkitpresentationmodechanged',()=>set(v.webkitPresentationMode==='picture-in-picture'))}
  const p=v.play();if(p&&p.catch)p.catch(()=>{});
  const failMsg=e=>msg(L('PiPを開けませんでした（','Could not open PiP (')+(e&&(e.name||e.message)||e||'')+L('）。下の動画の右上にある「PiP」アイコンを押して開いてください。','). Use the PiP icon on the video below.')+(PIP_IOS_PWA?' '+PIP_IOS_PWA_TXT():''));
  /* 合図が来なければ、開いたと書かない */
  const verify=()=>setTimeout(()=>{if(!PIP.on&&!(document.pictureInPictureElement===v)&&v.webkitPresentationMode!=='picture-in-picture')msg(L('PiPが開いたか確かめられませんでした。開いていなければ、下の動画の右上にある「PiP」アイコンを押してください。','Could not confirm that PiP opened. If it did not, use the PiP icon on the video below.'))},1500);
  try{
    msg(L('PiPを開いています…','Opening PiP…'));
    if(v.webkitSupportsPresentationMode&&v.webkitSupportsPresentationMode('picture-in-picture')&&!v.requestPictureInPicture){v.webkitSetPresentationMode('picture-in-picture');verify();return}
    if(v.requestPictureInPicture){v.requestPictureInPicture().then(()=>{PIP.on=true;onMsg()}).catch(e=>{
      if(v.webkitSupportsPresentationMode&&v.webkitSupportsPresentationMode('picture-in-picture')){try{v.webkitSetPresentationMode('picture-in-picture');verify();return}catch(_){}}
      failMsg(e)});return}
    msg(L('このブラウザはPiPに対応していません。下の動画を再生して使ってください。','This browser does not support PiP. Play the video below instead.'));
  }catch(e){failMsg(e)}
}



/* ---- 育成カード（育成画面から。ゲームの育成画面で見ながら入力する用） ---- */
function pipMember(i){
  const x=team[i],p=x&&byNo[x.no];if(!p)return null;
  const auto=!(x.set&&x.set.sp),s=auto?setToSaved(p,mySetFor(p.no)):x.set;
  return{p,s,auto,st:calcStats(p,s.sp,s.up,s.dn)};
}
function pipBuildPages(){
  const idx=team[PIP.bidx]?PIP.bidx:0,order=[idx,...team.map((_,i)=>i).filter(i=>i!==idx)];
  const list=(PIP.ball?order:[idx]).map(i=>({kind:'build',m:pipMember(i),i})).filter(x=>x.m);
  if(PIP.ball&&list.length>1)list.push({kind:'team',ms:order.map(pipMember).filter(Boolean)});
  return list;
}
const pipAb=s=>s.ab?(ABN[s.ab.k]||s.ab.n||''):'';
const pipIt=s=>s.it?(ITEMN[s.it.k]||s.it.n||''):L('なし','None');
const pipMv=m=>m?(mName(m.id)||m.n||''):'';
const pipNat=s=>s.up>0&&s.dn>0?`${(NATS.find(n=>n[1]===s.up&&n[2]===s.dn)||[''])[0]}（${SN[s.up]}↑ ${SN[s.dn]}↓）`:L('補正なし','Neutral');
function pipDrawBuild(g,pg){
  const {p,s,auto,st}=pg.m;
  p.t.forEach((t,k)=>tIcon(g,t,28+k*56,26,50));
  g.fillStyle='#e7e9ea';fitTxt(g,p.n,28+p.t.length*56+10,68,PIP_W-200-p.t.length*56,46,800);
  g.textAlign='right';g.fillStyle=auto?'#ffd400':'#1d9bf0';g.font=`800 22px ${FF}`;g.fillText(auto?L('おまかせの型','Auto set'):L('あなたの育成','Your build'),PIP_W-28,62);g.textAlign='left';
  const kv=(k,v,y)=>{g.fillStyle='#71767b';g.font=`700 22px ${FF}`;g.fillText(k,28,y);g.fillStyle='#e7e9ea';fitTxt(g,v||'—',150,y,PIP_W-178,27,800)};
  kv(L('持ち物','Item'),pipIt(s),122);kv(L('特性','Ability'),pipAb(s),162);kv(L('性格','Nature'),pipNat(s),202);
  /* 能力ポイント（ゲームで入れる数）を大きく */
  const top=222,rh=52;
  g.fillStyle='#71767b';g.font=`700 20px ${FF}`;g.fillText(L('能力','Stat'),28,top+20);g.textAlign='center';g.fillText(L('能力ポイント','Points'),300,top+20);g.fillText(L('Lv50の数値','Lv. 50'),490,top+20);g.textAlign='left';
  SN.forEach((n,i)=>{const y=top+32+i*rh,up=s.up===i,dn=s.dn===i;
    rr(g,20,y,PIP_W-40,rh-8,12);g.fillStyle=i%2?'#0b0c0e':'#16181c';g.fill();
    g.fillStyle=up?'#ff8a7a':dn?'#7ab8ff':'#e7e9ea';g.font=`800 26px ${FF}`;g.fillText(n+(up?' ↑':dn?' ↓':''),36,y+rh*.6);
    const v=s.sp[i]||0;rr(g,240,y+6,120,rh-20,10);g.fillStyle=v?'#1d9bf0':'#202327';g.fill();
    g.fillStyle=v?'#fff':'#71767b';g.textAlign='center';g.font=`800 32px Inter,${FF}`;g.fillText(String(v),300,y+rh*.66);
    g.fillStyle='#e7e9ea';g.font=`800 30px Inter,${FF}`;g.fillText(String(st[i]),490,y+rh*.64);g.textAlign='left'});
  const left=SP_TOTAL-s.sp.reduce((a,b)=>a+b,0);
  g.fillStyle=left?'#ffd400':'#71767b';g.font=`700 20px ${FF}`;g.fillText(left?L(`能力ポイント 残り${left}`,`${left} stat points left`):L(`能力ポイント 合計${SP_TOTAL}`,`Stat points total ${SP_TOTAL}`),28,top+32+6*rh+20);
  /* 技 */
  const my=top+32+6*rh+34,mv=[0,1,2,3].map(k=>pipMv(s.mv&&s.mv[k]));
  mv.forEach((n,k)=>{const x=20+(k%2)*((PIP_W-40)/2),y=my+Math.floor(k/2)*46;rr(g,x+2,y,(PIP_W-40)/2-4,40,10);g.fillStyle='#16181c';g.fill();
    g.fillStyle=n?'#e7e9ea':'#5b6167';fitTxt(g,n||'—',x+16,y+28,(PIP_W-40)/2-30,23,700)});
}
function pipDrawTeam(g,pg){
  g.fillStyle='#e7e9ea';g.font=`800 36px ${FF}`;g.fillText(L('パーティの育成','Team builds'),28,62);
  const rh=Math.min(104,(PIP_H-140)/pg.ms.length);
  pg.ms.forEach((m,k)=>{const y=86+k*rh;
    g.strokeStyle='#2f3336';g.lineWidth=2;g.beginPath();g.moveTo(20,y+rh-6);g.lineTo(PIP_W-20,y+rh-6);g.stroke();
    m.p.t.forEach((t,q)=>tIcon(g,t,28+q*32,y+6,28));
    g.fillStyle='#e7e9ea';fitTxt(g,m.p.n,100,y+30,230,28,800);
    g.fillStyle='#c4c9cc';g.textAlign='right';fitTxt(g,pipIt(m.s),PIP_W-28,y+30,220,20,700);g.textAlign='left';
    g.fillStyle='#1d9bf0';fitTxt(g,m.s.sp.map((v,i)=>v?`${SN[i]}${v}`:'').filter(Boolean).join(' ')||L('ポイントなし','No points'),28,y+64,PIP_W-56,24,800);
    g.fillStyle='#71767b';fitTxt(g,pipNat(m.s),28,y+92,PIP_W-56,19,600)});
}
/* 育成画面に置く PiP の欄 */
function pipBuildPanel(){
  return `<div class="pipwrap" id="ed-pipw"><div class="pipt"><b>${L('PiPで見ながらゲームで育成','Build in the game with PiP')}</b><span class="atag on" style="margin-left:6px">β</span></div>
  <p class="vcap" style="margin:4px 0 10px">${L('ここで作った育成を<b>PiP（ピクチャ・イン・ピクチャ）</b>で画面に浮かべたまま、ゲームの育成画面に切り替えて入力できます。スクショを撮って行き来する必要はありません。値を変えると、数秒でPiPの中身も新しくなります。','Float this build in <b>PiP (picture-in-picture)</b> and switch to the game to enter it — no screenshots needed. Changes here update the PiP within a few seconds.')}</p>
  <div class="pills" style="padding:0 0 10px"><button class="pill" data-pball="0" aria-pressed="${!PIP.ball}">${L('この1匹','This Pokémon')}</button><button class="pill" data-pball="1" aria-pressed="${PIP.ball}">${L('パーティ全員','Whole team')}</button></div>
  ${pipSecHTML()}
  <div class="btns" style="padding:0 0 8px"><button class="btn btn-a" id="ed-pip" disabled>${L('カードを準備中…','Preparing cards…')}</button></div>
  <div id="pip-box"></div><p class="vcap" id="pip-msg"></p>${PIP_IOS_PWA?`<p class="note" id="pip-ios">${PIP_IOS_PWA_TXT()}</p>`:''}</div>`;
}
function pipBuildBind(idx){
  PIP.mode='build';PIP.bidx=idx;
  const w=document.getElementById('ed-pipw');if(!w)return;
  {const bx=document.getElementById('pip-box');if(bx&&PIP.vid&&!bx.contains(PIP.vid))bx.appendChild(PIP.vid)}
  w.addEventListener('click',e=>{
    if(e.target.closest('#ed-pip')){pipStart();return}
    if(pipSecClick(e))return;
    const b=e.target.closest('[data-pball]');if(b){PIP.ball=b.dataset.pball==='1';w.querySelectorAll('[data-pball]').forEach(x=>x.setAttribute('aria-pressed',x===b));pipSchedule()}
  });
  pipUI();pipSchedule();
}

/* ===== ツールの「PiP」（#/pip）＝PiP だけの画面（2026/11/08 依頼主：選出アシストの画面に飛び、相手を入れないと使えなくて不便） =====
   ・育成：パーティの育成をゲームの育成画面に浮かべる（相手は要らない。1匹ずつ選べる）
   ・対戦：相手を入れていなくても「タイプ相性」「戦術メモ（パーティ）」は出せる。相手の6匹を入れると選出プランなども出る（選出アシストへ） */
let PIPV=(()=>{try{return sessionStorage.getItem('pcpipv')||''}catch(e){return ''}})();
function pipView(){
  setHeader('PiP','#/tools');
  if(PIPV!=='build'&&PIPV!=='battle')PIPV=opp6.length?'battle':'build';
  if(!PIP.pipv0){PIP.pipv0=true;PIP.ball=true;PIP.sig=null;PIP.state='idle'}
  const ms=team.map((x,i)=>{const p=byNo[x.no];return p?`<button class="pill" data-pbi="${i}" aria-pressed="${PIP.bidx===i&&!PIP.ball}">${esc(formInfo(p).base)}</button>`:''}).join('');
  const oppNames=opp6.map(n=>byNo[n]&&formInfo(byNo[n]).base).filter(Boolean);
  V.innerHTML=`<p class="lead" style="padding:14px 16px 4px">${L('カードを動画にして、ゲームの上に小さく浮かべます。ゲームに切りかえても表示されたままです。','Cards are turned into a video and float over the game.')}</p>
  <div class="pr-mode"><div class="fmtsw" role="group" aria-label="${L('使う場面','Use')}"><button data-pv="build" aria-pressed="${PIPV==='build'}">${L('育成するとき','While building')}</button><button data-pv="battle" aria-pressed="${PIPV==='battle'}">${L('対戦するとき','While battling')}</button></div></div>
  <div class="pipwrap" id="pipv-w">
  ${PIPV==='build'?(team.length?`
    <p class="vcap" style="margin:4px 0 10px">${L('パーティの育成（持ち物・性格・能力ポイント・技）を浮かべたまま、ゲームの育成画面で入力できます。','Float your team builds while entering them in the game.')}</p>
    <div class="mx2" style="margin-bottom:6px">${L('表示するポケモン','Pokémon')}</div>
    <div class="pills" style="padding:0 0 12px;flex-wrap:wrap"><button class="pill" data-pball="1" aria-pressed="${PIP.ball}">${L('パーティ全員','Whole team')}</button>${ms}</div>
    ${pipSecHTML()}
    <div class="btns" style="padding:0 0 8px"><button class="btn btn-a" id="ed-pip" disabled>${L('カードを準備中…','Preparing cards…')}</button></div>`
    :`<p class="vcap">${L('パーティにまだポケモンがいません。','Your team is empty.')}</p><div class="btns"><a class="btn btn-p" href="#/team">${L('パーティを作る','Build a team')}</a></div>`)
  :`<p class="vcap" style="margin:4px 0 10px">${oppNames.length?L(`相手：${oppNames.join('・')}`,`Opponents: ${oppNames.join(', ')}`):L('相手を入れなくても「タイプ相性」と「戦術メモ」（パーティの戦術メモ）は表示できます。選出プラン・ダメージ早見などは、相手の6匹を入れると表示されます。','Type chart and team notes work without opponents. Enter the opponents for picks and damage.')}</p>
    <div class="btns" style="padding:0 0 10px"><a class="btn btn-s" href="#/assist">${oppNames.length?L('相手を入れなおす（選出アシスト）','Change opponents'):L('相手のポケモンを入れる（選出アシスト）','Enter opponents')}</a></div>
    <div class="pipset"><div class="mx2" style="margin-bottom:6px">${L('表示するカード（押した順に並びます）','Cards')}</div><div class="pills pcards" style="padding:0 0 10px;flex-wrap:wrap" id="pip-cards"></div>
    ${pipSecHTML()}</div>
    <div class="btns" style="padding:0 0 8px"><button class="btn btn-a" id="as-pip" disabled>${L('カードを準備中…','Preparing cards…')}</button></div>`}
  <div id="pip-box"></div><p class="vcap" id="pip-msg"></p>${PIP_IOS_PWA?`<p class="note" id="pip-ios">${PIP_IOS_PWA_TXT()}</p>`:''}</div>`;
  V.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{PIPV=b.dataset.pv;try{sessionStorage.setItem('pcpipv',PIPV)}catch(e){}PIP.sig=null;PIP.state='idle';pipView()});
  const w=document.getElementById('pipv-w');
  {const bx=document.getElementById('pip-box');if(bx&&PIP.vid&&!bx.contains(PIP.vid))bx.appendChild(PIP.vid)}
  if(PIPV==='build'){if(!team.length)return;PIP.mode='build';if(!team[PIP.bidx])PIP.bidx=0;
    w.addEventListener('click',e=>{
      if(e.target.closest('#ed-pip')){pipStart();return}
      if(pipSecClick(e))return;
      const a=e.target.closest('[data-pball]');if(a){PIP.ball=true;pipView();pipSchedule();return}
      const b=e.target.closest('[data-pbi]');if(b){PIP.ball=false;PIP.bidx=+b.dataset.pbi;pipView();pipSchedule()}});
  }else{PIP.mode='battle';
    w.addEventListener('click',e=>{
      if(e.target.closest('#as-pip')){pipStart();return}
      const pc=e.target.closest('[data-pc]');if(pc){const c=pc.dataset.pc,a=PIP.cfg.cards,i=a.indexOf(c);if(i>=0){if(a.length>1)a.splice(i,1)}else a.push(c);pipSave();pipSetUI();pipSchedule();return}
      pipSecClick(e)});
    /* 相手がいないときは、相手がいなくても出せる「タイプ相性」を選んだ状態にする（戦術メモはパーティの戦術メモを書いたときだけカードになる） */
    if(!opp6.length&&!PIP.cfg.cards.includes('type')){PIP.cfg.cards.push('type');pipSave();pipSetUI()}
  }
  pipUI();pipSchedule();
}
