/* ===== そのポケモンだけのページ（2026/12/05 依頼主「背景の形だけでなく、言葉・役わり・景色を1つの個性に」） =====
   1匹ずつ ①景色（DVZ_ID）②編集部の言葉（DVX_ED）を持つ。調べたこと・解釈の区別は docs/design-system/identity.md。
   ・景色：公式の絵・輪郭は使わない。奥（光と空気）・主役の形・手前の3層。紋章の位置は画面で測って合わせる（dvzFit）。
   ・構図（comp）：focus＝紋章のまわり／wrap＝包みこむ／land＝景色が広がる／shift＝状態で変わる。文字と押す所の場所（守る場所）には、うすい光しか置かない。
   ・言葉：ひとこと v（2行）＋役わり role・事実の一文 head。role と head は「いまのおすすめの型」に本当に入っている技・特性・持ち物を確かめてから出す（合わなければ自動の文にもどる）。 */
const zSt=(o,c,a)=>`<stop offset="${o}" style="stop-color:${c};stop-opacity:${a}"/>`;
const zLin=(id,x1,y1,x2,y2,st)=>`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${st}</linearGradient>`;
const zRad=(id,cx,cy,r,st)=>`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">${st}</radialGradient>`;
const zBlur=(id,s)=>`<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${s}"/></filter>`;
const zHatch=(id,ang,gap,c,a,w)=>`<pattern id="${id}" patternUnits="userSpaceOnUse" width="${gap}" height="${gap}" patternTransform="rotate(${ang})"><line x1="0" y1="0" x2="0" y2="${gap}" stroke="${c}" stroke-width="${w||.7}" opacity="${a}"/></pattern>`;
const zGlow=(id,cx,cy,r,c,a,mid)=>zRad(id,cx,cy,r,zSt(0,c,a)+zSt(mid||.5,c,a*.36)+zSt(1,c,0));
const zf=n=>(+n).toFixed(1);
/* 四つ角のきらめき */
const zStar=(x,y,s,c,o)=>`<path d="M${x} ${zf(y-s)}Q${x} ${y} ${zf(x+s)} ${y}Q${x} ${y} ${x} ${zf(y+s)}Q${x} ${y} ${zf(x-s)} ${y}Q${x} ${y} ${x} ${zf(y-s)}Z" fill="${c}" opacity="${o}"/>`;

