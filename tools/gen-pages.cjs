const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
/* 先頭の https:// が抜けていても補う */
const SITE_URL=(process.env.SITE_URL||'').trim().replace(/\/$/,'').replace(/^(?!https?:\/\/)(?=.)/,'https://');
if(!SITE_URL){console.error('SITE_URL を指定してください（例：SITE_URL=https://pokechan-hub.pages.dev）');process.exit(1)}

// 検索エンジン向けの静的ページ（ポケモン別・タイプ別・一覧）を dist/ に作る
// 使い方: node tools/build.mjs のあとで node tools/gen-pages.cjs（SITE_URL を環境変数で指定）
const ROOT=path.resolve(__dirname,'..');
const OUT=path.join(ROOT,'dist');
const SRC=path.join(OUT,'index.html');
const SITE='Game Kid/s';
const TSLUG={'ノーマル':'normal','ほのお':'fire','みず':'water','でんき':'electric','くさ':'grass','こおり':'ice','かくとう':'fighting','どく':'poison','じめん':'ground','ひこう':'flying','エスパー':'psychic','むし':'bug','いわ':'rock','ゴースト':'ghost','ドラゴン':'dragon','あく':'dark','はがね':'steel','フェアリー':'fairy'};
(async()=>{
 const app=fs.readFileSync(SRC,'utf8');
 const css=fs.readFileSync(path.join(ROOT,'src/styles.css'),'utf8');
 fs.mkdirSync(OUT+'/assets',{recursive:true});
 fs.writeFileSync(OUT+'/assets/site.css',css+`
/* 静的ページ用 */
.sp{padding-bottom:110px}.crumb{padding:12px 16px 0;font-size:12.5px;color:var(--dim)}.crumb a{color:var(--acc)}
.sh1{display:flex;align-items:center;gap:14px;padding:12px 16px 6px}.sh1 h1{margin:0;font-size:28px;font-weight:800;letter-spacing:-.02em;line-height:1.25}
.sh1 .no{display:block;font:600 13px Inter,sans-serif;color:var(--dim)}.lead{padding:6px 16px 4px;font-size:15px;line-height:1.8}
.tbl{width:calc(100% - 32px);margin:4px 16px;border-collapse:collapse;font-size:14px}.tbl th,.tbl td{padding:9px 6px;border-bottom:1px solid var(--line);text-align:right}
.tbl th:first-child,.tbl td:first-child{text-align:left}.tbl thead th{font-size:12px;color:var(--dim);font-weight:600}.tbl td b{font:800 15px Inter,sans-serif}
.mvt td{white-space:nowrap}.mvt td:first-child{white-space:normal}.mvt{font-size:13px}.mvt th,.mvt td{padding:8px 4px}
.sp .row{content-visibility:visible}.mvt .chip{margin:0}.cta{display:flex;flex-wrap:wrap;gap:10px;padding:14px 16px}.cta a{flex:1 1 140px}
.pn{display:flex;justify-content:space-between;gap:10px;padding:16px;font-size:14px}.pn a{color:var(--acc)}.srcs{padding:6px 16px;font-size:12px;color:var(--dim);line-height:1.8}
.radarbox.st svg{max-width:280px}.grid2{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:0 12px;padding:0 4px}
`);
 const b=await chromium.launch(process.env.CHROMIUM?{executablePath:process.env.CHROMIUM}:{});const pg=await b.newPage({locale:'ja-JP'});
 await pg.route(/championsbattledata|googleapis|gstatic/,r=>r.abort());
 await pg.goto('file://'+SRC+'#/');await pg.waitForTimeout(400);
 const D=await pg.evaluate((TSLUG)=>{
  const out={mons:[],types:[]};
  const lvRange=(p,i)=>{const b=p.s[i];if(i===0)return[b+75,b+75,b+32+75];return[Math.floor((b+20)*.9),b+20,Math.floor((b+32+20)*1.1)]};
  const rowL=(q,root)=>`<a class="row" href="${root}pokemon/${q.no}/"><span class="av">${stamp(q)}</span><div class="row-m"><div class="row-t">${q.n}<span class="no">No.${String(q.dno||q.no).padStart(4,'0')}</span></div><div class="chips">${q.t.map(chip).join('')}</div></div><div class="row-n"><b>${q.bst}</b><span>合計</span></div></a>`;
  const badge=(lab,c)=>`<span class="srcb" style="--c:${c};cursor:default"><i></i>${lab}</span>`;
  P.forEach((p,k)=>{
   const tb=monDef(p).map(x=>[x.t,x.m]),weak=tb.filter(x=>x[1]>=2).sort((a,b)=>b[1]-a[1]),res=tb.filter(x=>x[1]<1);
   const w4=weak.filter(x=>x[1]>=4).map(x=>x[0]);
   const abl=(ABD[p.no]||[]).map(([kk,h])=>`<b>${ABN[kk]||kk}</b>${h?'（隠れ特性）':''}${ABDS[kk]?`<br><small>${ABDS[kk]}</small>`:''}`);
   const mvs=(LSD[p.no]?LSD[p.no][1]:[]).filter(id=>MVU[id]&&MD[id]).map(id=>({id,u:MVU[id],d:MD[id]})).sort((x,y)=>x.u[1]-y.u[1]||(y.u[2]||0)-(x.u[2]||0)||x.d[0].localeCompare(y.d[0],'ja'));
   const cs=counters(p.t).filter(q=>q.no!==p.no).slice(0,10);
   const lv=lvOf('stats',p.no);
   const sumRank=1+P.filter(q=>q.bst>p.bst).length;
   const desc=`${p.n}（ポケモンチャンピオンズ）の種族値・弱点・耐性・覚える技・特性・Lv50実数値。${p.t.join('・')}タイプ、合計種族値${p.bst}。弱点は${weak.map(x=>x[0]+(x[1]>=4?'(4倍)':'')).join('・')||'なし'}。`;
   const R='__ROOT__';
   const html=`
<nav class="crumb"><a href="${R}">ホーム</a> › <a href="${R}pokemon/">ポケモン一覧</a> › ${p.n}</nav>
<div class="sh1"><span class="av" style="width:64px;height:64px">${stamp(p)}</span><div><span class="no">No.${String(p.dno||p.no).padStart(4,'0')}</span><h1>${p.n}</h1><div class="chips">${p.t.map(t=>`<a href="${R}type/${TSLUG[t]}/">${chip(t)}</a>`).join('')}<span class="rt">${p.roles.join('・')}</span></div></div></div>
<p class="lead">${p.n}は<b>${p.t.join('・')}</b>タイプのポケモンです。合計種族値は<b>${p.bst}</b>で、収録${P.length}匹中${sumRank}位。いちばん高い能力は${SN[p.mi]}（${p.s[p.mi]}）です。弱点は${weak.length?weak.map(x=>`<b>${x[0]}</b>${x[1]>=4?'（4倍）':''}`).join('・'):'ありません'}${w4.length?'。とくに'+w4.join('・')+'の技は4倍のダメージを受けます':''}。</p>
<div class="cta"><a class="btn btn-p" href="${R}#/p/${p.no}">Lv50の実数値を計算</a><a class="btn btn-s" href="${R}counter/${p.no}/">${p.n}の対策・倒し方</a></div>
<div class="sec"><h2>種族値</h2><span style="font-size:12px;color:var(--dim)">右は収録${P.length}匹中の順位</span></div>
<div class="radarbox st">${stamp(p,true)}</div>
<table class="tbl"><thead><tr><th>能力</th><th>種族値</th><th>順位</th><th>Lv50 最低</th><th>無振り</th><th>最高</th></tr></thead><tbody>
${p.s.map((v,i)=>{const r=lvRange(p,i);return `<tr><td>${SN[i]}</td><td><b>${v}</b></td><td>${p.rank[i]}位</td><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`}).join('')}
<tr><td>合計</td><td><b>${p.bst}</b></td><td>${sumRank}位</td><td colspan="3"></td></tr></tbody></table>
<p class="note">Lv50・個体値31。最低＝能力ポイント0・性格で下降、無振り＝ポイント0・補正なし、最高＝ポイント32・性格で上昇（HPは性格の影響なし）。</p>
<div class="sec"><h2>弱点と耐性</h2><span style="font-size:12px;color:var(--dim)">受けるダメージの倍率</span></div>
${mxBlocks(p.t)}
${defNotes(p).length?`<p class="note">特性による違い：${defNotes(p).join('。')}。</p>`:''}
<div class="sec"><h2>特性</h2></div>
<div class="advs" style="border-top:1px solid var(--line)">${abl.length?abl.map(x=>`<p><span>${x}</span></p>`).join(''):'<p><span>データなし</span></p>'}</div>
<div class="sec"><h2>覚える技</h2><span style="font-size:12px;color:var(--dim)">全${mvs.length}種類・物理→特殊→変化の順</span></div>
${mvs.length?`<table class="tbl mvt"><thead><tr><th>技</th><th>タイプ</th><th>分類</th><th>威力</th><th>命中</th><th>PP</th></tr></thead><tbody>${mvs.map(({id,u,d})=>`<tr><td><b>${d[0]}</b>${d[1]?`<br><small>${d[1]}</small>`:''}</td><td>${chip(u[0])}</td><td>${['物理','特殊','変化'][u[1]]}</td><td>${u[1]<2?(u[2]||'—'):'—'}</td><td>${u[3]||'—'}</td><td>${u[4]||'—'}</td></tr>`).join('')}</tbody></table><p class="note">効果の説明はデータをもとに当サイトがまとめたものです。</p>`:'<p class="note">データがありません。</p>'}
${monGuide(p,{mon:no=>R+'pokemon/'+no+'/',link:h=>R+h})}
<div class="sec"><h2>${p.n}の対策になるポケモン</h2><a href="${R}counter/${p.no}/" style="font-size:13px;color:var(--acc)">ダメージ計算でくわしく</a></div>
<p class="note" style="padding-top:0">タイプ一致で弱点を突けるポケモン（合計種族値の高い順）。</p>
${cs.map(q=>rowL(q,R)).join('')}
<div class="cta"><a class="btn btn-s" href="${R}#/types">相手のタイプから効く技を調べる</a><a class="btn btn-s" href="${R}#/cmp/${p.no}">ほかのポケモンと比較</a></div>
<div class="srcs">データの確認状況：種族値・タイプ ${badge(LV[lv.lv][0],LV[lv.lv][1])}　技の数値 ${badge(LV[SRC.movedata.lv][0],LV[SRC.movedata.lv][1])}　覚える技・特性 ${badge(LV[SRC.learn.lv][0],LV[SRC.learn.lv][1])}<br><a href="${R}#/sources" style="color:var(--acc)">出典と確認状況の詳細</a></div>
<div class="pn">${k>0?`<a href="${R}pokemon/${P[k-1].no}/">← ${P[k-1].n}</a>`:'<span></span>'}${k<P.length-1?`<a href="${R}pokemon/${P[k+1].no}/">${P[k+1].n} →</a>`:''}</div>`;
   out.mons.push({no:p.no,n:p.n,t:p.t,desc,html});
  });
  T.forEach(t=>{
   const atk=T.filter(d=>mult(t,[d])>=2),atkR=T.filter(d=>mult(t,[d])>0&&mult(t,[d])<1),atk0=T.filter(d=>mult(t,[d])===0);
   const dw=T.filter(a=>mult(a,[t])>=2),dr=T.filter(a=>mult(a,[t])>0&&mult(a,[t])<1),d0=T.filter(a=>mult(a,[t])===0);
   const ms=P.filter(p=>p.t.includes(t)).sort((a,b)=>b.bst-a.bst);const R='__ROOT__';
   const line=(l,arr)=>`<div class="mx"><h3>${l}</h3><div class="chips" style="margin:0">${arr.length?arr.map(x=>`<a href="${R}type/${TSLUG[x]}/">${chip(x)}</a>`).join(''):'<span class="mx2">なし</span>'}</div></div>`;
   const html=`<nav class="crumb"><a href="${R}">ホーム</a> › <a href="${R}type/">タイプ一覧</a> › ${t}</nav>
<div class="sh1"><span style="width:64px;height:64px;border-radius:50%;display:grid;place-items:center;background:${COL[t]};color:${ONC[t]}">${ticon(t,36)}</span><div><span class="no">タイプ相性</span><h1>${t}タイプの弱点・耐性</h1></div></div>
<p class="lead"><b>${t}</b>タイプのポケモンは、${dw.length?dw.map(x=>`<b>${x}</b>`).join('・')+'の技が弱点':'弱点がありません'}です。${t}の技は、${atk.length?atk.join('・')+'タイプにばつぐん':'どのタイプにもばつぐんを取れません'}です。</p>
<div class="cta"><a class="btn btn-p" href="${R}#/types">2タイプの組み合わせも調べる</a></div>
<div class="sec"><h2>${t}タイプが受けるとき</h2></div>${line('弱点（2倍）',dw)}${line('いまひとつ（半減）',dr)}${line('効果なし（無効）',d0)}
<div class="sec"><h2>${t}の技で攻めるとき</h2></div>${line('ばつぐん（2倍）',atk)}${line('いまひとつ（半減）',atkR)}${line('効果なし',atk0)}
<p class="note">2つのタイプを持つポケモンは、倍率をかけ算します（2倍×2倍＝4倍、2倍×半減＝等倍）。</p>
<div class="sec"><h2>${t}タイプのポケモン</h2><span style="font-size:12px;color:var(--dim)">${ms.length}匹・合計種族値順</span></div>
${ms.map(q=>`<a class="row" href="${R}pokemon/${q.no}/"><span class="av">${stamp(q)}</span><div class="row-m"><div class="row-t">${q.n}</div><div class="chips">${q.t.map(chip).join('')}</div></div><div class="row-n"><b>${q.bst}</b><span>合計</span></div></a>`).join('')}`;
   out.types.push({t,slug:TSLUG[t],html,desc:`ポケモンチャンピオンズの${t}タイプの弱点・耐性・相性表と、${t}タイプのポケモン${ms.length}匹の一覧。${t}タイプの弱点は${dw.join('・')||'なし'}、${t}の技がばつぐんになるのは${atk.join('・')||'なし'}。`});
  });
  /* 「〇〇の対策・倒し方」（47-share.js の monCounters：使用率の高い型どうしのダメージ計算と素早さ） 2026/11/04 */
  out.counters=P.map((p,k)=>{try{const R='__ROOT__',c=monCounters(p),s=c.set;
   const weak=monDef(p).filter(x=>x.m>=2).sort((a,b)=>b.m-a.m);
   const qa=q=>byNo[q.no]&&!q.base?`${R}pokemon/${q.no}/`:`${R}#/p/${q.no}`;
   const pc=v=>v>=100?'一撃で倒せる':`最大${Math.round(v)}%`;
   const rows=(a,f)=>a.length?a.map(r=>`<a class="row" href="${qa(r.q)}"><span class="av">${stamp(r.q)}</span><div class="row-m"><div class="row-t">${nm(r.q)}</div><div class="row-s">${f(r)}</div></div></a>`).join(''):'<p class="note" style="padding-top:0">当てはまるポケモンは見つかりませんでした。</p>';
   const sec=(h,sub,a,f)=>`<div class="sec"><h2>${h}</h2></div><p class="note" style="padding-top:0">${sub}</p>${rows(a,f)}`;
   const mine=r=>`${r.mv?esc(r.mv)+'で':''}${pc(r.my)}${r.my>=100?brHoldTxt((c.form||p).n,c.tHold):''}${r.fast?(r.scarf?'・こだわりスカーフで素早さが上':'・素早さで上'):(r.tScarf?`・${(c.form||p).n}のこだわりスカーフで素早さが下`:'')}・${p.n}から受けるのは${r.their>=100?'一撃で倒されるほど':'最大'+Math.round(r.their)+'%'}`;
   const setTxt=[s.item&&ITEMN[s.item]?'持ち物'+ITEMN[s.item]:'',s.ab&&ABN[s.ab]?'特性'+ABN[s.ab]:'',(s.moves||[]).map(m=>m&&(m.n||(MD[m]&&mName(m)))).filter(Boolean).join('・')].filter(Boolean).join('、');
   const top=[...c.ohko,...c.strong].slice(0,3).map(r=>r.q.n);
   const html=`<nav class="crumb"><a href="${R}">ホーム</a> › <a href="${R}pokemon/">ポケモン一覧</a> › <a href="${R}pokemon/${p.no}/">${p.n}</a> › 対策</nav>
<div class="sh1"><span class="av" style="width:64px;height:64px">${stamp(p)}</span><div><span class="no">対策・倒し方</span><h1>${p.n}の対策</h1><div class="chips">${p.t.map(chip).join('')}</div></div></div>
<p class="lead">${p.n}の弱点は${weak.length?weak.map(x=>`<b>${x.t}</b>${x.m>=4?'（4倍）':''}`).join('・'):'ありません'}。${top.length?`下の前提の型どうしで計算すると、<b>${top.join('・')}</b>などが有利に戦えます。`:''}</p>
<div class="gdoc" style="padding-top:0"><p class="note" style="padding:0">計算の前提：${c.form&&c.form!==p?`${p.n}の型はメガストーンを持つので、${c.form.n}の姿で計算しています。`:''}${c.note?esc(c.note):''}${[c.form||p,...[...c.ohko,...c.strong,...c.wall,...c.threat].map(r=>r.q)].some(q=>q&&(q.mega?[q.ab]:(ABD[q.no]||[]).map(a=>a[0])).some(a=>a==='protean'||a==='libero'))?PROTEAN_ASSUME:''}${p.n}は${c.kind?c.kind.t:'当サイトが計算で組んだ型（提案）'}（${esc(setTxt)||'—'}、素早さ${c.spd}）。1人が実際に使った型ではありません。こちらは合計種族値の高いポケモンとメガシンカの姿を、同じ決め方の型で計算しています。乱数・急所・持ち物の違いで結果は変わります。</p></div>
${(()=>{try{return `<div class="gdoc">${brStepsHTML(breakSteps(p,c))}</div>`}catch(e){return ''}})()}
<div class="cta"><a class="btn btn-p" href="${R}#/calc">自分の育成でダメージ計算</a><a class="btn btn-s" href="${R}pokemon/${p.no}/">${p.n}の種族値・覚える技</a></div>
${sec(`${p.n}を上から一撃で倒せるポケモン`,'素早さで上回り、1回の攻撃で倒せる相手です。',c.ohko,mine)}
${sec(`${p.n}に強く出られるポケモン`,`半分以上削れて、${p.n}からは半分未満しか受けない相手です。`,c.strong,mine)}
${sec(`${p.n}の攻撃を受けられるポケモン`,`${p.n}の攻撃が35%未満しか入らない相手です。`,c.wall,r=>`${p.n}の攻撃は最大${Math.round(r.their)}%・こちらは${pc(r.my)}`)}
${sec(`${p.n}を相手にするとき気をつけたいポケモン`,`${p.n}が有利に戦える相手です（${p.n}から半分以上受けて、こちらは3割未満）。選出で${p.n}を見たら、出すのを考え直しましょう。`,c.threat,r=>`${p.n}の${r.tmv?esc(r.tmv)+'で':''}${r.their>=100?'一撃で倒される':'最大'+Math.round(r.their)+'%'}・こちらは最大${Math.round(r.my)}%`)}
<div class="sec"><h2>${p.n}の弱点を突けるタイプ</h2></div>${mxBlocks(p.t)}
<div class="pn">${k>0?`<a href="${R}counter/${P[k-1].no}/">← ${P[k-1].n}の対策</a>`:'<span></span>'}${k<P.length-1?`<a href="${R}counter/${P[k+1].no}/">${P[k+1].n}の対策 →</a>`:''}</div>`;
   return{no:p.no,n:p.n,html,desc:`ポケモンチャンピオンズの${p.n}の対策・倒し方。弱点は${weak.map(x=>x.t).join('・')||'なし'}。${top.length?top.join('・')+'などが有利。':''}上から一撃で倒せるポケモン・強く出られるポケモン・攻撃を受けられるポケモンをダメージ計算で紹介。`}}catch(e){return null}}).filter(Boolean);
  out.names={};[...P,...(typeof MEGAP!=='undefined'?MEGAP:[])].forEach(q=>{if(q&&q.no)out.names[q.no]=q.n});
  out.pokeIndex=P.map(q=>`<a class="row" href="__ROOT__pokemon/${q.no}/"><span class="av">${stamp(q)}</span><div class="row-m"><div class="row-t">${q.n}<span class="no">No.${String(q.dno||q.no).padStart(4,'0')}</span></div><div class="chips">${q.t.map(chip).join('')}</div></div><div class="row-n"><b>${q.bst}</b><span>合計</span></div></a>`).join('');
  /* 構築の型（40-guide-builds.js の ARCHS）：型ごとのページ */
  out.builds=ARCHS.map(a=>{const R='__ROOT__',ex=archBuild(a),ss=archSets(a,ex);
   const mA=q=>`<a class="pill gchip" href="${R}pokemon/${q.no}/">${formInfo(q).base}${formInfo(q).tag?'（'+formInfo(q).tag+'）':''}</a>`;
   const mvIds=a[8].map(k=>Object.keys(MD).map(Number).find(id=>MD[id][3]===k)).filter(Boolean);
   const html=`<nav class="crumb"><a href="${R}">ホーム</a> › <a href="${R}build/">構築の型</a> › ${a[1]}</nav>
<div class="sh1"><div><span class="no">構築の型・${a[3]}</span><h1>${a[1]}の組み方</h1></div></div>
<p class="lead">${a[4]}</p>
<div class="cta"><a class="btn btn-p" href="${R}#/arch/${a[0]}">このパーティをサイトで使う</a><a class="btn btn-s" href="${R}#/assist">選出アシストで試す</a></div>
<div class="gdoc"><h3>組み方</h3><ol class="gtips">${a[5].map(x=>`<li>${x}</li>`).join('')}</ol><h3>弱点と、相手に使われたときの対策</h3><ul class="gtips">${a[6].map(x=>`<li>${x}</li>`).join('')}</ul></div>
<div class="sec"><h2>${a[1]}の例</h2><span style="font-size:12px;color:var(--dim)">データから自動で組んだ例</span></div>
${ex.map((q,k)=>`<a class="row" href="${R}pokemon/${q.no}/"><span class="av">${stamp(q)}</span><div class="row-m"><div class="row-t">${nm(q)}</div>${ss[k]?`<div class="row-s">${ABN[ss[k].ab]||''}・${ITEMN[ss[k].item]||''}・${natName(ss[k].up,ss[k].dn).replace(/（.*$/,'')}</div><div class="row-s" style="color:var(--fg)">${ss[k].moves.map(mName).join('・')}</div>`:''}</div></a>`).join('')}
<p class="note">型に必要な役から選び、残りは弱点が重ならないように選んだ例です。実際によく使われている構築とは違うことがあります。</p>
<div class="sec"><h2>中心になるポケモンの例</h2></div>
${a[7].map(pt=>{const l=archMons(pt);return l.length?`<div class="gdoc gsub"><h3>${pt[0]}</h3></div><div class="pills gchips">${l.map(mA).join('')}</div>`:''}).join('')}
${mvIds.length?`<div class="sec"><h2>よく使う技</h2></div><div class="pills gchips">${mvIds.map(id=>`<a class="pill gchip" href="${R}#/move/${id}">${mName(id)}</a>`).join('')}</div>`:''}
<div class="sec"><h2>ほかの構築の型</h2></div><div class="pills gchips">${ARCHS.filter(x=>x!==a).map(x=>`<a class="pill gchip" href="${R}build/${x[0]}/">${x[1]}</a>`).join('')}</div>`;
   return{id:a[0],n:a[1],html,desc:`ポケモンチャンピオンズの${a[1]}（${a[2]}）の組み方・弱点と対策・中心になるポケモンと、データから組んだパーティの例。`}});
  out.buildIndex=ARCHS.map(a=>`<a class="row" href="__ROOT__build/${a[0]}/"><div class="row-m"><div class="row-t">${a[1]}<span class="atag">${a[3]}</span></div><div class="row-s">${a[2]}</div></div></a>`).join('');
  out.typeIndex=`<div class="tkb tkb--6" style="padding-top:12px">${T.map(t=>`<a class="tk" href="__ROOT__type/${TSLUG[t]}/" style="background:${COL[t]};color:${ONC[t]}">${ticon(t,22)}<small>${t}</small></a>`).join('')}</div>`;
  /* ツールの使い方（73-help.js の HOWTO）＝ツールごとの検索向けページ（2026/12/04 事業の基盤） */
  out.howto=typeof HOWTO!=='undefined'?HOWTO_ORDER.filter(k=>HOWTO[k]).map(k=>({k,t:HOWTO[k].t,lead:HOWTO[k].lead,steps:HOWTO[k].steps,tips:HOWTO[k].tips||[]})):[];
  return out;
 },TSLUG);
 /* 強いポケモンランキング（51-tier.js）：ランクバトルの集計を読めればそれを使う（読めなければ計算だけ） */
 await pg.unroute(/championsbattledata|googleapis|gstatic/);await pg.route(/googleapis|gstatic/,r=>r.abort());
 const TIER=await pg.evaluate(async()=>{try{await Promise.race([metaLoad(),new Promise(r=>setTimeout(r,90000))])}catch(e){}
   const T=tierCompute(),R='__ROOT__';
   const json={at:T.at,live:T.live,fmt:T.fmt,rows:T.rows.map(r=>({no:r.p.no,name:formInfo(r.p).base+(formInfo(r.p).tag?'（'+formInfo(r.p).tag+'）':''),tier:r.tier,u:r.u}))};
   return{json,live:T.live,n:T.n,html:tierHTML(T,q=>byNo[q.no]&&!q.base&&P.includes(q)?R+'counter/'+q.no+'/':R+'#/p/'+q.no),top:T.rows.filter(r=>r.tier==='S').map(r=>formInfo(r.p).base)}}).catch(e=>({err:String(e)}));
 await b.close();
 const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
 const NAV=[['','ホーム','<path d="M3 10.9 12 3.7l9 7.2V20a1 1 0 0 1-1 1h-5.1v-6.1H9.1V21H4a1 1 0 0 1-1-1z"/>'],['#/dex','図鑑','<path d="M4 5.3c3.6-.8 6.3-.3 8 1.4 1.7-1.7 4.4-2.2 8-1.4v13.1c-3.6-.8-6.3-.3-8 1.4-1.7-1.7-4.4-2.2-8-1.4z"/><path d="M12 6.7v13.1"/>'],['#/types','相性','<path d="M13.3 2.5 4.9 13.6h5.9l-1.1 7.9 8.4-11.1h-5.9z"/>'],['#/team','編成','<path d="M4.2 4.4h6.2v6.2H4.2zM13.6 4.4h6.2v6.2h-6.2zM4.2 13.4h6.2v6.2H4.2zM13.6 13.4h6.2v6.2h-6.2z"/>'],['#/guide','ルール','<path d="M5 7h14M5 12h14M5 17h9"/>']];
 /* 検索向けページの解析（2026/12/04 事業の点検。既定で無効）：STATIC_ANALYTICS=1 で作ったときだけ、自分のサイトの assets/sa.js を読み、
    ページの種類（p・counter など）と「訪問の最初か・どこから来たか」だけを送る。ページの名前・クッキー・番号は送らない。
    サーバー側も STATIC_ANALYTICS_ENABLED='1' のときだけ数える。GPC・Do Not Track の端末は送らない */
 const SA_ON=process.env.STATIC_ANALYTICS==='1',SA_API='https://pokechan-tap.pokechan.workers.dev';
 const saSec=rel=>({pokemon:'p',counter:'counter',ranking:'ranking',build:'build',type:'type',tool:'tool'})[rel.split('/')[0]]||null;
 /* Search Console の確認用の値（公開してよい値。DNS で確認するなら不要）。英数字・-・_ だけ受け付ける */
 const GSC=(process.env.GSC_VERIFICATION||'').trim();
 if(GSC&&!/^[A-Za-z0-9_-]{10,100}$/.test(GSC))throw new Error('GSC_VERIFICATION の形が正しくありません');
 const gscMeta=GSC?`<meta name="google-site-verification" content="${GSC}">`:'';
 const page=({rel,title,desc,body,crumbs,noindex,ldx})=>{
  const depth=rel.split('/').filter(Boolean).length,root=depth?'../'.repeat(depth):'./';
  const url=SITE_URL+'/'+rel;
  const ld=[{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":crumbs.map((c,i)=>({"@type":"ListItem","position":i+1,"name":c[0],"item":SITE_URL+'/'+c[1]}))},...(ldx||[])];
  return `<!DOCTYPE html>
<html lang="ja"${SA_ON&&!noindex&&saSec(rel)?` data-sa="${saSec(rel)}"`:''}><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>${noindex?'<meta name="robots" content="noindex">':`<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#000000"><meta property="og:type" content="article"><meta property="og:site_name" content="${SITE}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${SITE_URL}/og-site.png"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${root}assets/site.css">
<script type="application/ld+json">${JSON.stringify(ld)}</script>${gscMeta}${SA_ON&&!noindex&&saSec(rel)?`<script src="${root}assets/sa.js" defer></script>`:''}</head>
<body><div class="app sp"><header class="hdr"><div class="hdr-in"><a href="${root}" style="display:flex;align-items:center;gap:20px;min-width:0"><span class="mark" aria-hidden="true">PC</span><b style="font-size:20px;font-weight:800;white-space:nowrap">${SITE}</b></a></div></header>
<main>${body.replace(/__ROOT__/g,root)}</main>
<footer class="foot"><a href="${root}#/sources" style="color:var(--acc)">データの出典と確認状況</a>　<a href="${root}#/contact/${encodeURIComponent('#/'+(rel.startsWith('pokemon/')?'p/'+rel.split('/')[1]:rel.startsWith('counter/')?'counter/'+rel.split('/')[1]:''))}" style="color:var(--acc)">このページの間違いを報告</a>　<a href="${root}#/contact" style="color:var(--acc)">お問い合わせ</a><br>非公式のファンサイトです。ポケモンおよび関連する名称は各権利者の商標です。画像は使用していません。</footer></div>
<nav class="tabbar"><div class="tabbar-in">${NAV.map(([h,l,ic])=>`<a class="tb" href="${root}${h}" aria-label="${l}" title="${l}"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic}</svg><span>${l}</span></a>`).join('')}</div></nav>
</body></html>`;};
 const write=(rel,html)=>{const f=path.join(OUT,rel,'index.html');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,html)};
 const urls=[''];
 D.mons.forEach(m=>{const rel=`pokemon/${m.no}/`;urls.push(rel);write(rel,page({rel,title:`${m.n}の種族値・弱点・対策・覚える技｜ポケモンチャンピオンズ｜${SITE}`,desc:m.desc,body:m.html,crumbs:[['ホーム',''],['ポケモン一覧','pokemon/'],[m.n,rel]]}))});
 D.counters.forEach(m=>{const rel=`counter/${m.no}/`;urls.push(rel);write(rel,page({rel,title:`${m.n}の対策・倒し方（勝てるポケモン）｜ポケモンチャンピオンズ｜${SITE}`,desc:m.desc,body:m.html,crumbs:[['ホーム',''],['ポケモン一覧','pokemon/'],[m.n,`pokemon/${m.no}/`],['対策',rel]]}))});
 fs.writeFileSync(OUT+'/assets/mon-names.json',JSON.stringify(D.names));
 /* ランキングbot（worker/src/rankbot.js）が毎日読む */
 if(TIER&&TIER.json)fs.writeFileSync(OUT+'/assets/tier.json',JSON.stringify(TIER.json));
 if(TIER&&TIER.html){const rel='ranking/';urls.push(rel);write(rel,page({rel,title:`強いポケモンランキング（最新）｜ポケモンチャンピオンズ｜${SITE}`,desc:`ポケモンチャンピオンズの強いポケモンをS〜Cに分けたランキング。${TIER.top.length?'いまの環境の中心は'+TIER.top.slice(0,5).join('・')+'。':''}使用率と、上位のポケモンとの1対1のダメージ計算から、理由つきで毎日更新。`,
   body:`<nav class="crumb"><a href="__ROOT__">ホーム</a> › 強いポケモンランキング</nav><div class="sh1"><h1>強いポケモンランキング</h1></div>`+TIER.html+`<div class="cta"><a class="btn btn-p" href="__ROOT__#/tier">サイトで最新の結果を見る</a></div>`,crumbs:[['ホーム',''],['強いポケモンランキング',rel]]}))}
 else console.log('ranking: skip',TIER&&TIER.err);
 D.types.forEach(t=>{const rel=`type/${t.slug}/`;urls.push(rel);write(rel,page({rel,title:`${t.t}タイプの弱点・耐性・相性｜ポケモンチャンピオンズ｜${SITE}`,desc:t.desc,body:t.html,crumbs:[['ホーム',''],['タイプ一覧','type/'],[t.t,rel]]}))});
 D.builds.forEach(x=>{const rel=`build/${x.id}/`;urls.push(rel);write(rel,page({rel,title:`${x.n}の組み方と例｜ポケモンチャンピオンズ｜${SITE}`,desc:x.desc,body:x.html,crumbs:[['ホーム',''],['構築の型','build/'],[x.n,rel]]}))});
 write('build/',page({rel:'build/',title:`構築の型（${D.builds.length}種類）｜ポケモンチャンピオンズ｜${SITE}`,desc:'ポケモンチャンピオンズのパーティの組み方の代表的な型（天気・トリックルーム・おいかぜ・対面・サイクル・積み）。型ごとの考え方・弱点と対策・中心になるポケモン・データから組んだ例をまとめています。',body:`<nav class="crumb"><a href="__ROOT__">ホーム</a> › 構築の型</nav><div class="sh1"><h1>構築の型</h1></div><p class="lead">パーティの組み方の代表的な型です。型を選ぶと、組み方・弱点と対策・データから組んだパーティの例が見られます。</p>`+D.buildIndex,crumbs:[['ホーム',''],['構築の型','build/']]}));urls.push('build/');
 write('pokemon/',page({rel:'pokemon/',title:`ポケモン一覧（${D.mons.length}匹）｜ポケモンチャンピオンズ｜${SITE}`,desc:`ポケモンチャンピオンズに登場するポケモン${D.mons.length}匹の一覧。ポケモンごとに種族値・タイプ・弱点と耐性・覚える技・特性・Lv50の実数値・対策のページを見られます。`,body:`<nav class="crumb"><a href="__ROOT__">ホーム</a> › ポケモン一覧</nav><div class="sh1"><h1>ポケモン一覧</h1></div><p class="lead">${D.mons.length}匹を図鑑番号順に並べています。名前をタップすると、種族値・弱点・覚える技のページに移ります。</p>`+D.pokeIndex,crumbs:[['ホーム',''],['ポケモン一覧','pokemon/']]}));urls.push('pokemon/');
 write('type/',page({rel:'type/',title:`タイプ相性一覧（18タイプ）｜ポケモンチャンピオンズ｜${SITE}`,desc:'ポケモンチャンピオンズの18タイプそれぞれの弱点・耐性・ばつぐんになる相手の一覧。タイプごとの相性表と、そのタイプのポケモンを合計種族値の順に見られます。',body:`<nav class="crumb"><a href="__ROOT__">ホーム</a> › タイプ一覧</nav><div class="sh1"><h1>タイプ相性一覧</h1></div><p class="lead">タイプを選ぶと、そのタイプの弱点・耐性と、そのタイプのポケモンが見られます。</p>`+D.typeIndex+`<div class="cta"><a class="btn btn-p" href="__ROOT__#/types">相性の早見表を開く</a></div>`,crumbs:[['ホーム',''],['タイプ一覧','type/']]}));urls.push('type/');
/* ツールの検索向けページ tool/キー/（アプリの #/ のページは検索に出ないため。中身は HOWTO＝サイトの画面の言葉） 2026/12/04 */
 const TOOL_SEO={calc:'ダメージ計算ツール（確定数・乱数）',team:'パーティ作成・パーティ診断ツール',assist:'選出アシスト（相手の6匹から選出を計算）',types:'タイプ相性表・相性チェック',meta:'流行・使用率',season:'シーズン上位パーティ',memo:'戦術メモ',pair:'相性のいい仲間を探す（パーティの組み方）',pip:'PiP（対戦中に見られる小さな画面）',import:'チーム画面のスクショから育成を取り込む',replay:'対戦の振り返り',cmp:'ポケモンの比較',learn:'攻略ガイド（道具・技・特性・戦術）'};
 const TOOL_GO={team:'#/team',assist:'#/assist',calc:'#/calc',types:'#/types',cmp:'#/cmp',meta:'#/meta',season:'#/season',memo:'#/memo',replay:'#/replay',pip:'#/pip',import:'#/import',pair:'#/pair',learn:'#/learn'};
 const tools=(D.howto||[]).filter(h=>TOOL_SEO[h.k]);
 const ex=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;');
 tools.forEach(h=>{const rel=`tool/${h.k}/`,name=TOOL_SEO[h.k];urls.push(rel);
  const body=`<nav class="crumb"><a href="__ROOT__">ホーム</a> › <a href="__ROOT__tool/">ツール一覧</a> › ${ex(h.t)}</nav>
<div class="sh1"><div><span class="no">無料ツール・登録不要</span><h1>ポケモンチャンピオンズの${ex(name)}</h1></div></div>
<p class="lead">${ex(h.lead)}</p>
<div class="cta"><a class="btn btn-p" href="__ROOT__${TOOL_GO[h.k]}">${ex(h.t)}を開く</a></div>
<div class="gdoc"><h3>使い方</h3><ol class="gtips">${h.steps.map(x=>`<li>${ex(x)}</li>`).join('')}</ol>${h.tips.length?`<h3>コツ</h3><ul class="gtips">${h.tips.map(x=>`<li>${ex(x)}</li>`).join('')}</ul>`:''}</div>
<div class="sec"><h2>ほかのツール</h2></div><div class="pills gchips">${tools.filter(x=>x!==h).map(x=>`<a class="pill gchip" href="__ROOT__tool/${x.k}/">${ex(x.t)}</a>`).join('')}</div>`;
  write(rel,page({rel,title:`${name}｜ポケモンチャンピオンズ｜${SITE}`,desc:`ポケモンチャンピオンズの${name}。${h.lead}`.slice(0,150),body,crumbs:[['ホーム',''],['ツール一覧','tool/'],[h.t,rel]],
   ldx:[{"@context":"https://schema.org","@type":"WebApplication","name":`${SITE} ${h.t}`,"url":SITE_URL+'/'+TOOL_GO[h.k],"applicationCategory":"GameApplication","operatingSystem":"Web","inLanguage":"ja","isAccessibleForFree":true}]}))});
 if(tools.length){urls.push('tool/');write('tool/',page({rel:'tool/',title:`ツール一覧（${tools.length}種類）｜ポケモンチャンピオンズ｜${SITE}`,desc:`ポケモンチャンピオンズの無料ツール${tools.length}種類。ダメージ計算・パーティ診断・選出アシスト・タイプ相性など、それぞれの使い方と開き方をまとめています。`,
  body:`<nav class="crumb"><a href="__ROOT__">ホーム</a> › ツール一覧</nav><div class="sh1"><h1>ツール一覧</h1></div>`+tools.map(h=>`<a class="row" href="__ROOT__tool/${h.k}/"><div class="row-m"><div class="row-t">${ex(TOOL_SEO[h.k])}</div><div class="row-s">${ex(h.lead)}</div></div></a>`).join(''),crumbs:[['ホーム',''],['ツール一覧','tool/']]}))}
 // app index with SEO head + links to static pages
 let idx=app.replace('<meta name="theme-color" content="#000000">',`<meta name="theme-color" content="#000000">\n<link rel="canonical" href="${SITE_URL}/">\n<meta property="og:url" content="${SITE_URL}/">\n<meta property="og:image" content="${SITE_URL}/og-site.png">\n<meta name="twitter:card" content="summary_large_image">${gscMeta?'\n'+gscMeta:''}\n<script type="application/ld+json">${JSON.stringify({"@context":"https://schema.org","@type":"WebSite","name":SITE,"url":SITE_URL+'/',"inLanguage":"ja"})}</script>`);
 idx=idx.replace('<main id="view"></main>',`<main id="view"></main>\n  <nav class="seo-links" aria-label="ページ一覧" style="padding:8px 16px 0;font-size:12.5px;color:var(--dim)"><a href="pokemon/" style="color:var(--acc)">ポケモン一覧（${D.mons.length}匹）</a>　<a href="ranking/" style="color:var(--acc)">強いポケモンランキング</a>　<a href="type/" style="color:var(--acc)">タイプ相性一覧</a>　<a href="build/" style="color:var(--acc)">構築の型</a>${tools.length?'　<a href="tool/" style="color:var(--acc)">ツール一覧</a>':''}</nav>`);
 fs.writeFileSync(OUT+'/index.html',idx);
 fs.writeFileSync(OUT+'/404.html',page({rel:'404/',noindex:true,title:`ページが見つかりません｜${SITE}`,desc:'',body:`<div class="sh1"><h1>ページが見つかりません</h1></div><div class="cta"><a class="btn btn-p" href="${SITE_URL}/">ホームへ</a></div>`,crumbs:[['ホーム','']]}).replace(/href="\.\.\/assets/,`href="${SITE_URL}/assets`));
 fs.writeFileSync(OUT+'/.nojekyll','');
 /* サーバーのプログラム（tools/tap-worker.js）は公開しない（2026/11/05 セキュリティ対策。背面タップ連携は削除済み） */
 if(SA_ON){fs.mkdirSync(OUT+'/assets',{recursive:true});fs.writeFileSync(OUT+'/assets/sa.js',`(function(){try{
if(navigator.webdriver||navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||location.protocol==='file:')return;
var s=document.documentElement.getAttribute('data-sa');if(!s||!navigator.sendBeacon)return;
var b={s:s};try{if(!sessionStorage.getItem('pcsa')){sessionStorage.setItem('pcsa','1');b.v=1;var h='';try{h=document.referrer?new URL(document.referrer).hostname:''}catch(e){h='?'}
var r=!h?'direct':h===location.hostname?'':/(^|\\.)(google|bing|yahoo|duckduckgo|yandex|baidu|naver|ecosia)\\./.test(h)?'search':/(^|\\.)(t\\.co|x\\.com|twitter\\.com|facebook\\.com|instagram\\.com|youtube\\.com|tiktok\\.com|reddit\\.com|line\\.me|discord\\.com)$/.test(h)?'social':'other';if(r)b.r=r}}catch(e){}
navigator.sendBeacon('${SA_API}/api/hit',new Blob([JSON.stringify(b)],{type:'text/plain'}));
}catch(e){}})();\n`)}
 fs.writeFileSync(OUT+'/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
 const today=new Date().toISOString().slice(0,10);
 fs.writeFileSync(OUT+'/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u=>`<url><loc>${SITE_URL}/${u}</loc>${u==='ranking/'?`<lastmod>${today}</lastmod>`:''}</url>`).join('\n')}\n</urlset>\n`);
 console.log('ranking',TIER&&TIER.live?'live':'offline','pages',urls.length,'mons',D.mons.length,'counters',D.counters.length,'types',D.types.length,'builds',D.builds.length);
})();