const DVZ_ID={
  /* ガブリアス：火山の山にすみ、風の刃を引いて獲物へ飛びこむ */
  445:{k:'dive',comp:'land',sig:'風の刃と火山の山',draw:(c1,c2,ck,[fx,fy],u)=>{const hy=fy-16;let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',350,hy-110,190,c2,.5)}${zLin(u+'b',0,hy-170,0,hy+6,zSt(0,c2,.62)+zSt(.7,c2,.2)+zSt(1,c2,0))}${zLin(u+'c',0,hy-90,0,hy+10,zSt(0,ck,.5)+zSt(1,ck,0))}${zLin(u+'d',0,hy,0,hy+210,zSt(0,c2,.3)+zSt(1,c2,0))}${zHatch(u+'h',78,5,c2,.5,.6)}${zBlur(u+'f',7)}${zGlow(u+'e',fx,fy+41,74,c2,.55)}</defs>`;
    far+=`<rect x="150" y="${hy-300}" width="260" height="310" fill="url(#${u}a)"/>`;
    /* 奥の山（火口の上にうすいけむり）→ 手前の山（かげ） */
    far+=`<ellipse cx="352" cy="${hy-176}" rx="30" ry="9" fill="${c2}" opacity=".3" filter="url(#${u}f)"/>`;
    far+=`<path d="M160 ${hy}L214 ${hy-30} 240 ${hy-24} 276 ${hy-70} 304 ${hy-102} 322 ${hy-92} 340 ${hy-140} 348 ${hy-158} 356 ${hy-152} 364 ${hy-158} 384 ${hy-120} 410 ${hy-100} 410 ${hy}Z" fill="url(#${u}b)"/><path d="M304 ${hy-102}L340 ${hy-140} 348 ${hy-158} 352 ${hy-120} 330 ${hy-70} 300 ${hy-30}Z" fill="url(#${u}h)" opacity=".7"/>`;
    far+=`<path d="M250 ${hy}L292 ${hy-34} 318 ${hy-26} 352 ${hy-66} 376 ${hy-52} 410 ${hy-78} 410 ${hy}Z" fill="url(#${u}c)"/>`;
    far+=`<rect x="0" y="${hy}" width="410" height="210" fill="url(#${u}d)"/><line x1="0" y1="${hy}" x2="410" y2="${hy}" stroke="${c2}" stroke-width="1" opacity=".6"/>`;
    [34,70,118,176].forEach((d,i)=>{far+=`<path d="M-10 ${hy+d}Q${fx-120} ${hy+d-8-i*3} 410 ${hy+d+5}" fill="none" stroke="${c2}" stroke-width="${zf(.8+i*.4)}" opacity="${zf(.34-i*.05)}"/>`});
    /* 風の刃：根もとは空にとけ、先へ行くほど濃い */
    [[150,-20,11,.8],[236,-20,7,.56],[322,-20,5,.4],[64,-20,4,.3]].forEach(([x,y,w,o],i)=>{const ex=x+(fx-x)*.9,ey=y+(fy-y)*.9;
      far+=`<defs>${zLin(u+'k'+i,x,y,ex,ey,zSt(0,c1,0)+zSt(.45,c1,o*.5)+zSt(1,c1,o))}</defs>`;
      sig+=`<polygon points="${x-w},${y} ${x+w},${y} ${zf(ex)},${zf(ey)}" fill="url(#${u}k${i})"/>${i<2?`<line x1="${zf(x+(ex-x)*.5+w*.5)}" y1="${zf(y+(ey-y)*.5)}" x2="${zf(ex)}" y2="${zf(ey)}" stroke="#fff" stroke-width=".8" opacity=".55"/>`:''}`});
    /* 圧：着地の光・輪・ひび */
    sig+=`<ellipse cx="${fx}" cy="${fy+41}" rx="74" ry="12" fill="url(#${u}e)"/><ellipse cx="${fx}" cy="${fy+41}" rx="44" ry="3.8" fill="none" stroke="${c2}" stroke-width="1.3" opacity=".85"/><ellipse cx="${fx}" cy="${fy+43}" rx="62" ry="6" fill="none" stroke="${c2}" stroke-width=".7" opacity=".45"/>`;
    [[-60,2,-18,5,-8,-2],[64,1,16,4,9,-2],[20,6,6,10,8,3]].forEach(([x,y,dx,dy,ex,ey])=>{sig+=`<path d="M${fx+x} ${fy+41+y}l${dx} ${dy} ${ex} ${ey}" fill="none" stroke="${c2}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`});
    /* 捕食者：刃の先から散って逃げる群れ。手前：切られたかけら */
    [[236,-42,-9,-3],[222,-50,-10,-6],[244,-52,-6,-8],[208,-38,-12,-1],[228,-32,-9,3]].forEach(([x,y,dx,dy])=>{near+=`<circle cx="${x}" cy="${fy+y}" r="1.6" fill="${c1}"/><line x1="${x}" y1="${fy+y}" x2="${zf(x-dx*.6)}" y2="${zf(fy+y-dy*.6)}" stroke="${c1}" stroke-width=".9" opacity=".5"/>`});
    [[372,70,7,20],[352,128,5,14],[384,24,4,10]].forEach(([x,y,s,r])=>{near+=`<polygon points="${x},${fy+y-s} ${zf(x+s*.5)},${fy+y} ${x},${zf(fy+y+s*.7)} ${zf(x-s*.4)},${fy+y}" fill="${c1}" opacity=".5" transform="rotate(${r} ${x} ${fy+y})"/>`});
    return [far,sig,near]}},

  /* マリルリ：水面の上では子を守るあわ。水面の下に、見えない大きな力 */
  184:{k:'deep',comp:'focus',sig:'守るあわと水面の下の大きな玉',draw:(c1,c2,ck,[fx,fy],u)=>{const wy=fy-64;let far='',sig='',near='';
    far+=`<defs>${zLin(u+'a',0,wy,0,wy+330,zSt(0,c1,.34)+zSt(.5,c1,.14)+zSt(1,c1,0))}${zRad(u+'b',fx-14,fy+92,170,zSt(0,c1,.05)+zSt(.72,c1,.3)+zSt(.93,c1,.62)+zSt(1,c1,0))}${zGlow(u+'c',fx-44,fy+40,90,'#fff',.3)}${zLin(u+'d',0,0,0,wy,zSt(0,c2,.3)+zSt(1,c2,0))}${zRad(u+'e',372,wy-56,26,zSt(0,'#fff',.5)+zSt(.6,c2,.3)+zSt(1,c2,.08))}${zBlur(u+'f',5)}</defs>`;
    /* 空からの光のすじ（水の中へ） */
    [[250,30],[300,22],[352,16]].forEach(([x,w],i)=>{far+=`<polygon points="${x},-10 ${x+w},-10 ${x+w+60},${wy+200} ${x+34},${wy+200}" fill="url(#${u}d)" opacity="${zf(.5-i*.1)}"/>`});
    far+=`<rect x="0" y="${wy}" width="410" height="330" fill="url(#${u}a)"/>`;
    /* 水面の下の大きな玉（ふちだけ光る） */
    sig+=`<circle cx="${fx-14}" cy="${fy+110}" r="170" fill="url(#${u}b)"/><ellipse cx="${fx-44}" cy="${fy+40}" rx="90" ry="44" fill="url(#${u}c)"/>`;
    /* 水面：光る線と波紋 */
    sig+=`<path d="M-10 ${wy}C90 ${wy-7} 170 ${wy+6} 260 ${wy-2}S360 ${wy+5} 410 ${wy-3}" fill="none" stroke="${c1}" stroke-width="1.5" opacity=".9"/><path d="M130 ${wy+7}C200 ${wy+2} 280 ${wy+12} 410 ${wy+6}" fill="none" stroke="#fff" stroke-width=".8" opacity=".5"/>`;
    [[fx-6,50,7],[fx-6,76,10],[fx-6,104,13]].forEach(([x,rx,ry],i)=>{sig+=`<ellipse cx="${x}" cy="${wy+3}" rx="${rx}" ry="${ry}" fill="none" stroke="${c1}" stroke-width="${zf(1.2-i*.3)}" opacity="${zf(.6-i*.16)}"/>`});
    /* 守るあわ：中に小さな子。あわごと、ゆっくりはずむ */
    sig+=`<g class="dvz-bob" style="--i:0"><circle cx="372" cy="${wy-56}" r="26" fill="url(#${u}e)"/><circle cx="372" cy="${wy-56}" r="26" fill="none" stroke="${c2}" stroke-width="1.3" opacity=".9"/><path d="M354 ${wy-68}a22 22 0 0 1 14 -10" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".85"/><circle cx="372" cy="${wy-50}" r="6.5" fill="${c2}" opacity=".9"/><circle cx="369" cy="${wy-53}" r="1.6" fill="#fff" opacity=".8"/></g>`;
    sig+=`<ellipse cx="372" cy="${wy-8}" rx="15" ry="2.6" fill="none" stroke="${c2}" stroke-width="1" opacity=".6"/><ellipse cx="372" cy="${wy-8}" rx="26" ry="4.4" fill="none" stroke="${c2}" stroke-width=".7" opacity=".3"/>`;
    /* 手前：上がっていくあわ */
    [[350,150,5,1],[366,100,3,2],[334,196,7,3],[380,186,4,1],[300,170,3,2]].forEach(([x,y,r,i])=>{near+=`<g class="dvz-bob" style="--i:${i}"><circle cx="${x}" cy="${fy+y}" r="${r}" fill="none" stroke="${c1}" stroke-width="1" opacity=".8"/><circle cx="${zf(x-r*.3)}" cy="${zf(fy+y-r*.3)}" r="${zf(r*.24)}" fill="#fff" opacity=".7"/></g>`});
    [[150,30],[214,22]].forEach(([x,y])=>{near+=zStar(x,y,4,c2,.5)});
    return [far,sig,near]}},

  /* ペリッパー：海と空のあいだを飛び、がけの巣へ運ぶ。雨をつれてくる */
  279:{k:'front',comp:'land',sig:'がけの巣へ届ける道すじ',draw:(c1,c2,ck,[fx,fy],u)=>{const sy=fy+62;let far='',sig='',near='';
    far+=`<defs>${zLin(u+'a',0,sy,0,sy+190,zSt(0,c1,.42)+zSt(.4,c1,.2)+zSt(1,c1,0))}${zLin(u+'b',410,0,350,0,zSt(0,c1,.55)+zSt(.6,ck,.32)+zSt(1,ck,.12))}${zHatch(u+'h',24,6,ck,.5,.7)}${zHatch(u+'r',20,9,c1,.75,.9)}${zLin(u+'m',40,0,300,0,zSt(0,'#fff',0)+zSt(.25,'#fff',1)+zSt(.8,'#fff',.7)+zSt(1,'#fff',0))}${zBlur(u+'f',9)}${zGlow(u+'g',366,fy-142,34,'#fff',.55)}${zGlow(u+'s',300,sy,120,'#fff',.22)}</defs>`;
    /* 雨雲の前線：左上から押してくる雲と雨 */
    far+=`<g filter="url(#${u}f)" opacity=".7"><ellipse cx="120" cy="34" rx="130" ry="30" fill="${c2}" opacity=".5"/><ellipse cx="210" cy="64" rx="90" ry="22" fill="${c2}" opacity=".42"/><ellipse cx="70" cy="78" rx="80" ry="20" fill="${ck}" opacity=".3"/></g>`;
    far+=`<mask id="${u}k"><rect x="40" y="60" width="260" height="${sy-60}" fill="url(#${u}m)"/></mask><g mask="url(#${u}k)"><rect class="dvz-rainf" x="20" y="40" width="300" height="${sy-20}" fill="url(#${u}r)"/></g>`;
    /* 海：水平線の光と波 */
    far+=`<ellipse cx="300" cy="${sy}" rx="120" ry="16" fill="url(#${u}s)"/><rect x="0" y="${sy}" width="410" height="190" fill="url(#${u}a)"/><line x1="0" y1="${sy}" x2="410" y2="${sy}" stroke="${c1}" stroke-width="1.1" opacity=".8"/>`;
    [[14,150,70],[30,96,120],[52,180,90],[80,60,150]].forEach(([d,x,w],i)=>{far+=`<path d="M${x} ${sy+d}q${w*.25} -4 ${w*.5} 0t${w*.5} 0" fill="none" stroke="${c1}" stroke-width="${zf(.8+i*.25)}" opacity="${zf(.55-i*.08)}"/>`});
    /* がけ：岩はだの線。上に巣の台とあかり */
    sig+=`<path d="M410 ${fy-136}L366 ${fy-136} 360 ${fy-120} 368 ${fy-80} 358 ${fy-30} 370 ${fy+10} 362 ${sy} 410 ${sy}Z" fill="url(#${u}b)"/><path d="M410 ${fy-136}L366 ${fy-136} 360 ${fy-120} 368 ${fy-80} 358 ${fy-30} 370 ${fy+10} 362 ${sy} 410 ${sy}Z" fill="url(#${u}h)"/>`;
    sig+=`<circle cx="366" cy="${fy-142}" r="34" fill="url(#${u}g)"/><path d="M352 ${fy-137}q14 6 28 0" fill="none" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="366" cy="${fy-141}" rx="4.2" ry="5.4" fill="#fff" opacity=".9"/>`;
    /* 運ぶ道すじ：海の上の休む場所から、紋章をまわって巣へ */
    sig+=`<path d="M96 ${sy-6}C150 ${sy-70} 220 ${fy-130} ${fx-30} ${fy-96}S${fx+40} ${fy-150} 356 ${fy-146}" fill="none" stroke="${c2}" stroke-width="1.5" stroke-dasharray="1 7" stroke-linecap="round" opacity=".9"/>`;
    near+=`<path d="M84 ${sy-3}h24" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="96" cy="${sy}" rx="20" ry="2.6" fill="none" stroke="${c2}" stroke-width=".8" opacity=".6"/>`;
    /* がけをのぼる上昇気流 */
    [[346,10],[338,-34]].forEach(([x,y])=>{near+=`<path d="M${x} ${fy+y}q-8 -18 0 -36" fill="none" stroke="${c2}" stroke-width=".9" stroke-linecap="round" opacity=".5"/>`});
    return [far,sig,near]}},

  /* カビゴン：食べて眠る。おなかは子どもの遊び場。山の夜、大きなおなかがゆっくり上下する */
  143:{k:'sleep',comp:'wrap',acc:'#6f9a8d',sig:'寝息をたてる大きなおなか',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const cx=fx+34,cy=fy+196,R=214;
    far+=`<defs>${zRad(u+'a',cx-40,cy-R+30,R*1.25,zSt(0,c2,.62)+zSt(.38,c2,.3)+zSt(.8,c2,.1)+zSt(1,c2,0))}${zLin(u+'b',0,0,0,fy+40,zSt(0,ck,.5)+zSt(1,ck,0))}${zGlow(u+'m',376,132,70,'#fff',.4)}${zHatch(u+'h',-28,7,c1,.5,.6)}${zBlur(u+'f',6)}${zLin(u+'r',0,cy-R-2,0,cy-R+60,zSt(0,'#fff',.75)+zSt(1,'#fff',0))}</defs>`;
    /* 夜の空・月のあかり・星 */
    far+=`<rect class="dvz-dim" x="0" y="0" width="410" height="${fy+40}" fill="url(#${u}b)"/><circle cx="376" cy="132" r="70" fill="url(#${u}m)"/><path d="M382 116a17 17 0 1 0 6 26a13.5 13.5 0 1 1 -6 -26Z" fill="#fff" opacity=".9"/>`;
    [[262,150,2.2],[300,172,1.4],[226,160,1.6],[372,84,1.8],[330,190,1.3]].forEach(([x,y,s],i)=>{far+=`<g class="dvz-zz" style="--i:${i}">${zStar(x,y,s*2.2,'#fff',.7)}</g>`});
    /* 大きなおなか：月に照らされた丸いふち。草の線 */
    sig+=`<g class="dvz-breath"><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${u}a)"/><path d="M${zf(cx-R*.86)} ${zf(cy-R*.51)}A${R} ${R} 0 0 1 ${zf(cx+R*.72)} ${zf(cy-R*.69)}" fill="none" stroke="url(#${u}r)" stroke-width="1.8" stroke-linecap="round"/><path d="M${zf(cx-R*.86)} ${zf(cy-R*.51)}A${R} ${R} 0 0 1 ${zf(cx+R*.72)} ${zf(cy-R*.69)}L${zf(cx+R*.72)} ${zf(cy-R*.3)} ${zf(cx-R*.86)} ${zf(cy-R*.1)}Z" fill="url(#${u}h)" opacity=".5"/></g>`;
    /* 寝息：紋章の上へのぼる、3つのやわらかい玉 */
    [[fx+52,-66,5],[fx+66,-88,7.5],[fx+84,-116,10.5]].forEach(([x,y,r],i)=>{sig+=`<g class="dvz-zz" style="--i:${i}"><circle cx="${x}" cy="${fy+y}" r="${r}" fill="${c2}" opacity=".3"/><circle cx="${x}" cy="${fy+y}" r="${r}" fill="none" stroke="${c2}" stroke-width="1.1" opacity=".9"/></g>`});
    /* 手前：おなかの上で遊ぶ子（はねる2つの点）と、食べのこしの木の実 */
    [[fx+62,0],[fx+78,1]].forEach(([x,i])=>{const y=cy-Math.sqrt(R*R-(x-cx)*(x-cx))-4;near+=`<g class="dvz-hop" style="--i:${i}"><circle cx="${x}" cy="${zf(y)}" r="${3.4-i*.6}" fill="${c1}"/></g><ellipse cx="${x}" cy="${zf(y+4.5)}" rx="4.5" ry="1.2" fill="${ck}" opacity=".35"/>`});
    [[372,fy+118,5],[384,fy+126,3.6],[360,fy+128,3]].forEach(([x,y,r])=>{near+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c2}" opacity=".85"/><path d="M${x} ${y-r}q2 -4 5 -4" fill="none" stroke="${c2}" stroke-width="1" stroke-linecap="round"/>`});
    return [far,sig,near]}},

  /* ミミッキュ：さびしがり。暗い部屋で古い布をかぶり、遠いあかりへ近づきたい */
  778:{k:'veil',comp:'wrap',sig:'ぬい目のある布と遠いあかり',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const lx=380,ly=128;
    far+=`<defs>${zRad(u+'a',lx,ly,300,zSt(0,ck,0)+zSt(.5,ck,.28)+zSt(1,ck,.6))}${zGlow(u+'b',lx,ly,86,c2,.7,.4)}${zLin(u+'c',lx,ly,fx-40,fy+120,zSt(0,c2,.42)+zSt(.6,c2,.12)+zSt(1,c2,0))}${zLin(u+'d',0,fy-100,0,fy+150,zSt(0,c1,.1)+zSt(.4,c1,.5)+zSt(1,c1,.1))}${zHatch(u+'h',0,5,c1,.5,.5)}${zHatch(u+'i',90,5,c1,.36,.5)}${zBlur(u+'f',4)}</defs>`;
    /* 暗い部屋。とびらのすき間のあかりと、そこから落ちる光 */
    far+=`<rect class="dvz-dim" x="0" y="0" width="410" height="520" fill="url(#${u}a)"/><circle cx="${lx}" cy="${ly}" r="86" fill="url(#${u}b)"/>`;
    far+=`<polygon points="${lx-9},${ly-28} ${lx+9},${ly-28} ${fx+96},${fy+150} ${fx-110},${fy+150}" fill="url(#${u}c)"/><rect x="${lx-9}" y="${ly-28}" width="18" height="56" rx="2" fill="${c2}" opacity=".95"/><rect x="${lx-9}" y="${ly-28}" width="18" height="56" rx="2" fill="#fff" opacity=".35"/>`;
    /* 布：紋章にかぶさる。織り目・ぬい目・ほつれたすそ */
    const top=fy-92,l=fx-84,r=fx+72,by=fy+104;
    const cloth=`M${l+18} ${top+10}Q${fx-10} ${top-22} ${r-14} ${top+8}Q${r+16} ${fy-10} ${r+6} ${by-22}l-9 14 -8 -12 -10 16 -9 -13 -11 15 -10 -14 -10 15 -9 -12 -11 14 -9 -15 -10 13 -9 -12 -9 12Q${l-14} ${fy} ${l+18} ${top+10}Z`;
    sig+=`<g class="dvz-sway"><path d="${cloth}" fill="url(#${u}d)"/><path d="${cloth}" fill="url(#${u}h)"/><path d="${cloth}" fill="url(#${u}i)"/><path d="${cloth}" fill="none" stroke="${c1}" stroke-width="1.1" opacity=".8"/>`;
    sig+=`<path d="M${fx-52} ${top+12}Q${fx-64} ${fy} ${fx-48} ${by-34}" fill="none" stroke="${c1}" stroke-width=".9" opacity=".5"/><path d="M${fx+46} ${top+10}Q${fx+62} ${fy+6} ${fx+50} ${by-36}" fill="none" stroke="${c1}" stroke-width=".9" opacity=".5"/>`;
    /* つぎはぎ：ぬい目 */
    sig+=`<path d="M${fx+26} ${fy+62}l22 -6 6 20 -22 7Z" fill="${c2}" opacity=".3"/><path d="M${fx+26} ${fy+62}l22 -6 6 20 -22 7Z" fill="none" stroke="${c2}" stroke-width="1.1" stroke-dasharray="3 2.4" opacity=".95"/><path d="M${fx-60} ${fy-64}q16 -10 32 -4" fill="none" stroke="${c2}" stroke-width="1.1" stroke-dasharray="3 2.4" opacity=".85"/></g>`;
    /* すその下から、あかりへのびる細いかげ（とどかない） */
    near+=`<path d="M${fx+40} ${by-16}C${fx+84} ${fy+40} ${fx+70} ${fy-90} ${lx-22} ${ly+62}" fill="none" stroke="${ck}" stroke-width="2.2" stroke-linecap="round" opacity=".6"/><path d="M${lx-22} ${ly+62}l5 -9M${lx-22} ${ly+62}l9 -5M${lx-22} ${ly+62}l-1 -10" fill="none" stroke="${ck}" stroke-width="1.5" stroke-linecap="round" opacity=".6"/>`;
    /* 光の中のほこり */
    [[340,150,1.4],[352,214,1],[322,110,1.1],[372,180,1.2],[300,190,.9]].forEach(([x,y,s],i)=>{near+=`<circle class="dvz-zz" style="--i:${i}" cx="${x}" cy="${y}" r="${s}" fill="#fff" opacity=".8"/>`});
    return [far,sig,near]}},

  /* ゲンガー：満月の夜、人のかげになりすまして追いこす。ひそむ所は冷える */
  94:{k:'shadow',comp:'wrap',sig:'追いこしていく、もう1つのかげ',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const mx=392,my=124,gy=fy+58;
    far+=`<defs>${zGlow(u+'a',mx,my,150,'#fff',.42,.3)}${zRad(u+'b',mx-10,my-10,40,zSt(0,'#fff',.98)+zSt(.7,'#fff',.85)+zSt(1,c2,.7))}${zLin(u+'c',fx,gy,fx-150,gy+130,zSt(0,ck,.8)+zSt(.6,ck,.4)+zSt(1,ck,0))}${zLin(u+'d',fx,gy,fx-190,gy+90,zSt(0,c1,.85)+zSt(.6,c1,.42)+zSt(1,c1,0))}${zLin(u+'e',0,gy-14,0,gy+200,zSt(0,c1,.26)+zSt(1,c1,0))}${zBlur(u+'f',8)}${zBlur(u+'g',2.2)}</defs>`;
    /* 満月と月あかり。月をよこぎるうす雲 */
    far+=`<circle cx="${mx}" cy="${my}" r="150" fill="url(#${u}a)"/><circle cx="${mx}" cy="${my}" r="38" fill="url(#${u}b)"/><circle cx="${mx-12}" cy="${my-8}" r="7" fill="${c1}" opacity=".12"/><circle cx="${mx+10}" cy="${my+12}" r="4.5" fill="${c1}" opacity=".12"/>`;
    far+=`<g filter="url(#${u}f)"><ellipse cx="${mx-40}" cy="${my+24}" rx="90" ry="9" fill="${ck}" opacity=".36"/><ellipse cx="${mx+30}" cy="${my-22}" rx="60" ry="6" fill="${ck}" opacity=".26"/></g>`;
    /* 地面：月あかりの石だたみ */
    far+=`<rect x="0" y="${gy-14}" width="410" height="214" fill="url(#${u}e)"/>`;
    [0,26,60,104].forEach((d,i)=>{far+=`<line x1="0" y1="${gy+d}" x2="410" y2="${gy+d}" stroke="${c1}" stroke-width="${zf(.6+i*.25)}" opacity="${zf(.4-i*.06)}"/>`});
    [[250,0,236,26],[322,0,318,26],[196,26,170,60],[300,26,292,60],[372,26,378,60],[120,60,80,104],[262,60,250,104],[360,60,372,104]].forEach(([a,b,c,d])=>{far+=`<line x1="${a}" y1="${gy+b}" x2="${c}" y2="${gy+d}" stroke="${c1}" stroke-width=".6" opacity=".26"/>`});
    /* 紋章のかげ（月と反対がわへ長くのびる）と、勝手にずれていくもう1つのかげ */
    sig+=`<path d="M${fx-40} ${gy}Q${fx-70} ${gy+30} ${fx-150} ${gy+108}Q${fx-110} ${gy+124} ${fx-76} ${gy+112}Q${fx-10} ${gy+50} ${fx+36} ${gy}Z" fill="url(#${u}c)" filter="url(#${u}g)"/>`;
    sig+=`<g class="dvz-slip"><path d="M${fx-46} ${gy+2}Q${fx-110} ${gy+22} ${fx-210} ${gy+70}Q${fx-180} ${gy+92} ${fx-140} ${gy+86}Q${fx-40} ${gy+44} ${fx+20} ${gy+2}Z" fill="url(#${u}d)" filter="url(#${u}g)"/><path d="M${fx-196} ${gy+70}l-14 -7M${fx-190} ${gy+76}l-17 0M${fx-188} ${gy+82}l-13 7" stroke="${c1}" stroke-width="2" stroke-linecap="round" opacity=".6"/></g>`;
    /* ひそむ所の冷たいもや */
    near+=`<g filter="url(#${u}f)"><ellipse cx="${fx-130}" cy="${gy+96}" rx="80" ry="10" fill="${c2}" opacity=".4"/><ellipse cx="${fx+20}" cy="${gy+130}" rx="110" ry="9" fill="${c2}" opacity=".3"/></g>`;
    [[fx-176,gy+52],[fx-150,gy+34],[fx-204,gy+40]].forEach(([x,y],i)=>{near+=`<g class="dvz-zz" style="--i:${i}">${zStar(x,y,3.4,c2,.8)}</g>`});
    return [far,sig,near]}},

  /* ハッサム：はがねのかたさのはさみ。はねは飛ぶためではなく、体を冷ますためにあおぐ */
  212:{k:'forge',comp:'focus',sig:'しめつける2本のはがねと放熱',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',fx,fy,150,c1,.3)}${zLin(u+'b',0,fy-106,0,fy-10,zSt(0,c2,1)+zSt(.4,'#fff',.85)+zSt(.55,c2,.9)+zSt(1,c2,.6))}${zLin(u+'c',0,fy+10,0,fy+106,zSt(0,c2,.6)+zSt(.5,c2,.9)+zSt(.62,'#fff',.7)+zSt(1,c2,1))}${zHatch(u+'h',90,3,'#fff',.3,.4)}${zGlow(u+'e',fx-34,fy-58,22,c1,.95,.4)}${zGlow(u+'g',fx-34,fy+58,22,c1,.95,.4)}${zLin(u+'v',0,fy-200,0,fy-110,zSt(0,c1,0)+zSt(1,c1,.7))}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="150" fill="url(#${u}a)"/>`;
    /* 上と下のあご：右のちょうつがいから紋章をつかむ。みがいたはがねの面・ふちの光・内がわのぎざぎざ */
    const P=(a,r)=>`${zf(fx+Math.cos(a*Math.PI/180)*r)} ${zf(fy+Math.sin(a*Math.PI/180)*r)}`;
    const jaw=(a0,a1,sg)=>{let d=`M${P(a0,104)}A104 104 0 0 ${sg>0?1:0} ${P(a1,98)}L${P(a1+sg*5,70)}`;const n=5;for(let i=1;i<=n;i++){const a=a1+(a0-a1)*i/n,am=a1+(a0-a1)*(i-.5)/n;d+=`L${P(am,62)}L${P(a,70)}`}return d+'Z'};
    sig+=`<g class="dvz-jaw dvz-jaw-u"><path d="${jaw(-10,-128,-1)}" fill="url(#${u}b)"/><path d="${jaw(-10,-128,-1)}" fill="url(#${u}h)"/><path d="M${P(-10,104)}A104 104 0 0 0 ${P(-128,98)}" fill="none" stroke="#fff" stroke-width="1.1" opacity=".75"/></g>`;
    sig+=`<g class="dvz-jaw dvz-jaw-d"><path d="${jaw(10,128,1)}" fill="url(#${u}c)"/><path d="${jaw(10,128,1)}" fill="url(#${u}h)"/><path d="M${P(10,104)}A104 104 0 0 1 ${P(128,98)}" fill="none" stroke="#fff" stroke-width="1.1" opacity=".5"/></g>`;
    sig+=`<circle cx="${fx+96}" cy="${fy}" r="13" fill="${c2}"/><circle cx="${fx+96}" cy="${fy}" r="13" fill="url(#${u}h)"/><circle cx="${fx+96}" cy="${fy}" r="13" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/><circle cx="${fx+96}" cy="${fy}" r="4.5" fill="${ck}" opacity=".7"/>`;
    /* はさむ所の熱 */
    sig+=`<circle cx="${fx-34}" cy="${fy-58}" r="22" fill="url(#${u}e)"/><circle cx="${fx-34}" cy="${fy+58}" r="22" fill="url(#${u}g)"/>`;
    /* 放熱：上へゆらぐ細い線（はねであおぐ） */
    [[fx-30,0],[fx-8,1],[fx+14,2],[fx+36,0],[fx+58,1]].forEach(([x,i])=>{near+=`<path class="dvz-vent" style="--i:${i}" d="M${x} ${fy-116}q-5 -12 0 -24t0 -24t0 -20" fill="none" stroke="url(#${u}v)" stroke-width="1.1" stroke-linecap="round"/>`});
    [[fx-46,-70],[fx-54,-62],[fx-46,70],[fx-56,62]].forEach(([x,y])=>{near+=`<circle cx="${x}" cy="${fy+y}" r="1.3" fill="${c1}"/>`});
    return [far,sig,near]}},

  /* サーナイト：心を通わせたトレーナーを、命がけで守る。小さなブラックホールを作る。未来を読む */
  282:{k:'guard',comp:'focus',sig:'包みこむ2つの弧と、そらされる危険',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',fx,fy,170,c2,.5,.42)}${zGlow(u+'b',fx,fy,96,'#fff',.3,.6)}${zLin(u+'c',fx-100,fy-90,fx+60,fy+120,zSt(0,c1,0)+zSt(.4,c1,.85)+zSt(1,c1,.1))}${zLin(u+'d',fx+110,fy-90,fx-50,fy+120,zSt(0,c2,0)+zSt(.4,c2,.9)+zSt(1,c2,.1))}${zRad(u+'e',368,fy+124,26,zSt(0,ck,.95)+zSt(.42,ck,.9)+zSt(.5,c1,.9)+zSt(.62,c1,.2)+zSt(1,c1,0))}${zBlur(u+'f',3)}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="170" fill="url(#${u}a)"/><circle cx="${fx}" cy="${fy}" r="96" fill="url(#${u}b)"/>`;
    /* 未来を読む：うすい同心の線（先のできごとの波） */
    [112,138,168].forEach((r,i)=>{far+=`<circle cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="${c1}" stroke-width=".6" stroke-dasharray="${2+i} ${8+i*3}" opacity="${zf(.5-i*.12)}"/>`});
    /* 包みこむ2組の弧：リボンのように太さが変わる */
    sig+=`<path d="M${fx-22} ${fy-104}C${fx-108} ${fy-70} ${fx-108} ${fy+60} ${fx-18} ${fy+100}C${fx-86} ${fy+50} ${fx-84} ${fy-56} ${fx-22} ${fy-104}Z" fill="url(#${u}c)"/><path d="M${fx+22} ${fy-104}C${fx+108} ${fy-70} ${fx+108} ${fy+60} ${fx+18} ${fy+100}C${fx+86} ${fy+50} ${fx+84} ${fy-56} ${fx+22} ${fy-104}Z" fill="url(#${u}d)"/>`;
    sig+=`<path d="M${fx-40} ${fy-84}C${fx-96} ${fy-40} ${fx-92} ${fy+50} ${fx-34} ${fy+84}" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/><path d="M${fx+40} ${fy-84}C${fx+96} ${fy-40} ${fx+92} ${fy+50} ${fx+34} ${fy+84}" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/>`;
    /* 小さなブラックホールと、まげられてそれていく危険の線 */
    sig+=`<circle cx="368" cy="${fy+124}" r="26" fill="url(#${u}e)"/><ellipse cx="368" cy="${fy+124}" rx="24" ry="5.5" fill="none" stroke="${c1}" stroke-width="1" opacity=".8" transform="rotate(-18 368 ${fy+124})"/>`;
    sig+=`<path d="M420 ${fy+30}C396 ${fy+60} 396 ${fy+104} 380 ${fy+116}" fill="none" stroke="${c2}" stroke-width="1.5" stroke-linecap="round" opacity=".9"/><path d="M420 ${fy+62}C404 ${fy+80} 398 ${fy+108} 384 ${fy+122}" fill="none" stroke="${c2}" stroke-width="1" stroke-linecap="round" opacity=".55"/>`;
    /* 手前：上へただよう光の粒 */
    [[fx-64,90,0],[fx+70,70,1],[fx-10,120,2],[fx+40,112,3],[fx-90,30,4],[fx+96,6,5]].forEach(([x,y,i])=>{near+=`<g class="dvz-rise" style="--i:${i}">${zStar(x,fy+y,3+(i%3),i%2?c1:c2,.9)}</g>`});
    return [far,sig,near]}},

  /* ウルガモス：火山灰で暗くなった空で、太陽の代わりになった。火の粉で寒さから救う */
  637:{k:'sun',comp:'wrap',sig:'灰の空にのぼる、もう1つの太陽',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zLin(u+'a',0,0,0,fy+60,zSt(0,ck,.62)+zSt(.6,ck,.3)+zSt(1,ck,0))}${zRad(u+'b',fx,fy,200,zSt(0,'#fff',.5)+zSt(.2,c2,.7)+zSt(.5,c2,.3)+zSt(1,c2,0))}${zBlur(u+'f',10)}${zBlur(u+'g',1.4)}${zHatch(u+'h',-16,4,ck,.4,.5)}</defs>`;
    /* 灰の空：重い雲の帯 */
    far+=`<rect class="dvz-dim" x="0" y="0" width="410" height="${fy+60}" fill="url(#${u}a)"/><g class="dvz-dim" filter="url(#${u}f)"><ellipse cx="150" cy="40" rx="170" ry="26" fill="${ck}" opacity=".55"/><ellipse cx="330" cy="96" rx="130" ry="20" fill="${ck}" opacity=".45"/><ellipse cx="90" cy="130" rx="120" ry="16" fill="${ck}" opacity=".35"/></g>`;
    far+=`<rect x="0" y="0" width="410" height="160" fill="url(#${u}h)" opacity=".5"/>`;
    /* 太陽：紋章の後ろの光と、かさ */
    sig+=`<circle cx="${fx}" cy="${fy}" r="200" fill="url(#${u}b)"/>`;
    [78,96].forEach((r,i)=>{sig+=`<circle cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="${c2}" stroke-width="${i?.7:1.3}" opacity="${i?.4:.8}"/>`});
    /* 6まいの光：花びらのように太さが変わる */
    [-150,-112,-74,-30,14,58].forEach((d,i)=>{const a=d*Math.PI/180,r1=70,r2=176-(i%2)*30,w=11;const x1=fx+Math.cos(a)*r1,y1=fy+Math.sin(a)*r1,x2=fx+Math.cos(a)*r2,y2=fy+Math.sin(a)*r2,nx=-Math.sin(a)*w,ny=Math.cos(a)*w,mx=(x1+x2)/2,my=(y1+y2)/2;
      far+=`<defs>${zLin(u+'p'+i,zf(x1),zf(y1),zf(x2),zf(y2),zSt(0,c2,.8)+zSt(.6,c2,.3)+zSt(1,c2,0))}</defs>`;
      sig+=`<path d="M${zf(x1)} ${zf(y1)}Q${zf(mx+nx)} ${zf(my+ny)} ${zf(x2)} ${zf(y2)}Q${zf(mx-nx)} ${zf(my-ny)} ${zf(x1)} ${zf(y1)}Z" fill="url(#${u}p${i})"/>`});
    /* 火の粉が降る。灰のかけら */
    [[fx-110,-40,0,2.2],[fx-60,96,1,1.8],[fx+70,110,2,2.4],[fx+92,-96,3,1.6],[fx-136,60,4,2],[fx+20,140,5,1.7],[fx-90,-110,6,1.5]].forEach(([x,y,i,r])=>{near+=`<g class="dvz-ember" style="--i:${i}"><circle cx="${x}" cy="${fy+y}" r="${r*2.4}" fill="${c2}" opacity=".25"/><circle cx="${x}" cy="${fy+y}" r="${r}" fill="${i%2?'#fff':c2}"/></g>`});
    [[250,60],[310,30],[372,150],[200,110]].forEach(([x,y])=>{near+=`<rect x="${x}" y="${y}" width="3" height="1.4" fill="${ck}" opacity=".6" transform="rotate(24 ${x} ${y})"/>`});
    return [far,sig,near]}},

  /* ギルガルド：代々の王につかえ、王の素質を見ぬく。攻めるときは剣、守るときは盾 */
  681:{k:'stance',comp:'shift',sig:'王の間の1本の剣すじと、盾の壁',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const top=fy-250;
    far+=`<defs>${zLin(u+'a',0,top,0,fy+150,zSt(0,ck,.5)+zSt(.6,ck,.2)+zSt(1,ck,0))}${zLin(u+'b',0,top,0,fy+130,zSt(0,c1,0)+zSt(.3,c1,.5)+zSt(1,c1,.06))}${zLin(u+'c',fx-170,fy+84,fx+84,fy-84,zSt(0,c1,0)+zSt(.5,c1,.7)+zSt(1,'#fff',.95))}${zGlow(u+'d',fx,fy,130,c2,.5)}${zRad(u+'e',fx,fy,112,zSt(.66,c1,0)+zSt(.86,c1,.4)+zSt(1,c1,.06))}${zHatch(u+'h',0,6,c1,.4,.5)}${zLin(u+'w',fx,top,fx,fy-60,zSt(0,c2,.5)+zSt(1,c2,0))}${zBlur(u+'f',5)}</defs>`;
    /* 王の間：奥へならぶ柱と、高い窓からの光 */
    far+=`<rect class="dvz-dim" x="0" y="${top}" width="410" height="400" fill="url(#${u}a)"/><polygon points="${fx-16},${top} ${fx+16},${top} ${fx+70},${fy-40} ${fx-70},${fy-40}" fill="url(#${u}w)"/>`;
    [[fx-150,22,.9],[fx-98,15,.6],[fx+98,15,.6],[fx+150,22,.9]].forEach(([x,w,o])=>{far+=`<rect x="${x-w/2}" y="${top}" width="${w}" height="380" fill="url(#${u}b)" opacity="${o}"/><rect x="${x-w/2}" y="${top}" width="${w}" height="380" fill="url(#${u}h)" opacity="${zf(o*.6)}"/><rect x="${x-w/2-3}" y="${fy+112}" width="${w+6}" height="4" fill="${c1}" opacity="${zf(o*.5)}"/>`});
    /* 床の赤じゅうたん（王へつづく道） */
    far+=`<polygon points="${fx-24},${fy+70} ${fx+24},${fy+70} ${fx+70},${fy+190} ${fx-70},${fy+190}" fill="${c2}" opacity=".16"/>`;
    /* 剣：まっすぐな1本の光。つば。攻めるとき（スイッチ）に強く光る */
    sig+=`<g class="dvz-blade"><circle cx="${fx}" cy="${fy}" r="130" fill="url(#${u}d)"/><path d="M${fx-170} ${fy+84}Q${fx-30} ${fy+40} ${fx+84} ${fy-84}Q${fx-10} ${fy+62} ${fx-170} ${fy+84}Z" fill="url(#${u}c)"/><path d="M${fx-120} ${fy+72}Q${fx-20} ${fy+36} ${fx+84} ${fy-84}" fill="none" stroke="#fff" stroke-width=".9" opacity=".9"/><path d="M${fx+66} ${fy-98}l30 22 -6 7 -30 -22Z" fill="${c1}" opacity=".9"/><circle cx="${fx+82}" cy="${fy-84}" r="3" fill="${c2}"/></g>`;
    /* 盾：紋章の前に立つ丸い壁。守るとき（はじめ）に強い */
    sig+=`<g class="dvz-ward"><circle cx="${fx}" cy="${fy}" r="112" fill="url(#${u}e)"/><path d="M${fx-88} ${fy-52}A102 102 0 0 0 ${fx-88} ${fy+52}" fill="none" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/><path d="M${fx+88} ${fy-52}A102 102 0 0 1 ${fx+88} ${fy+52}" fill="none" stroke="${c1}" stroke-width="2.4" stroke-linecap="round"/><path d="M${fx-76} ${fy-40}A86 86 0 0 0 ${fx-76} ${fy+40}" fill="none" stroke="${c1}" stroke-width="1" opacity=".6"/><path d="M${fx+76} ${fy-40}A86 86 0 0 1 ${fx+76} ${fy+40}" fill="none" stroke="${c1}" stroke-width="1" opacity=".6"/></g>`;
    /* 王の印：小さなひし形3つ */
    [[-16,2.6],[0,4.2],[16,2.6]].forEach(([d,s])=>{near+=`<polygon points="${fx+d},${fy-92-s} ${fx+d+s},${fy-92} ${fx+d},${fy-92+s} ${fx+d-s},${fy-92}" fill="${c2}" opacity=".95"/>`});
    return [far,sig,near]}},

  /* メタモン：見たものに変身する。思い出しながら変身すると、細かい所をまちがえる。笑うと元にもどる */
  132:{k:'copy',comp:'shift',acc:'#b48ad6',sig:'お手本と、少しまちがえた写し',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    const blob=(x,y,r,k)=>{let d='';const n=7;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,rr=r*(1+k*Math.sin(i*2.3+1)),px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr*.92;const a0=(i-.5)/n*Math.PI*2,r0=r*(1+k*Math.sin((i-.5)*2.3+1))*1.08;d+=i?`Q${zf(x+Math.cos(a0)*r0)} ${zf(y+Math.sin(a0)*r0*.92)} ${zf(px)} ${zf(py)}`:`M${zf(px)} ${zf(py)}`}return d+'Z'};
    far+=`<defs>${zGlow(u+'a',fx,fy,160,c2,.42)}${zRad(u+'b',fx-24,fy-30,120,zSt(0,'#fff',.6)+zSt(.3,c2,.6)+zSt(1,c2,.2))}${zRad(u+'c',0,0,1,zSt(0,'#fff',.7)+zSt(.4,c2,.75)+zSt(1,c2,.35))}${zBlur(u+'f',5)}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="160" fill="url(#${u}a)"/>`;
    /* お手本（点線の輪）と、写そうとしているやわらかい体：紋章の後ろでふくらむ。下にしずく */
    sig+=`<circle cx="${fx}" cy="${fy}" r="84" fill="none" stroke="${c1}" stroke-width="1.1" stroke-dasharray="2 5" opacity=".8"/>`;
    sig+=`<g class="dvz-wob"><path d="${blob(fx+6,fy+6,88,.09)}" fill="url(#${u}b)" opacity=".55"/><path d="${blob(fx+6,fy+6,88,.09)}" fill="none" stroke="${c2}" stroke-width="1.3" opacity=".9"/><path d="M${fx-58} ${fy-52}q22 -26 54 -28" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/><path d="M${fx+52} ${fy+76}q4 16 -2 22q-7 -5 -4 -20Z" fill="${c2}" opacity=".8"/><circle cx="${fx+46}" cy="${fy+112}" r="3" fill="${c2}" opacity=".7"/></g>`;
    /* 上：変身のれんしゅう。丸→四角→三角。だんだんくずれて、最後は元の姿にもどる */
    const row=[[262,0],[298,1],[334,2],[370,3]],ty=176>fy-120?fy-150:176;
    row.forEach(([x,i])=>{const y=ty;let s='';
      if(i===0)s=`<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="${c1}" stroke-width="1.2" stroke-dasharray="2 3"/>`;
      if(i===1)s=`<path d="M${x-9} ${y-9}h18q2 9 0 18q-10 3 -19 0q-1 -9 1 -18Z" fill="${c2}" opacity=".4"/><path d="M${x-9} ${y-9}h18q2 9 0 18q-10 3 -19 0q-1 -9 1 -18Z" fill="none" stroke="${c2}" stroke-width="1.2"/>`;
      if(i===2)s=`<path d="M${x} ${y-11}q8 9 11 19q-11 5 -22 1q4 -11 11 -20Z" fill="${c2}" opacity=".4"/><path d="M${x} ${y-11}q8 9 11 19q-11 5 -22 1q4 -11 11 -20Z" fill="none" stroke="${c2}" stroke-width="1.2"/>`;
      if(i===3)s=`<path d="${blob(x,y+2,9,.16)}" fill="${c2}" opacity=".7"/><path d="M${x-4} ${y-3}q3 -4 7 -4" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".8"/>`;
      near+=`<g class="dvz-zz" style="--i:${i}">${s}</g>${i<3?`<path d="M${x+15} ${y}h6m-2.4 -2.4l2.4 2.4 -2.4 2.4" fill="none" stroke="${c1}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" opacity=".7"/>`:''}`});
    return [far,sig,near]}},

  /* ドヒドイデ：12本のあしでドームを作り、その中でくらす。潮の流れを受けない。はったあとにサンゴのかけら */
  748:{k:'dome',comp:'focus',sig:'12本のあしのドームと、よけて流れる潮',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const by=fy+70,R=108;
    far+=`<defs>${zLin(u+'a',0,0,0,by+60,zSt(0,c2,.1)+zSt(.7,c2,.34)+zSt(1,c2,.1))}${zLin(u+'b',0,0,0,by,zSt(0,'#fff',.22)+zSt(1,'#fff',0))}${zRad(u+'c',fx,by,R,zSt(0,c1,.5)+zSt(.6,c1,.2)+zSt(1,c1,.04))}${zLin(u+'d',0,by-R,0,by,zSt(0,c1,1)+zSt(1,c1,.5))}${zLin(u+'s',0,by,0,by+150,zSt(0,ck,.45)+zSt(1,ck,0))}${zBlur(u+'f',6)}</defs>`;
    /* 海の中：上からさす光 */
    far+=`<rect x="0" y="0" width="410" height="${by+60}" fill="url(#${u}a)"/>`;
    [[230,26],[296,18],[350,24]].forEach(([x,w],i)=>{far+=`<polygon points="${x},-10 ${x+w},-10 ${x+w-50},${by} ${x-70},${by}" fill="url(#${u}b)" opacity="${zf(.6-i*.12)}"/>`});
    /* 潮の流れ：ドームをよけて流れる */
    [[-96,.9],[-66,.7],[-34,.5]].forEach(([d,o],i)=>{const y=by+d;far+=`<path class="dvz-flow" style="--i:${i}" d="M-10 ${y}C${fx-190} ${y} ${fx-150} ${y-(60+d*.5)} ${fx} ${by-R-18-i*12}S${fx+150} ${y} 420 ${y-6}" fill="none" stroke="${c2}" stroke-width="1.1" stroke-dasharray="14 9" stroke-linecap="round" opacity="${o}"/>`});
    /* ドーム：12本のあし（丸いかごの骨）。中はおだやか */
    sig+=`<path d="M${fx-R} ${by}A${R} ${R} 0 0 1 ${fx+R} ${by}Z" fill="url(#${u}c)"/>`;
    for(let i=0;i<12;i++){const t=(i+.5)/12*Math.PI,ex=fx-Math.cos(t)*R,k=Math.abs(Math.cos(t));sig+=`<path d="M${fx} ${by-R}Q${zf(ex)} ${zf(by-R*(.96-k*.1))} ${zf(ex)} ${by}" fill="none" stroke="url(#${u}d)" stroke-width="${zf(2.6-k*1.2)}" stroke-linecap="round" opacity="${zf(.5+k*.4)}"/><path d="M${zf(ex)} ${by}l${ex<fx?-5:5} 4" stroke="${c1}" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`}
    sig+=`<circle cx="${fx}" cy="${by-R}" r="4.6" fill="${c1}"/><path d="M${fx} ${by-R-4}v-12" stroke="${c1}" stroke-width="1.4" stroke-linecap="round"/>`;
    /* 海の底と、サンゴのかけら */
    far+=`<rect x="0" y="${by}" width="410" height="150" fill="url(#${u}s)"/>`;
    near+=`<path d="M-10 ${by+2}Q150 ${by-4} 260 ${by+3}T420 ${by}" fill="none" stroke="${c2}" stroke-width="1.2" opacity=".8"/>`;
    [[fx+124,6,4],[fx+138,12,2.6],[fx+112,14,2],[fx-136,10,3],[fx-150,5,2]].forEach(([x,y,s])=>{near+=`<path d="M${x} ${by+y}l${s} ${-s*1.4} ${s*.7} ${s*.8} ${s} ${-s*.5} ${-s*.3} ${s*1.3}Z" fill="${c2}" opacity=".85"/>`});
    /* 毒のトゲ */
    [[-70,-92],[66,-96],[104,-58]].forEach(([x,y])=>{near+=`<path d="M${fx+x} ${by+y}l${x<0?-9:9} -12" stroke="${c1}" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>`});
    return [far,sig,near]}},

  /* エルフーン：つむじ風にのってあらわれ、どんな細いすき間もくぐりぬける。白い毛玉をのこしていく */
  547:{k:'gust',comp:'wrap',sig:'すき間をぬけるつむじ風と、のこされたわた',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',330,40,190,'#fff',.36,.4)}${zLin(u+'b',400,0,170,0,zSt(0,c1,.85)+zSt(.6,c1,.55)+zSt(1,c1,.1))}${zLin(u+'c',400,0,170,0,zSt(0,c2,.95)+zSt(1,c2,.2))}${zRad(u+'p',0,0,1,zSt(0,'#fff',.95)+zSt(.6,'#fff',.5)+zSt(1,'#fff',0))}${zLin(u+'w',0,0,0,170,zSt(0,ck,.55)+zSt(1,ck,.12))}${zBlur(u+'f',3)}</defs>`;
    far+=`<circle cx="330" cy="40" r="190" fill="url(#${u}a)"/>`;
    /* 家のかべの細いすき間（右のはし）。そこから入ってくる */
    far+=`<rect x="368" y="96" width="9" height="${fy-190}" rx="2" fill="${ck}" opacity=".5"/><rect x="386" y="96" width="14" height="${fy-190}" rx="2" fill="${ck}" opacity=".5"/><rect x="377" y="96" width="9" height="${fy-190}" fill="#fff" opacity=".5"/>`;
    /* つむじ風：すき間から出て、紋章をひとまわりするリボン */
    const rib=(o,w,g,op)=>`<path d="M381 ${fy-100}C${381+o} ${fy-70} ${fx+116} ${fy-70} ${fx+96} ${fy-6}C${fx+76} ${fy+84+o} ${fx-74} ${fy+104+o} ${fx-102} ${fy+22}C${fx-122} ${fy-44} ${fx-66} ${fy-104} ${fx} ${fy-98}C${fx+40} ${fy-94} ${fx+70} ${fy-72} ${fx+78} ${fy-50}" fill="none" stroke="url(#${u}${g})" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
    sig+=`<g class="dvz-spin">${rib(0,9,'b',.9)}${rib(12,3,'c',1)}${rib(-10,1,'c',.8)}</g>`;
    /* のこされたわた：やわらかい毛玉 */
    [[fx+70,-70,12],[fx+70,96,11],[fx-52,112,13],[fx-116,34,9],[fx+26,124,7],[fx-96,-66,8]].forEach(([x,y,r],i)=>{const yy=fy+y;near+=`<g class="dvz-puff" style="--i:${i}"><circle cx="${x}" cy="${yy+1}" r="${r*1.05}" fill="${c1}" opacity=".3"/><g transform="translate(${x} ${yy}) scale(${r})"><circle r="1" fill="url(#${u}p)"/><circle cx="-.5" cy=".3" r=".62" fill="url(#${u}p)"/><circle cx=".5" cy=".34" r=".58" fill="url(#${u}p)"/></g></g>`});
    /* 葉っぱ */
    [[fx+104,-30,30],[fx-84,-30,-40]].forEach(([x,y,r])=>{near+=`<path d="M${x} ${fy+y}q7 -9 16 -6q-3 10 -16 6Z" fill="${c1}" opacity=".9" transform="rotate(${r} ${x} ${fy+y})"/>`});
    return [far,sig,near]}},

  /* バンギラス：歩くだけで山がくずれ、川がうまり、地図を書きかえることになる */
  248:{k:'quake',comp:'land',sig:'書きかえられる地図と、くずれた山',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const hy=fy-10;
    far+=`<defs>${zLin(u+'a',0,hy-190,0,hy+4,zSt(0,c1,.7)+zSt(.6,c1,.3)+zSt(1,c1,0))}${zLin(u+'b',0,hy-110,0,hy+4,zSt(0,ck,.7)+zSt(1,ck,.05))}${zHatch(u+'h',64,5,c1,.5,.6)}${zHatch(u+'s',-6,7,c1,.6,.9)}${zLin(u+'m',0,0,410,0,zSt(0,'#fff',0)+zSt(.3,'#fff',.9)+zSt(.75,'#fff',.6)+zSt(1,'#fff',0))}${zGlow(u+'g',fx,fy+44,90,c1,.5)}${zBlur(u+'f',7)}</defs>`;
    /* 奥の山なみ。右の山は上がくずれて、がれきが流れおちている */
    far+=`<path d="M120 ${hy}L170 ${hy-60} 196 ${hy-44} 240 ${hy-120} 262 ${hy-96} 290 ${hy-150} 312 ${hy-176} 330 ${hy-168} 338 ${hy-140} 356 ${hy-146} 364 ${hy-118} 384 ${hy-124} 410 ${hy-86} 410 ${hy}Z" fill="url(#${u}a)"/><path d="M312 ${hy-176}L330 ${hy-168} 338 ${hy-140} 330 ${hy-90} 300 ${hy-40} 280 ${hy}L240 ${hy} 262 ${hy-96} 290 ${hy-150}Z" fill="url(#${u}h)"/>`;
    far+=`<path d="M338 ${hy-140}L356 ${hy-146} 364 ${hy-118} 384 ${hy-124} 410 ${hy-86} 410 ${hy} 330 ${hy}Z" fill="url(#${u}b)"/>`;
    [[346,-104,6],[360,-78,8],[372,-50,5],[352,-44,4],[384,-30,7],[366,-18,4]].forEach(([x,y,s],i)=>{far+=`<polygon class="dvz-fall" style="--i:${i}" points="${x},${hy+y-s} ${x+s},${hy+y} ${x+s*.3},${hy+y+s*.8} ${x-s*.8},${hy+y+s*.2}" fill="${c1}" opacity=".85"/>`});
    /* すなあらしの帯 */
    far+=`<mask id="${u}k"><rect x="0" y="${hy-120}" width="410" height="90" fill="url(#${u}m)"/></mask><g mask="url(#${u}k)"><rect class="dvz-sand" x="-40" y="${hy-130}" width="490" height="110" fill="url(#${u}s)" opacity=".7"/></g>`;
    /* 地図：等高線。足もとで切れて、ずれて書き直されている */
    far+=`<line x1="0" y1="${hy}" x2="410" y2="${hy}" stroke="${c1}" stroke-width="1" opacity=".6"/>`;
    [[60,150,34],[60,112,22],[60,74,12]].forEach(([d,rx,ry],i)=>{const y=hy+d+i*4;sig+=`<path d="M${fx-rx} ${y}A${rx} ${ry} 0 0 1 ${fx-8} ${y-ry}" fill="none" stroke="${c2}" stroke-width="1" opacity=".75"/><path d="M${fx+6} ${y-ry+7}A${rx} ${ry} 0 0 1 ${fx+rx+10} ${y+7}" fill="none" stroke="${c2}" stroke-width="1" stroke-dasharray="5 3" opacity=".9"/>`});
    sig+=`<path d="M${fx-2} ${hy+14}l6 16 -8 12 7 16 -5 14" fill="none" stroke="${c1}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>`;
    /* 地ひびき：足もとの重い輪 */
    sig+=`<ellipse cx="${fx}" cy="${fy+44}" rx="90" ry="14" fill="url(#${u}g)"/><ellipse class="dvz-thud" cx="${fx}" cy="${fy+44}" rx="50" ry="5" fill="none" stroke="${c1}" stroke-width="1.6" opacity=".9"/><ellipse class="dvz-thud" style="--i:1" cx="${fx}" cy="${fy+46}" rx="72" ry="8" fill="none" stroke="${c1}" stroke-width=".9" opacity=".5"/>`;
    /* 川がうまる：とぎれた川の線 */
    near+=`<path d="M150 ${hy+26}q30 10 56 2t50 6" fill="none" stroke="${c2}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/><path d="M266 ${hy+36}l8 -6 6 7 9 -5" fill="none" stroke="${c1}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" opacity=".9"/>`;
    return [far,sig,near]}},

  /* コータス：こうらの中で石炭をもやす。使われなくなった炭鉱にすむ。けむりのいきおいは元気のしるし */
  324:{k:'kiln',comp:'focus',acc:'#8a8f98',sig:'こうらの中の炉と、のぼるけむり',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zRad(u+'a',fx,fy+10,150,zSt(0,'#fff',.55)+zSt(.22,c1,.75)+zSt(.6,c1,.24)+zSt(1,c1,0))}${zLin(u+'b',150,0,410,0,zSt(0,ck,0)+zSt(.5,ck,.4)+zSt(1,ck,.6))}${zHatch(u+'h',90,9,ck,.5,1)}${zRad(u+'s',0,0,1,zSt(0,'#fff',.5)+zSt(.5,c2,.6)+zSt(1,c2,0))}${zLin(u+'c',0,fy+60,0,fy+150,zSt(0,ck,.7)+zSt(1,ck,.1))}${zBlur(u+'f',5)}</defs>`;
    /* 炭鉱の中：奥は暗く、上に木のはり */
    far+=`<rect class="dvz-dim" x="150" y="${fy-150}" width="260" height="290" fill="url(#${u}b)"/><path d="M250 ${fy-104}h170" stroke="${c2}" stroke-width="7" opacity=".4"/><path d="M262 ${fy-100}v20M392 ${fy-100}v20" stroke="${c2}" stroke-width="5" opacity=".3"/>`;
    /* 炉：紋章の後ろでもえる石炭のあかり。こうらのすき間からもれる光のすじ */
    sig+=`<circle cx="${fx}" cy="${fy+10}" r="150" fill="url(#${u}a)"/>`;
    [-64,-30,0,30,64].forEach((d,i)=>{const a=(d-90)*Math.PI/180;sig+=`<line x1="${zf(fx+Math.cos(a)*62)}" y1="${zf(fy+Math.sin(a)*62)}" x2="${zf(fx+Math.cos(a)*(84+(i%2)*8))}" y2="${zf(fy+Math.sin(a)*(84+(i%2)*8))}" stroke="${c1}" stroke-width="3" stroke-linecap="round" opacity=".85"/>`});
    /* けむり：上へ、やわらかくふくらみながらのぼる */
    [[fx+60,-74,9],[fx+76,-96,13],[fx+66,-124,17],[fx+84,-156,22]].forEach(([x,y,r],i)=>{sig+=`<g class="dvz-smoke" style="--i:${i}"><g transform="translate(${x} ${fy+y}) scale(${r})"><circle r="1" fill="url(#${u}s)"/><circle cx=".7" cy=".3" r=".7" fill="url(#${u}s)"/><circle cx="-.6" cy=".4" r=".6" fill="url(#${u}s)"/></g></g>`});
    /* 足もと：石炭の層と、ほり出したかけら。火の粉 */
    near+=`<path d="M190 ${fy+96}q60 -8 110 0t110 -4V${fy+150}H190Z" fill="url(#${u}c)"/>`;
    [[fx+70,100,7],[fx+88,108,5],[fx+56,112,4],[fx-70,104,6],[fx-90,112,4]].forEach(([x,y,s])=>{near+=`<polygon points="${x-s},${fy+y} ${x-s*.3},${fy+y-s} ${x+s*.8},${fy+y-s*.6} ${x+s},${fy+y+s*.3} ${x},${fy+y+s*.7}" fill="${ck}" opacity=".85"/><line x1="${x-s*.3}" y1="${fy+y-s}" x2="${x+s*.8}" y2="${fy+y-s*.6}" stroke="${c1}" stroke-width="1" opacity=".9"/>`});
    [[fx-40,-80,0],[fx+52,-70,1],[fx-18,-104,2]].forEach(([x,y,i])=>{near+=`<circle class="dvz-zz" style="--i:${i}" cx="${x}" cy="${fy+y}" r="1.6" fill="${c1}"/>`});
    return [far,sig,near]}},

  /* タブンネ：耳のしょっかくでふれると、心臓の音で体調や気もちがわかる。2キロ先の小石の音も聞きとる */
  531:{k:'pulse',comp:'focus',acc:'#f0a8bb',sig:'ふれて聞く心臓の音と、遠い小石の音',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const px=376,py=fy-128;
    far+=`<defs>${zGlow(u+'a',fx,fy,170,c2,.46,.45)}${zGlow(u+'b',fx-112,fy+70,40,c2,.7)}${zLin(u+'c',fx,fy,fx-112,fy+70,zSt(0,c2,.95)+zSt(1,c2,.5))}${zLin(u+'d',fx,fy,px,py,zSt(0,c2,.9)+zSt(1,c2,.2))}${zBlur(u+'f',4)}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="170" fill="url(#${u}a)"/>`;
    /* 聞こえる音：紋章からひろがる、こまかい輪 */
    [74,92,114,140,170].forEach((r,i)=>{far+=`<circle class="dvz-ring" style="--i:${i}" cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="${c1}" stroke-width="${zf(1.2-i*.18)}" opacity="${zf(.7-i*.12)}"/>`});
    /* しょっかく：先がくるりと巻いた2本。1本は相手の胸に、1本は遠い音へ */
    sig+=`<path d="M${fx-50} ${fy+30}C${fx-80} ${fy+70} ${fx-96} ${fy+40} ${fx-108} ${fy+62}c-6 12 8 18 12 8c2 -6 -5 -8 -7 -3" fill="none" stroke="url(#${u}c)" stroke-width="2.6" stroke-linecap="round"/>`;
    sig+=`<path d="M${fx+36} ${fy-48}C${fx+70} ${fy-110} ${px-50} ${py+70} ${px-18} ${py+26}c7 -9 -4 -18 -10 -10c-3 5 3 8 6 5" fill="none" stroke="url(#${u}d)" stroke-width="2.2" stroke-linecap="round"/>`;
    /* ふれた相手：小さなあかりと、とくん・とくんの二重の輪 */
    sig+=`<circle cx="${fx-112}" cy="${fy+70}" r="40" fill="url(#${u}b)"/><circle cx="${fx-112}" cy="${fy+70}" r="5" fill="${c2}"/><circle class="dvz-beat" cx="${fx-112}" cy="${fy+70}" r="11" fill="none" stroke="${c2}" stroke-width="1.4"/><circle class="dvz-beat" style="--i:1" cx="${fx-112}" cy="${fy+70}" r="18" fill="none" stroke="${c2}" stroke-width=".9" opacity=".6"/>`;
    /* 遠くでころがった小石と、その小さな音 */
    near+=`<path d="M${px-6} ${py+3}q2 -8 8 -7t5 7q-6 4 -13 0Z" fill="${c1}"/><path d="M${px-12} ${py+9}h26" stroke="${c1}" stroke-width=".9" opacity=".6"/>`;
    [9,15,22].forEach((r,i)=>{near+=`<path d="M${px-r} ${py-2}a${r} ${r} 0 0 1 ${r} ${-r}" fill="none" stroke="${c1}" stroke-width="${zf(1.1-i*.25)}" stroke-linecap="round" opacity="${zf(.8-i*.2)}"/>`});
    [[fx+84,70],[fx-20,112],[fx+60,-96]].forEach(([x,y],i)=>{near+=zStar(x,fy+y,3,c2,.7)});
    return [far,sig,near]}},

  /* オニゴーリ：空気の中の水分を一瞬でこおらせる。まわりにダイヤモンドダスト。こおりのよろいで身を守る */
  362:{k:'frost',comp:'wrap',acc:'#4f74b8',sig:'こおりつく空気と、こおりのよろい',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zLin(u+'a',0,0,0,fy+140,zSt(0,c2,.56)+zSt(.6,c2,.22)+zSt(1,c2,0))}${zGlow(u+'b',fx,fy,180,'#fff',.36,.4)}${zLin(u+'c',fx-90,fy-90,fx+90,fy+90,zSt(0,'#fff',.85)+zSt(.4,c1,.6)+zSt(1,c2,.5))}${zLin(u+'d',fx+90,fy-90,fx-90,fy+90,zSt(0,c1,.75)+zSt(1,c2,.25))}${zLin(u+'e',fx+50,fy+20,410,fy+150,zSt(0,'#fff',.6)+zSt(.5,c1,.26)+zSt(1,c1,0))}${zBlur(u+'f',6)}</defs>`;
    /* ほら穴の奥：つめたい青い空気。上からたれるつらら */
    far+=`<rect x="0" y="0" width="410" height="${fy+140}" fill="url(#${u}a)"/><circle cx="${fx}" cy="${fy}" r="180" fill="url(#${u}b)"/>`;
    [[366,118],[378,150],[390,132],[262,92],[282,84]].forEach(([x,h],i)=>{far+=`<polygon points="${x-5},-6 ${x+5},-6 ${x},${h}" fill="${c1}" opacity="${zf(.5+(i%3)*.14)}"/><line x1="${x-2}" y1="-6" x2="${x}" y2="${h}" stroke="#fff" stroke-width=".6" opacity=".7"/>`});
    /* 吐く息：右下へひろがり、こおっていく */
    sig+=`<polygon points="${fx+40},${fy+28} 420,${fy+70} 420,${fy+190} ${fx+30},${fy+50}" fill="url(#${u}e)"/>`;
    /* こおりのよろい：紋章をかこむ、切り出した氷の板 */
    const pl=(a0,a1,r1,r2,g)=>{const p=(a,r)=>`${zf(fx+Math.cos(a*Math.PI/180)*r)},${zf(fy+Math.sin(a*Math.PI/180)*r)}`;return `<polygon points="${p(a0,r1)} ${p(a0+4,r2)} ${p((a0+a1)/2,r2+8)} ${p(a1-4,r2)} ${p(a1,r1)}" fill="url(#${u}${g})"/><polyline points="${p(a0+4,r2)} ${p((a0+a1)/2,r2+8)} ${p(a1-4,r2)}" fill="none" stroke="#fff" stroke-width=".9" opacity=".8"/>`};
    sig+=`<g class="dvz-armor">${pl(-152,-112,66,90,'c')}${pl(-104,-62,66,96,'d')}${pl(-54,-14,66,90,'c')}${pl(-6,34,66,94,'d')}${pl(42,82,66,88,'c')}${pl(134,172,66,86,'d')}</g>`;
    /* ダイヤモンドダスト */
    [[fx+110,-60,5],[fx+84,96,4],[fx-70,-104,3.4],[fx+130,30,3],[fx-40,116,4.4],[352,150-fy,5.4],[278,96-fy,3],[384,210-fy,3.6],[fx+60,-116,2.6]].forEach(([x,y,s],i)=>{const yy=fy+y;near+=`<g class="dvz-zz" style="--i:${i}">${zStar(x,yy,s,'#fff',.95)}</g>`});
    return [far,sig,near]}}
};
/* 検証中のポケモン：景色と言葉はあるが、依頼主の確認前なので `?dxstudy=1` のときだけ新しいページに出す */
const DVZ_STUDY=[143,778,94,212,282,637,681,132,748,547,248,324,531,362];
try{const q=new URLSearchParams(location.search).get('dxstudy');if(q==='1')localStorage.setItem('pcdxstudy','1');else if(q==='0')localStorage.removeItem('pcdxstudy');
  if(localStorage.getItem('pcdxstudy')==='1'&&typeof DXREF!=='undefined')DVZ_STUDY.forEach(n=>DXREF.add(n))}catch(e){}

/* 紋章の位置を画面で測って、景色の中心を合わせる（見出しの高さはポケモンごとにちがう：メガシンカの切りかえ・スイッチの説明など） */
let DVZ_F=null;
function dvzDraw(el,F){const no=+el.dataset.id,I=DVZ_ID[no];if(!I)return;const L=I.draw('var(--z1)','var(--z2)','var(--zk)',F,'z'+no);
  const a=el.querySelector('.dvz-far'),b=el.querySelector('.dvz-sig'),c=el.querySelector('.dvz-near');if(a&&b&&c){a.innerHTML=L[0];b.innerHTML=L[1];c.innerHTML=L[2]}
  el.style.setProperty('--fx',F[0]+'px');el.style.setProperty('--fy',F[1]+'px');el.dataset.f=F.join(',')}
function dvzFit(){const el=document.querySelector('#view .dxd-h.dxd-v>.dvz-env.dvz-own'),em=document.querySelector('#view .dvz-por .dvz-em');if(!el||!em)return;
  const r=el.getBoundingClientRect(),e=em.getBoundingClientRect();if(!r.width||!e.width)return;
  const k=Math.max(r.width/400,r.height/520),x0=r.right-400*k,F=[Math.round((e.left+e.width/2-x0)/k),Math.round((e.top+e.height/2-r.top)/k)];
  if(F[0]<200||F[0]>380||F[1]<150||F[1]>470)return;DVZ_F=F;
  const cur=(el.dataset.f||'').split(',').map(Number);if(Math.abs(cur[0]-F[0])<3&&Math.abs(cur[1]-F[1])<3)return;dvzDraw(el,F)}
let _dvzT=0;const dvzFitSoon=()=>{if(typeof requestAnimationFrame==='function')requestAnimationFrame(dvzFit)};
if(typeof window!=='undefined')window.addEventListener('resize',()=>{clearTimeout(_dvzT);_dvzT=setTimeout(dvzFit,160)});

/* ---- 編集部の言葉 ----
   v＝ひとこと（図鑑の説明をもとにした、その子の言い方）。role・head＝いまのおすすめの型を見てから出す事実。
   B＝型のたしかめ（has：技がすべて入っている／ab：特性／it：持ち物）。当てはまらなければ null を返し、自動の文（dsHeadline）にもどる。 */
function dvxB(M){const sv=M.sv||{},mv=(sv.mv||[]).filter(x=>x&&x.id!=null),nm=mv.map(x=>mName(x.id)),q=M.form||M.p;
  return {q,s:q.s,has:(...a)=>a.every(n=>nm.includes(n)),any:(...a)=>a.some(n=>nm.includes(n)),ab:n=>!!sv.ab&&sv.ab.n===n,it:n=>!!sv.it&&sv.it.n===n,
    ty:()=>{const t=[];mv.forEach(x=>{const i=mvInfo(x.id);if(i&&i.pow>0&&i.t&&!t.includes(i.t))t.push(i.t)});return t}}}
const dvxAtkLine=(B,k,lab)=>{const t=B.ty();return t.length?`${lab}${B.s[k]}から、${t.slice(0,3).join('・')}の技で攻める。`:null};
const DVX_ED={
  445:{v:['速さも火力も。','戦い方は、ひとつじゃない。'],
    role:B=>B.has('ステルスロック')&&B.it('きあいのタスキ')?'先発で場を作る役':B.it('こだわりスカーフ')?'上から攻める役':null,
    head:B=>B.has('ステルスロック','じしん')&&B.it('きあいのタスキ')?'きあいのタスキで1発は耐え、ステルスロックをまいてから、じしんで削る。':B.it('こだわりスカーフ')&&B.has('じしん')?`こだわりスカーフで素早さを上げ、攻撃${B.s[1]}のじしんを先に入れる。`:null},
  184:{v:['小さな体に、','大きな力。'],
    head:B=>B.ab('ちからもち')&&B.has('はらだいこ','アクアジェット')?'ちからもちで攻撃は2倍。はらだいこのあとは、アクアジェットで先に動く。':null},
  279:{v:['雨をつれて、','仲間のもとへ。'],
    head:B=>!B.ab('あめふらし')?null:B.has('とんぼがえり')?'場に出るだけで雨。とんぼがえりで、雨で強くなる仲間と交代する。':B.has('おいかぜ')?'場に出るだけで雨。おいかぜで、味方の素早さも上げる。':null},
  143:{v:['食べて、寝て、','びくともしない。'],
    role:B=>B.has('あくび')?'受けて流す役':null,
    head:B=>B.has('あくび')?`HP${B.s[0]}の体で受け、あくびで相手に「交代か、ねむってしまうか」をせまる。${B.it('たべのこし')?'たべのこしで少しずつ回復。':''}`:dvxAtkLine(B,1,'攻撃')},
  778:{v:['近づきたくて、','布をかぶった。'],
    head:B=>!B.ab('ばけのかわ')?null:B.has('つるぎのまい','かげうち')?'ばけのかわで1回は攻撃を防ぐ。そのすきにつるぎのまい、かげうちで先に動く。':B.has('かげうち')?'ばけのかわで1回は攻撃を防ぐ。先に動けるかげうちで、とどめをさす。':null},
  94:{v:['気づけば、','すぐ後ろに。'],
    role:B=>B.has('でんじは','たたりめ')?'じゃまをして崩す役':null,
    head:B=>B.has('でんじは','たたりめ')?`でんじはでまひさせた相手には、たたりめの威力が2倍。${B.it('きあいのタスキ')?'きあいのタスキで1発は耐える。':''}`:B.has('トリックルーム')?`特攻${B.s[3]}・素早さ${B.s[5]}。速さで押すことも、トリックルームで順番をひっくり返すこともできる。`:null},
  212:{v:['かたい体で、','一手先に。'],
    role:B=>B.has('とんぼがえり','はねやすめ')?'交代しながら戦う役':null,
    head:B=>B.ab('テクニシャン')&&B.has('バレットパンチ')?`テクニシャンで、先に動けるバレットパンチが1.5倍。${B.has('とんぼがえり')?'とんぼがえりで交代しながら戦う。':''}`:dvxAtkLine(B,1,'攻撃')},
  282:{v:['守りたい人が、','いるから。'],
    head:B=>B.has('めいそう','ムーンフォース')?`めいそうで特攻と特防を上げ、ムーンフォースで押す。${B.ab('トレース')?'トレースで、相手の特性を写す。':''}`:B.has('ムーンフォース')&&B.ab('トレース')?`特攻${B.s[3]}のムーンフォース。トレースで、相手の特性を写す。`:null},
  637:{v:['灰の空に、','太陽がのぼる。'],
    head:B=>B.has('ちょうのまい')?'ちょうのまい1回で、特攻・特防・素早さが上がる。舞うほど、先に動いて押せる。':dvxAtkLine(B,3,'特攻')},
  681:{v:['盾でうけ、','剣でかえす。'],
    role:B=>B.ab('バトルスイッチ')&&!B.has('つるぎのまい')?'姿を切りかえて戦う役':null,
    head:B=>B.ab('バトルスイッチ')&&B.has('キングシールド')?'攻撃技を使うと剣の姿に、キングシールドで盾の姿にもどる。姿で、攻めと守りの数字が入れかわる。':null},
  132:{v:['きみになる。','だいたい、ね。'],
    role:B=>B.ab('かわりもの')?'相手に変身する役':null,
    head:B=>B.ab('かわりもの')?`場に出ると、目の前の相手に変身する。能力の上がり方も写す。${B.it('こだわりスカーフ')?'こだわりスカーフで、同じ相手より先に動く。':''}`:null},
  748:{v:['12本のあしが、','わが家になる。'],
    role:B=>B.any('じこさいせい','どくどく')?'受けてねばる役':'守りのかたい役',
    head:B=>B.has('どくどく')?`防御${B.s[2]}・特防${B.s[4]}で受け、どくどくで少しずつ削る。${B.ab('さいせいりょく')?'交代するたび、さいせいりょくでHPが回復。':''}`:B.has('とびかかる')?`防御${B.s[2]}・特防${B.s[4]}。とびかかるで、相手の攻撃を下げる。`:null},
  547:{v:['風にのって、','いたずらしに。'],
    role:B=>B.ab('いたずらごころ')?'先に動いてじゃまする役':null,
    head:B=>!B.ab('いたずらごころ')?null:B.has('おいかぜ')?'いたずらごころで、おいかぜを先に出せる。味方の素早さが上がる。':B.has('アンコール','ちょうはつ')?'いたずらごころで、変化技を先に出せる。アンコールとちょうはつで、相手の動きをしばる。':null},
  248:{v:['歩けば、','地図が変わる。'],
    head:B=>B.ab('すなおこし')?'場に出るだけで砂嵐。砂嵐の中では、いわタイプの特防が1.5倍になる。':null},
  324:{v:['こうらの中に、','小さな炉。'],
    head:B=>!B.ab('ひでり')?null:B.has('あくび','ステルスロック')?'場に出るだけで晴れ。あくびとステルスロックで、後ろの仲間が動きやすい場を作る。':B.has('ふんか')?'場に出るだけで晴れ。HPが多いほど強いふんかを、晴れで1.5倍にして撃つ。':null},
  531:{v:['心臓の音で、','きもちがわかる。'],
    role:B=>B.any('いのちのしずく','でんじは')?'味方をささえる役':null,
    head:B=>B.has('でんじは','いのちのしずく')?`でんじはで相手を遅くし、いのちのしずくで回復する。${B.ab('さいせいりょく')?'交代するたび、さいせいりょくでもHPが回復。':''}`:B.ab('さいせいりょく')?`HP${B.s[0]}と、交代で回復するさいせいりょく。${B.ty().filter(t=>t!=='ノーマル').slice(0,2).join('・')}の技で、相手の弱点をつく。`:null},
  362:{v:['吐く息ひとつで、','空気がこおる。'],
    role:B=>B.any('まきびし','ひかりのかべ')?'場を作る役':null,
    head:B=>B.has('ひかりのかべ','まきびし','ちょうはつ')?'ひかりのかべとまきびしで場を作り、ちょうはつで相手の変化技を止める。':B.has('ふぶき','フリーズドライ')?'ふぶきは相手2匹に当たる。フリーズドライは、みずタイプにもばつぐん。':null}
};
const dvxEd=q=>DVX_ED[q.base||q.no]||null;
const dvxVoice=q=>{const e=dvxEd(q);return e?e.v:null};
/* 役わりの札と事実の一文：編集部の言葉が型に合うときだけそれを、合わなければ自動の文 */
function dvxRole(M,A){const e=dvxEd(M.form||M.p);let r=null;try{r=e&&e.role?e.role(dvxB(M)):null}catch(x){}return r||DS_ARCHN[A.k](A.k==='weather'?A.w:A.side)}
function dvxHead(M,A){const e=dvxEd(M.form||M.p);let h=null;try{h=e&&e.head?e.head(dvxB(M)):null}catch(x){}return h||dsHeadline(M,A)}
