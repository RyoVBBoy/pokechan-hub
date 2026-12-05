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

/* ---- 素材（2026/12/05 依頼主「線と色のグラデーションだけでなく、金属・水・布・氷・土・火・かげ・空気の光を」）----
   形に「高さ」（細かいでこぼこ）を持たせ、右上の1つの光で照らして、かげとつやを計算で出す（SVG の光のフィルター）。画像は使わない。
   考え方は商品写真の光から：金属＝面に明るさの帯が流れる（均一に光らせない）／氷・ガラス＝後ろからの光で透ける＋するどい点の光／布・岩＝横からの光でおうとつを出す。
   zMat(id,種類)＝形そのものに素材をつける。zOv(id,種類)＝色の面を、きり・水の中の光のあみ・写真のつぶに変える。
   光の向き ZA は全ポケモン共通（右上）。動かす部品には付けない（描き直しが重いので）。 */
const ZA=305;
const ZM={
  metal:{n:'0.012 0.9',o:2,s:3,a:[1,0],d:[.6,.86,50],e:[2,4.5,.9,26,42]},
  stone:{n:'0.09 0.12',o:4,s:5,a:[1.2,-.1],d:[2.2,1.12,48]},
  rock:{n:'0.034 0.05',o:5,s:8,a:[1.4,-.2],d:[4.6,1.24,36]},
  sand:{n:'0.02 0.16',o:3,s:9,a:[1.2,-.1],d:[2.4,1.14,40]},
  coal:{n:'0.05 0.07',o:4,s:2,a:[1.6,-.3],d:[5,1.05,32],p:[6,.8,22,36]},
  fur:{n:'0.42 0.8',o:2,s:6,a:[1,0],d:[1.5,1.12,54]},
  silk:{n:'0.006 0.022',o:2,s:11,a:[1.5,-.2],d:[8,1.12,50],p:[8,.42,16,42]},
  wood:{n:'0.9 0.014',o:2,s:7,a:[1,0],d:[1.2,1.1,56]},
  ice:{t:'turbulence',n:'0.018 0.03',o:3,s:4,a:[2.2,-.25],p:[6,1.25,38,48],e:[3,7,1.1,22,40]},
  gel:{e:[3.2,8,1.15,30,46]},
  water:{n:'0.009 0.05',o:2,s:6,a:[1.6,-.3],p:[9,1,26,30]}
};
function zMat(id,kind){const K=ZM[kind];let h=`<filter id="${id}" x="-6%" y="-6%" width="112%" height="112%" color-interpolation-filters="sRGB">`,cur='SourceGraphic';
  const L=el=>`<feDistantLight azimuth="${ZA}" elevation="${el}"/>`;
  if(kind==='cloth'){/* たて糸・よこ糸＋ゆるいしわ */
    h+=`<feTurbulence type="fractalNoise" baseFrequency="1.3 0.05" numOctaves="1" seed="2" result="a"/><feTurbulence type="fractalNoise" baseFrequency="0.05 1.3" numOctaves="1" seed="5" result="b"/><feComposite in="a" in2="b" operator="arithmetic" k1="0" k2=".5" k3=".5" k4="0" result="w"/><feTurbulence type="fractalNoise" baseFrequency="0.007 0.013" numOctaves="2" seed="11" result="f"/><feComposite in="w" in2="f" operator="arithmetic" k1="0" k2=".22" k3="1.15" k4="-.2" result="wf"/><feColorMatrix in="wf" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="h"/><feDiffuseLighting in="h" surfaceScale="6" diffuseConstant="1.16" lighting-color="#fff" result="d">${L(50)}</feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.12" k2="0" k3="0" k4="0" result="lit"/><feComposite in="lit" in2="SourceAlpha" operator="in"/></filter>`;return h}
  if(K.n){h+=`<feTurbulence type="${K.t||'fractalNoise'}" baseFrequency="${K.n}" numOctaves="${K.o}" seed="${K.s}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${K.a[0]} 0 0 0 ${K.a[1]}" result="h"/>`}
  if(K.d){h+=`<feDiffuseLighting in="h" surfaceScale="${K.d[0]}" diffuseConstant="${K.d[1]}" lighting-color="#fff" result="d">${L(K.d[2])}</feDiffuseLighting><feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.14" k2="0" k3="0" k4="0" result="lit"/>`;cur='lit'}
  if(K.p){h+=`<feSpecularLighting in="h" surfaceScale="${K.p[0]}" specularConstant="${K.p[1]}" specularExponent="${K.p[2]}" lighting-color="#fff" result="sp">${L(K.p[3])}</feSpecularLighting><feComposite in="sp" in2="SourceAlpha" operator="in" result="sp2"/><feComposite in="${cur}" in2="sp2" operator="arithmetic" k1="0" k2="1" k3=".9" k4="0" result="l2"/>`;cur='l2'}
  if(K.e){h+=`<feGaussianBlur in="SourceAlpha" stdDeviation="${K.e[0]}" result="eb"/><feSpecularLighting in="eb" surfaceScale="${K.e[1]}" specularConstant="${K.e[2]}" specularExponent="${K.e[3]}" lighting-color="#fff" result="es">${L(K.e[4])}</feSpecularLighting><feComposite in="es" in2="SourceAlpha" operator="in" result="es2"/><feComposite in="${cur}" in2="es2" operator="arithmetic" k1="0" k2="1" k3=".85" k4="0" result="l3"/>`;cur='l3'}
  return h+`<feComposite in="${cur}" in2="SourceAlpha" operator="in"/></filter>`}
/* 色の面を素材に変える：fog＝きり・雲・けむり（bf＝細かさ、g＝濃さ）／caus＝水の中の光のあみ／fire＝ゆらぐ炎／fluff＝ふわふわのふち */
function zOv(id,kind,bf,seed,g){
  if(kind==='fog')return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${bf||'0.006 0.012'}" numOctaves="4" seed="${seed||12}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 ${g||2.4} ${zf(-(g||2.4)*.44)}" result="c"/><feComposite in="SourceGraphic" in2="c" operator="in"/></filter>`;
  if(kind==='caus')return `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency="${bf||'0.02 0.028'}" numOctaves="2" seed="${seed||9}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 -11 0 0 0 2.1" result="c"/><feGaussianBlur in="c" stdDeviation=".8" result="cb"/><feComposite in="SourceGraphic" in2="cb" operator="in"/></filter>`;
  if(kind==='fire')return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${bf||'0.02 0.034'}" numOctaves="3" seed="${seed||7}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${g||26}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="1.2"/></filter>`;
  if(kind==='fluff')return `<filter id="${id}" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${bf||'0.07 0.07'}" numOctaves="3" seed="${seed||4}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${g||9}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation=".7"/></filter>`;
  return ''}
/* 写真のつぶ（全ポケモン共通。景色をなじませる） */
const zGrain=u=>`<defs><filter id="${u}Z" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.15" numOctaves="1" seed="1"/><feColorMatrix type="matrix" values="0 0 0 0 .5 0 0 0 0 .5 0 0 0 0 .5 0 0 0 .7 -.3"/></filter></defs><rect class="dvz-grain" x="0" y="0" width="410" height="520" filter="url(#${u}Z)"/>`;
/* 景色の3層＋つぶ */
function dvzL(I,c1,c2,ck,F,u){const L=I.draw(c1,c2,ck,F,u);return [L[0],L[1],L[2]+zGrain(u)]}

const DVZ_ID={
  /* ガブリアス：火山の山にすみ、風の刃を引いて獲物へ飛びこむ */
  445:{k:'dive',comp:'land',sig:'風の刃と火山の山',draw:(c1,c2,ck,[fx,fy],u)=>{const hy=fy-16;let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',350,hy-110,190,c2,.5)}${zLin(u+'b',0,hy-170,0,hy+6,zSt(0,c2,.62)+zSt(.7,c2,.2)+zSt(1,c2,0))}${zLin(u+'c',0,hy-90,0,hy+10,zSt(0,ck,.5)+zSt(1,ck,0))}${zLin(u+'d',0,hy,0,hy+210,zSt(0,c2,.3)+zSt(1,c2,0))}${zMat(u+'M','rock')}${zOv(u+'G','fog','0.012 0.02',3,2.6)}${zLin(u+'q',0,hy-230,0,hy-120,zSt(0,c2,0)+zSt(.6,c2,.5)+zSt(1,c2,0))}${zBlur(u+'f',7)}${zGlow(u+'e',fx,fy+41,74,c2,.55)}</defs>`;
    far+=`<rect x="150" y="${hy-300}" width="260" height="310" fill="url(#${u}a)"/>`;
    /* 奥の山（火口の上にうすいけむり）→ 手前の山（かげ） */
    far+=`<ellipse cx="352" cy="${hy-176}" rx="30" ry="9" fill="${c2}" opacity=".3" filter="url(#${u}f)"/>`;
    far+=`<path d="M160 ${hy}L214 ${hy-30} 240 ${hy-24} 276 ${hy-70} 304 ${hy-102} 322 ${hy-92} 340 ${hy-140} 348 ${hy-158} 356 ${hy-152} 364 ${hy-158} 384 ${hy-120} 410 ${hy-100} 410 ${hy}Z" fill="url(#${u}b)" filter="url(#${u}M)"/>`;
    far+=`<path d="M250 ${hy}L292 ${hy-34} 318 ${hy-26} 352 ${hy-66} 376 ${hy-52} 410 ${hy-78} 410 ${hy}Z" fill="url(#${u}c)" filter="url(#${u}M)"/><rect x="240" y="${hy-230}" width="170" height="110" fill="url(#${u}q)" filter="url(#${u}G)"/>`;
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
    far+=`<defs>${zLin(u+'a',0,wy,0,wy+330,zSt(0,c1,.34)+zSt(.5,c1,.14)+zSt(1,c1,0))}${zRad(u+'b',fx-14,fy+92,170,zSt(0,c1,.05)+zSt(.72,c1,.3)+zSt(.93,c1,.62)+zSt(1,c1,0))}${zGlow(u+'c',fx-44,fy+40,90,'#fff',.3)}${zLin(u+'d',0,0,0,wy,zSt(0,c2,.3)+zSt(1,c2,0))}${zRad(u+'e',372,wy-56,26,zSt(0,'#fff',.5)+zSt(.6,c2,.3)+zSt(1,c2,.08))}${zBlur(u+'f',5)}${zMat(u+'W','water')}${zOv(u+'C','caus')}${zMat(u+'L','gel')}${zLin(u+'q',214,0,330,0,zSt(0,'#fff',0)+zSt(1,'#fff',.5))}${zLin(u+'v',0,wy-3,0,wy+30,zSt(0,c1,.5)+zSt(1,c1,0))}</defs>`;
    /* 空からの光のすじ（水の中へ） */
    [[250,30],[300,22],[352,16]].forEach(([x,w],i)=>{far+=`<polygon points="${x},-10 ${x+w},-10 ${x+w+60},${wy+200} ${x+34},${wy+200}" fill="url(#${u}d)" opacity="${zf(.5-i*.1)}"/>`});
    far+=`<rect x="0" y="${wy}" width="410" height="330" fill="url(#${u}a)"/><rect class="dvz-caus" x="214" y="${wy+8}" width="196" height="240" fill="url(#${u}q)" filter="url(#${u}C)"/><rect x="150" y="${wy-3}" width="260" height="34" fill="url(#${u}v)" filter="url(#${u}W)"/>`;
    /* 水面の下の大きな玉（ふちだけ光る） */
    sig+=`<circle cx="${fx-14}" cy="${fy+110}" r="170" fill="url(#${u}b)" filter="url(#${u}L)"/><ellipse cx="${fx-44}" cy="${fy+40}" rx="90" ry="44" fill="url(#${u}c)"/>`;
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
    far+=`<defs>${zLin(u+'a',0,sy,0,sy+190,zSt(0,c1,.42)+zSt(.4,c1,.2)+zSt(1,c1,0))}${zLin(u+'b',410,0,350,0,zSt(0,c1,.55)+zSt(.6,ck,.32)+zSt(1,ck,.12))}${zMat(u+'M','rock')}${zMat(u+'W','water')}${zOv(u+'G','fog','0.008 0.02',5,2.8)}${zLin(u+'q',0,0,0,130,zSt(0,c2,.7)+zSt(.7,c2,.4)+zSt(1,c2,0))}${zHatch(u+'r',20,9,c1,.75,.9)}${zLin(u+'m',40,0,300,0,zSt(0,'#fff',0)+zSt(.25,'#fff',1)+zSt(.8,'#fff',.7)+zSt(1,'#fff',0))}${zBlur(u+'f',9)}${zGlow(u+'g',366,fy-142,34,'#fff',.55)}${zGlow(u+'s',300,sy,120,'#fff',.22)}</defs>`;
    /* 雨雲の前線：左上から押してくる雲と雨 */
    far+=`<g filter="url(#${u}f)" opacity=".7"><ellipse cx="120" cy="34" rx="130" ry="30" fill="${c2}" opacity=".5"/><ellipse cx="210" cy="64" rx="90" ry="22" fill="${c2}" opacity=".42"/><ellipse cx="70" cy="78" rx="80" ry="20" fill="${ck}" opacity=".3"/></g><rect x="0" y="0" width="330" height="130" fill="url(#${u}q)" filter="url(#${u}G)"/>`;
    far+=`<mask id="${u}k"><rect x="40" y="60" width="260" height="${sy-60}" fill="url(#${u}m)"/></mask><g mask="url(#${u}k)"><rect class="dvz-rainf" x="20" y="40" width="300" height="${sy-20}" fill="url(#${u}r)"/></g>`;
    /* 海：水平線の光と波 */
    far+=`<ellipse cx="300" cy="${sy}" rx="120" ry="16" fill="url(#${u}s)"/><rect x="0" y="${sy}" width="410" height="190" fill="url(#${u}a)" filter="url(#${u}W)"/><line x1="0" y1="${sy}" x2="410" y2="${sy}" stroke="${c1}" stroke-width="1.1" opacity=".8"/>`;
    [[14,150,70],[30,96,120],[52,180,90],[80,60,150]].forEach(([d,x,w],i)=>{far+=`<path d="M${x} ${sy+d}q${w*.25} -4 ${w*.5} 0t${w*.5} 0" fill="none" stroke="${c1}" stroke-width="${zf(.8+i*.25)}" opacity="${zf(.55-i*.08)}"/>`});
    /* がけ：岩はだの線。上に巣の台とあかり */
    sig+=`<path d="M410 ${fy-136}L366 ${fy-136} 360 ${fy-120} 368 ${fy-80} 358 ${fy-30} 370 ${fy+10} 362 ${sy} 410 ${sy}Z" fill="url(#${u}b)" filter="url(#${u}M)"/>`;
    sig+=`<circle cx="366" cy="${fy-142}" r="34" fill="url(#${u}g)"/><path d="M352 ${fy-137}q14 6 28 0" fill="none" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="366" cy="${fy-141}" rx="4.2" ry="5.4" fill="#fff" opacity=".9"/>`;
    /* 運ぶ道すじ：海の上の休む場所から、紋章をまわって巣へ */
    sig+=`<path d="M96 ${sy-6}C150 ${sy-70} 220 ${fy-130} ${fx-30} ${fy-96}S${fx+40} ${fy-150} 356 ${fy-146}" fill="none" stroke="${c2}" stroke-width="1.5" stroke-dasharray="1 7" stroke-linecap="round" opacity=".9"/>`;
    near+=`<path d="M84 ${sy-3}h24" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="96" cy="${sy}" rx="20" ry="2.6" fill="none" stroke="${c2}" stroke-width=".8" opacity=".6"/>`;
    /* がけをのぼる上昇気流 */
    [[346,10],[338,-34]].forEach(([x,y])=>{near+=`<path d="M${x} ${fy+y}q-8 -18 0 -36" fill="none" stroke="${c2}" stroke-width=".9" stroke-linecap="round" opacity=".5"/>`});
    return [far,sig,near]}},

  /* カビゴン：食べて眠る。おなかは子どもの遊び場。山の夜、大きなおなかがゆっくり上下する */
  143:{k:'sleep',comp:'wrap',acc:'#6f9a8d',sig:'寝息をたてる大きなおなか',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const cx=fx+34,cy=fy+196,R=214;
    far+=`<defs>${zRad(u+'a',cx-40,cy-R+30,R*1.25,zSt(0,c2,.62)+zSt(.38,c2,.3)+zSt(.8,c2,.1)+zSt(1,c2,0))}${zLin(u+'b',0,0,0,fy+40,zSt(0,ck,.5)+zSt(1,ck,0))}${zGlow(u+'m',376,132,70,'#fff',.4)}${zHatch(u+'h',-28,7,c1,.5,.6)}${zMat(u+'M','fur')}${zOv(u+'G','fog','0.007 0.016',8,2.5)}${zLin(u+'q',0,fy-40,0,fy+70,zSt(0,c2,0)+zSt(.5,c2,.4)+zSt(1,c2,0))}${zBlur(u+'f',6)}${zLin(u+'r',0,cy-R-2,0,cy-R+60,zSt(0,'#fff',.75)+zSt(1,'#fff',0))}</defs>`;
    /* 夜の空・月のあかり・星 */
    far+=`<rect class="dvz-dim" x="0" y="0" width="410" height="${fy+40}" fill="url(#${u}b)"/><circle cx="376" cy="132" r="70" fill="url(#${u}m)"/><path d="M382 116a17 17 0 1 0 6 26a13.5 13.5 0 1 1 -6 -26Z" fill="#fff" opacity=".9"/>`;
    [[262,150,2.2],[300,172,1.4],[226,160,1.6],[372,84,1.8],[330,190,1.3]].forEach(([x,y,s],i)=>{far+=`<g class="dvz-zz" style="--i:${i}">${zStar(x,y,s*2.2,'#fff',.7)}</g>`});
    /* 大きなおなか：月に照らされた丸いふち。草の線 */
    sig+=`<g class="dvz-breath"><circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#${u}a)" filter="url(#${u}M)"/><path d="M${zf(cx-R*.86)} ${zf(cy-R*.51)}A${R} ${R} 0 0 1 ${zf(cx+R*.72)} ${zf(cy-R*.69)}" fill="none" stroke="url(#${u}r)" stroke-width="1.8" stroke-linecap="round"/><path d="M${zf(cx-R*.86)} ${zf(cy-R*.51)}A${R} ${R} 0 0 1 ${zf(cx+R*.72)} ${zf(cy-R*.69)}L${zf(cx+R*.72)} ${zf(cy-R*.3)} ${zf(cx-R*.86)} ${zf(cy-R*.1)}Z" fill="url(#${u}h)" opacity=".5"/></g>`;
    /* 寝息：紋章の上へのぼる、3つのやわらかい玉 */
    [[fx+52,-66,5],[fx+66,-88,7.5],[fx+84,-116,10.5]].forEach(([x,y,r],i)=>{sig+=`<g class="dvz-zz" style="--i:${i}"><circle cx="${x}" cy="${fy+y}" r="${r}" fill="${c2}" opacity=".3"/><circle cx="${x}" cy="${fy+y}" r="${r}" fill="none" stroke="${c2}" stroke-width="1.1" opacity=".9"/></g>`});
    /* 手前：おなかの上で遊ぶ子（はねる2つの点）と、食べのこしの木の実 */
    [[fx+62,0],[fx+78,1]].forEach(([x,i])=>{const y=cy-Math.sqrt(R*R-(x-cx)*(x-cx))-4;near+=`<g class="dvz-hop" style="--i:${i}"><circle cx="${x}" cy="${zf(y)}" r="${3.4-i*.6}" fill="${c1}"/></g><ellipse cx="${x}" cy="${zf(y+4.5)}" rx="4.5" ry="1.2" fill="${ck}" opacity=".35"/>`});
    [[372,fy+118,5],[384,fy+126,3.6],[360,fy+128,3]].forEach(([x,y,r])=>{near+=`<circle cx="${x}" cy="${y}" r="${r}" fill="${c2}" opacity=".85"/><path d="M${x} ${y-r}q2 -4 5 -4" fill="none" stroke="${c2}" stroke-width="1" stroke-linecap="round"/>`});
    far+=`<rect x="170" y="${fy-40}" width="240" height="110" fill="url(#${u}q)" filter="url(#${u}G)"/>`;
    return [far,sig,near]}},

  /* ミミッキュ：さびしがり。暗い部屋で古い布をかぶり、遠いあかりへ近づきたい */
  778:{k:'veil',comp:'wrap',sig:'ぬい目のある布と遠いあかり',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const lx=380,ly=128;
    far+=`<defs>${zRad(u+'a',lx,ly,300,zSt(0,ck,0)+zSt(.5,ck,.28)+zSt(1,ck,.6))}${zGlow(u+'b',lx,ly,86,c2,.7,.4)}${zLin(u+'c',lx,ly,fx-40,fy+120,zSt(0,c2,.42)+zSt(.6,c2,.12)+zSt(1,c2,0))}${zLin(u+'d',0,fy-100,0,fy+150,zSt(0,c1,.34)+zSt(.4,c1,.72)+zSt(1,c1,.3))}${zMat(u+'M','cloth')}${zBlur(u+'f',4)}</defs>`;
    /* 暗い部屋。とびらのすき間のあかりと、そこから落ちる光 */
    far+=`<rect class="dvz-dim" x="0" y="0" width="410" height="520" fill="url(#${u}a)"/><circle cx="${lx}" cy="${ly}" r="86" fill="url(#${u}b)"/>`;
    far+=`<polygon points="${lx-9},${ly-28} ${lx+9},${ly-28} ${fx+96},${fy+150} ${fx-110},${fy+150}" fill="url(#${u}c)"/><rect x="${lx-9}" y="${ly-28}" width="18" height="56" rx="2" fill="${c2}" opacity=".95"/><rect x="${lx-9}" y="${ly-28}" width="18" height="56" rx="2" fill="#fff" opacity=".35"/>`;
    /* 布：紋章にかぶさる。織り目・ぬい目・ほつれたすそ */
    const top=fy-92,l=fx-84,r=fx+72,by=fy+104;
    const cloth=`M${l+18} ${top+10}Q${fx-10} ${top-22} ${r-14} ${top+8}Q${r+16} ${fy-10} ${r+6} ${by-22}l-9 14 -8 -12 -10 16 -9 -13 -11 15 -10 -14 -10 15 -9 -12 -11 14 -9 -15 -10 13 -9 -12 -9 12Q${l-14} ${fy} ${l+18} ${top+10}Z`;
    sig+=`<g class="dvz-sway"><path d="${cloth}" fill="url(#${u}d)" filter="url(#${u}M)"/><path d="${cloth}" fill="none" stroke="${c1}" stroke-width="1.1" opacity=".8"/>`;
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
    far+=`<defs>${zGlow(u+'a',mx,my,150,'#fff',.42,.3)}${zRad(u+'b',mx-10,my-10,40,zSt(0,'#fff',.98)+zSt(.7,'#fff',.85)+zSt(1,c2,.7))}${zLin(u+'c',fx,gy,fx-150,gy+130,zSt(0,ck,.8)+zSt(.6,ck,.4)+zSt(1,ck,0))}${zLin(u+'d',fx,gy,fx-190,gy+90,zSt(0,c1,.85)+zSt(.6,c1,.42)+zSt(1,c1,0))}${zLin(u+'e',0,gy-14,0,gy+200,zSt(0,c1,.4)+zSt(1,c1,0))}${zBlur(u+'f',8)}${zBlur(u+'g',2.2)}${zMat(u+'M','stone')}${zOv(u+'G','fog','0.01 0.03',6,2.6)}${zLin(u+'q',0,gy+50,0,gy+150,zSt(0,c2,0)+zSt(.5,c2,.5)+zSt(1,c2,0))}</defs>`;
    /* 満月と月あかり。月をよこぎるうす雲 */
    far+=`<circle cx="${mx}" cy="${my}" r="150" fill="url(#${u}a)"/><circle cx="${mx}" cy="${my}" r="38" fill="url(#${u}b)"/><circle cx="${mx-12}" cy="${my-8}" r="7" fill="${c1}" opacity=".12"/><circle cx="${mx+10}" cy="${my+12}" r="4.5" fill="${c1}" opacity=".12"/>`;
    far+=`<g filter="url(#${u}f)"><ellipse cx="${mx-40}" cy="${my+24}" rx="90" ry="9" fill="${ck}" opacity=".36"/><ellipse cx="${mx+30}" cy="${my-22}" rx="60" ry="6" fill="${ck}" opacity=".26"/></g>`;
    /* 地面：月あかりの石だたみ */
    far+=`<rect x="0" y="${gy-14}" width="410" height="214" fill="url(#${u}e)" filter="url(#${u}M)"/>`;
    [0,26,60,104].forEach((d,i)=>{far+=`<line x1="0" y1="${gy+d}" x2="410" y2="${gy+d}" stroke="${c1}" stroke-width="${zf(.6+i*.25)}" opacity="${zf(.4-i*.06)}"/>`});
    [[250,0,236,26],[322,0,318,26],[196,26,170,60],[300,26,292,60],[372,26,378,60],[120,60,80,104],[262,60,250,104],[360,60,372,104]].forEach(([a,b,c,d])=>{far+=`<line x1="${a}" y1="${gy+b}" x2="${c}" y2="${gy+d}" stroke="${c1}" stroke-width=".6" opacity=".26"/>`});
    /* 紋章のかげ（月と反対がわへ長くのびる）と、勝手にずれていくもう1つのかげ */
    sig+=`<path d="M${fx-40} ${gy}Q${fx-70} ${gy+30} ${fx-150} ${gy+108}Q${fx-110} ${gy+124} ${fx-76} ${gy+112}Q${fx-10} ${gy+50} ${fx+36} ${gy}Z" fill="url(#${u}c)" filter="url(#${u}g)"/>`;
    sig+=`<g class="dvz-slip"><path d="M${fx-46} ${gy+2}Q${fx-110} ${gy+22} ${fx-210} ${gy+70}Q${fx-180} ${gy+92} ${fx-140} ${gy+86}Q${fx-40} ${gy+44} ${fx+20} ${gy+2}Z" fill="url(#${u}d)" filter="url(#${u}g)"/><path d="M${fx-196} ${gy+70}l-14 -7M${fx-190} ${gy+76}l-17 0M${fx-188} ${gy+82}l-13 7" stroke="${c1}" stroke-width="2" stroke-linecap="round" opacity=".6"/></g>`;
    /* ひそむ所の冷たいもや */
    near+=`<g filter="url(#${u}f)"><ellipse cx="${fx-130}" cy="${gy+96}" rx="80" ry="10" fill="${c2}" opacity=".4"/><ellipse cx="${fx+20}" cy="${gy+130}" rx="110" ry="9" fill="${c2}" opacity=".3"/></g><rect x="0" y="${gy+50}" width="410" height="100" fill="url(#${u}q)" filter="url(#${u}G)"/>`;
    [[fx-176,gy+52],[fx-150,gy+34],[fx-204,gy+40]].forEach(([x,y],i)=>{near+=`<g class="dvz-zz" style="--i:${i}">${zStar(x,y,3.4,c2,.8)}</g>`});
    return [far,sig,near]}},

  /* ハッサム：はがねのかたさのはさみ。はねは飛ぶためではなく、体を冷ますためにあおぐ */
  212:{k:'forge',comp:'focus',sig:'しめつける2本のはがねと放熱',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',fx,fy,150,c1,.3)}${zLin(u+'b',fx-88,0,fx-36,0,zSt(0,ck,.9)+zSt(.3,c2,1)+zSt(.46,'#fff',.95)+zSt(.6,c2,.9)+zSt(1,ck,.9))}${zLin(u+'c',fx+36,0,fx+88,0,zSt(0,ck,.9)+zSt(.4,c2,.85)+zSt(.56,'#fff',.7)+zSt(.72,c2,.9)+zSt(1,ck,.95))}${zMat(u+'M','metal')}${zGlow(u+'e',fx-43,fy+74,16,c1,.95,.4)}${zGlow(u+'g',fx+43,fy+74,16,c1,.95,.4)}${zLin(u+'v',0,fy-200,0,fy-110,zSt(0,c1,0)+zSt(1,c1,.7))}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="150" fill="url(#${u}a)"/>`;
    /* 上と下のあご：上のちょうつがいから左右に下りて紋章をつかむ。みがいたはがねの面・ふちの光・先へ向かって細くなる */
    const P=(a,r)=>`${zf(fx+Math.cos((a-90)*Math.PI/180)*r)} ${zf(fy+Math.sin((a-90)*Math.PI/180)*r)}`;
    const jaw=(a0,a1,sg)=>`M${P(a0,86)}A86 86 0 0 ${sg>0?1:0} ${P(a1,86)}A98 98 0 0 ${sg>0?0:1} ${P(a0,64)}Z`;
    sig+=`<g class="dvz-jaw dvz-jaw-u"><path d="${jaw(-12,-152,-1)}" fill="url(#${u}b)" filter="url(#${u}M)"/><path d="M${P(-12,86)}A86 86 0 0 0 ${P(-152,86)}" fill="none" stroke="#fff" stroke-width="1.1" opacity=".75"/></g>`;
    sig+=`<g class="dvz-jaw dvz-jaw-d"><path d="${jaw(12,152,1)}" fill="url(#${u}c)" filter="url(#${u}M)"/><path d="M${P(12,86)}A86 86 0 0 1 ${P(152,86)}" fill="none" stroke="#fff" stroke-width="1.1" opacity=".5"/></g>`;
    sig+=`<circle cx="${fx}" cy="${fy-78}" r="11" fill="${c2}" filter="url(#${u}M)"/><circle cx="${fx}" cy="${fy-78}" r="11" fill="none" stroke="#fff" stroke-width="1" opacity=".6"/><circle cx="${fx}" cy="${fy-78}" r="4.5" fill="${ck}" opacity=".7"/>`;
    /* はさむ所の熱 */
    sig+=`<circle cx="${fx-43}" cy="${fy+74}" r="16" fill="url(#${u}e)"/><circle cx="${fx+43}" cy="${fy+74}" r="16" fill="url(#${u}g)"/>`;
    /* 放熱：上へゆらぐ細い線（はねであおぐ） */
    [[fx-30,0],[fx-8,1],[fx+14,2],[fx+36,0],[fx+58,1]].forEach(([x,i])=>{near+=`<path class="dvz-vent" style="--i:${i}" d="M${x} ${fy-98}q-5 -12 0 -24t0 -24t0 -20" fill="none" stroke="url(#${u}v)" stroke-width="1.1" stroke-linecap="round"/>`});
    [[fx-50,90],[fx-58,84],[fx+50,90],[fx+58,84]].forEach(([x,y])=>{near+=`<circle cx="${x}" cy="${fy+y}" r="1.3" fill="${c1}"/>`});
    return [far,sig,near]}},

  /* サーナイト：心を通わせたトレーナーを、命がけで守る。小さなブラックホールを作る。未来を読む */
  282:{k:'guard',comp:'focus',sig:'包みこむ2つの弧と、そらされる危険',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',fx,fy,170,c2,.5,.42)}${zGlow(u+'b',fx,fy,96,'#fff',.3,.6)}${zLin(u+'c',fx-100,fy-90,fx+60,fy+120,zSt(0,c1,0)+zSt(.4,c1,.85)+zSt(1,c1,.1))}${zLin(u+'d',fx+110,fy-90,fx-50,fy+120,zSt(0,c2,0)+zSt(.4,c2,.9)+zSt(1,c2,.1))}${zRad(u+'e',368,fy+124,26,zSt(0,ck,.95)+zSt(.42,ck,.9)+zSt(.5,c1,.9)+zSt(.62,c1,.2)+zSt(1,c1,0))}${zBlur(u+'f',3)}${zMat(u+'M','silk')}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="170" fill="url(#${u}a)"/><circle cx="${fx}" cy="${fy}" r="96" fill="url(#${u}b)"/>`;
    /* 未来を読む：うすい同心の線（先のできごとの波） */
    [112,138,168].forEach((r,i)=>{far+=`<circle cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="${c1}" stroke-width=".6" stroke-dasharray="${2+i} ${8+i*3}" opacity="${zf(.5-i*.12)}"/>`});
    /* 包みこむ2組の弧：リボンのように太さが変わる */
    sig+=`<path d="M${fx-22} ${fy-104}C${fx-108} ${fy-70} ${fx-108} ${fy+60} ${fx-18} ${fy+100}C${fx-86} ${fy+50} ${fx-84} ${fy-56} ${fx-22} ${fy-104}Z" fill="url(#${u}c)" filter="url(#${u}M)"/><path d="M${fx+22} ${fy-104}C${fx+108} ${fy-70} ${fx+108} ${fy+60} ${fx+18} ${fy+100}C${fx+86} ${fy+50} ${fx+84} ${fy-56} ${fx+22} ${fy-104}Z" fill="url(#${u}d)" filter="url(#${u}M)"/>`;
    sig+=`<path d="M${fx-40} ${fy-84}C${fx-96} ${fy-40} ${fx-92} ${fy+50} ${fx-34} ${fy+84}" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/><path d="M${fx+40} ${fy-84}C${fx+96} ${fy-40} ${fx+92} ${fy+50} ${fx+34} ${fy+84}" fill="none" stroke="#fff" stroke-width=".8" opacity=".6"/>`;
    /* 小さなブラックホールと、まげられてそれていく危険の線 */
    sig+=`<circle cx="368" cy="${fy+124}" r="26" fill="url(#${u}e)"/><ellipse cx="368" cy="${fy+124}" rx="24" ry="5.5" fill="none" stroke="${c1}" stroke-width="1" opacity=".8" transform="rotate(-18 368 ${fy+124})"/>`;
    sig+=`<path d="M420 ${fy+30}C396 ${fy+60} 396 ${fy+104} 380 ${fy+116}" fill="none" stroke="${c2}" stroke-width="1.5" stroke-linecap="round" opacity=".9"/><path d="M420 ${fy+62}C404 ${fy+80} 398 ${fy+108} 384 ${fy+122}" fill="none" stroke="${c2}" stroke-width="1" stroke-linecap="round" opacity=".55"/>`;
    /* 手前：上へただよう光の粒 */
    [[fx-64,90,0],[fx+70,70,1],[fx-10,120,2],[fx+40,112,3],[fx-90,30,4],[fx+96,6,5]].forEach(([x,y,i])=>{near+=`<g class="dvz-rise" style="--i:${i}">${zStar(x,fy+y,3+(i%3),i%2?c1:c2,.9)}</g>`});
    return [far,sig,near]}},

  /* ウルガモス：火山灰で暗くなった空で、太陽の代わりになった。火の粉で寒さから救う */
  637:{k:'sun',comp:'wrap',sig:'灰の空にのぼる、もう1つの太陽',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zLin(u+'a',0,0,0,fy+60,zSt(0,ck,.62)+zSt(.6,ck,.3)+zSt(1,ck,0))}${zRad(u+'b',fx,fy,200,zSt(0,'#fff',.5)+zSt(.2,c2,.7)+zSt(.5,c2,.3)+zSt(1,c2,0))}${zBlur(u+'f',10)}${zBlur(u+'g',1.4)}${zOv(u+'G','fog','0.006 0.018',14,2.8)}${zOv(u+'F','fire','0.018 0.03',7,22)}${zLin(u+'q',0,0,0,fy,zSt(0,ck,.8)+zSt(.6,ck,.45)+zSt(1,ck,0))}</defs>`;
    /* 灰の空：重い雲の帯 */
    far+=`<rect class="dvz-dim" x="0" y="0" width="410" height="${fy+60}" fill="url(#${u}a)"/><g class="dvz-dim" filter="url(#${u}f)"><ellipse cx="150" cy="40" rx="170" ry="26" fill="${ck}" opacity=".55"/><ellipse cx="330" cy="96" rx="130" ry="20" fill="${ck}" opacity=".45"/><ellipse cx="90" cy="130" rx="120" ry="16" fill="${ck}" opacity=".35"/></g>`;
    far+=`<rect class="dvz-dim" x="150" y="0" width="260" height="${fy}" fill="url(#${u}q)" filter="url(#${u}G)"/>`;
    /* 太陽：紋章の後ろの光と、かさ */
    sig+=`<circle cx="${fx}" cy="${fy}" r="200" fill="url(#${u}b)"/>`;
    [78,96].forEach((r,i)=>{sig+=`<circle cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="${c2}" stroke-width="${i?.7:1.3}" opacity="${i?.4:.8}"/>`});
    /* 6まいの光：花びらのように太さが変わる */
    [-150,-112,-74,-30,14,58].forEach((d,i)=>{const a=d*Math.PI/180,r1=70,r2=176-(i%2)*30,w=11;const x1=fx+Math.cos(a)*r1,y1=fy+Math.sin(a)*r1,x2=fx+Math.cos(a)*r2,y2=fy+Math.sin(a)*r2,nx=-Math.sin(a)*w,ny=Math.cos(a)*w,mx=(x1+x2)/2,my=(y1+y2)/2;
      far+=`<defs>${zLin(u+'p'+i,zf(x1),zf(y1),zf(x2),zf(y2),zSt(0,c2,.8)+zSt(.6,c2,.3)+zSt(1,c2,0))}</defs>`;
      sig+=`<path d="M${zf(x1)} ${zf(y1)}Q${zf(mx+nx)} ${zf(my+ny)} ${zf(x2)} ${zf(y2)}Q${zf(mx-nx)} ${zf(my-ny)} ${zf(x1)} ${zf(y1)}Z" fill="url(#${u}p${i})" filter="url(#${u}F)"/>`});
    /* 火の粉が降る。灰のかけら */
    [[fx-110,-40,0,2.2],[fx-60,96,1,1.8],[fx+70,110,2,2.4],[fx+92,-96,3,1.6],[fx-136,60,4,2],[fx+20,140,5,1.7],[fx-90,-110,6,1.5]].forEach(([x,y,i,r])=>{near+=`<g class="dvz-ember" style="--i:${i}"><circle cx="${x}" cy="${fy+y}" r="${r*2.4}" fill="${c2}" opacity=".25"/><circle cx="${x}" cy="${fy+y}" r="${r}" fill="${i%2?'#fff':c2}"/></g>`});
    [[250,60],[310,30],[372,150],[200,110]].forEach(([x,y])=>{near+=`<rect x="${x}" y="${y}" width="3" height="1.4" fill="${ck}" opacity=".6" transform="rotate(24 ${x} ${y})"/>`});
    return [far,sig,near]}},

  /* ギルガルド：代々の王につかえ、王の素質を見ぬく。攻めるときは剣、守るときは盾 */
  681:{k:'stance',comp:'shift',sig:'王の間の1本の剣すじと、盾の壁',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const top=fy-250;
    far+=`<defs>${zLin(u+'a',0,top,0,fy+150,zSt(0,ck,.5)+zSt(.6,ck,.2)+zSt(1,ck,0))}${zLin(u+'b',0,top,0,fy+130,zSt(0,c1,0)+zSt(.3,c1,.5)+zSt(1,c1,.06))}${zLin(u+'c',fx-170,fy+84,fx+84,fy-84,zSt(0,c1,0)+zSt(.5,c1,.7)+zSt(1,'#fff',.95))}${zGlow(u+'d',fx,fy,130,c2,.5)}${zRad(u+'e',fx,fy,112,zSt(.66,c1,0)+zSt(.86,c1,.4)+zSt(1,c1,.06))}${zMat(u+'S','stone')}${zMat(u+'M','metal')}${zMat(u+'L','gel')}${zLin(u+'w',fx,top,fx,fy-60,zSt(0,c2,.5)+zSt(1,c2,0))}${zBlur(u+'f',5)}</defs>`;
    /* 王の間：奥へならぶ柱と、高い窓からの光 */
    far+=`<rect class="dvz-dim" x="0" y="${top}" width="410" height="400" fill="url(#${u}a)"/><polygon points="${fx-16},${top} ${fx+16},${top} ${fx+70},${fy-40} ${fx-70},${fy-40}" fill="url(#${u}w)"/>`;
    [[fx-150,22,.9],[fx-98,15,.6],[fx+98,15,.6],[fx+150,22,.9]].forEach(([x,w,o])=>{far+=`<rect x="${x-w/2}" y="${top}" width="${w}" height="380" fill="url(#${u}b)" opacity="${o}" filter="url(#${u}S)"/><rect x="${x-w/2-3}" y="${fy+112}" width="${w+6}" height="4" fill="${c1}" opacity="${zf(o*.5)}"/>`});
    /* 床の赤じゅうたん（王へつづく道） */
    far+=`<polygon points="${fx-24},${fy+70} ${fx+24},${fy+70} ${fx+70},${fy+190} ${fx-70},${fy+190}" fill="${c2}" opacity=".16"/>`;
    /* 剣：まっすぐな1本の光。つば。攻めるとき（スイッチ）に強く光る */
    sig+=`<g class="dvz-blade"><circle cx="${fx}" cy="${fy}" r="130" fill="url(#${u}d)"/><path d="M${fx-170} ${fy+84}Q${fx-30} ${fy+40} ${fx+84} ${fy-84}Q${fx-10} ${fy+62} ${fx-170} ${fy+84}Z" fill="url(#${u}c)" filter="url(#${u}M)"/><path d="M${fx-120} ${fy+72}Q${fx-20} ${fy+36} ${fx+84} ${fy-84}" fill="none" stroke="#fff" stroke-width=".9" opacity=".9"/><path d="M${fx+66} ${fy-98}l30 22 -6 7 -30 -22Z" fill="${c1}" opacity=".9"/><circle cx="${fx+82}" cy="${fy-84}" r="3" fill="${c2}"/></g>`;
    /* 盾：紋章の前に立つ丸い壁。守るとき（はじめ）に強い */
    sig+=`<g class="dvz-ward"><circle cx="${fx}" cy="${fy}" r="112" fill="url(#${u}e)"/><g filter="url(#${u}L)"><path d="M${fx-88} ${fy-52}A102 102 0 0 0 ${fx-88} ${fy+52}" fill="none" stroke="${c1}" stroke-width="5" stroke-linecap="round"/><path d="M${fx+88} ${fy-52}A102 102 0 0 1 ${fx+88} ${fy+52}" fill="none" stroke="${c1}" stroke-width="5" stroke-linecap="round"/></g><path d="M${fx-76} ${fy-40}A86 86 0 0 0 ${fx-76} ${fy+40}" fill="none" stroke="${c1}" stroke-width="1" opacity=".6"/><path d="M${fx+76} ${fy-40}A86 86 0 0 1 ${fx+76} ${fy+40}" fill="none" stroke="${c1}" stroke-width="1" opacity=".6"/></g>`;
    /* 王の印：小さなひし形3つ */
    [[-16,2.6],[0,4.2],[16,2.6]].forEach(([d,s])=>{near+=`<polygon points="${fx+d},${fy-92-s} ${fx+d+s},${fy-92} ${fx+d},${fy-92+s} ${fx+d-s},${fy-92}" fill="${c2}" opacity=".95"/>`});
    return [far,sig,near]}},

  /* メタモン：見たものに変身する。思い出しながら変身すると、細かい所をまちがえる。笑うと元にもどる */
  132:{k:'copy',comp:'shift',acc:'#b48ad6',sig:'お手本と、少しまちがえた写し',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    const blob=(x,y,r,k)=>{let d='';const n=7;for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,rr=r*(1+k*Math.sin(i*2.3+1)),px=x+Math.cos(a)*rr,py=y+Math.sin(a)*rr*.92;const a0=(i-.5)/n*Math.PI*2,r0=r*(1+k*Math.sin((i-.5)*2.3+1))*1.08;d+=i?`Q${zf(x+Math.cos(a0)*r0)} ${zf(y+Math.sin(a0)*r0*.92)} ${zf(px)} ${zf(py)}`:`M${zf(px)} ${zf(py)}`}return d+'Z'};
    far+=`<defs>${zGlow(u+'a',fx,fy,160,c2,.42)}${zRad(u+'b',fx-24,fy-30,120,zSt(0,'#fff',.6)+zSt(.3,c2,.6)+zSt(1,c2,.2))}${zRad(u+'c',0,0,1,zSt(0,'#fff',.7)+zSt(.4,c2,.75)+zSt(1,c2,.35))}${zBlur(u+'f',5)}${zMat(u+'L','gel')}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="160" fill="url(#${u}a)"/>`;
    /* お手本（点線の輪）と、写そうとしているやわらかい体：紋章の後ろでふくらむ。下にしずく */
    sig+=`<circle cx="${fx}" cy="${fy}" r="84" fill="none" stroke="${c1}" stroke-width="1.1" stroke-dasharray="2 5" opacity=".8"/>`;
    sig+=`<g class="dvz-wob"><path d="${blob(fx+6,fy+6,88,.09)}" fill="url(#${u}b)" opacity=".6" filter="url(#${u}L)"/><path d="${blob(fx+6,fy+6,88,.09)}" fill="none" stroke="${c2}" stroke-width="1.3" opacity=".9"/><path d="M${fx-58} ${fy-52}q22 -26 54 -28" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".7"/><path d="M${fx+52} ${fy+76}q4 16 -2 22q-7 -5 -4 -20Z" fill="${c2}" opacity=".8"/><circle cx="${fx+46}" cy="${fy+112}" r="3" fill="${c2}" opacity=".7"/></g>`;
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
    far+=`<defs>${zLin(u+'a',0,0,0,by+60,zSt(0,c2,.1)+zSt(.7,c2,.34)+zSt(1,c2,.1))}${zLin(u+'b',0,0,0,by,zSt(0,'#fff',.22)+zSt(1,'#fff',0))}${zRad(u+'c',fx,by,R,zSt(0,c1,.5)+zSt(.6,c1,.2)+zSt(1,c1,.04))}${zLin(u+'d',0,by-R,0,by,zSt(0,c1,1)+zSt(1,c1,.5))}${zLin(u+'s',0,by,0,by+150,zSt(0,ck,.45)+zSt(1,ck,0))}${zBlur(u+'f',6)}${zOv(u+'C','caus','0.018 0.026',21)}${zMat(u+'S','sand')}${zMat(u+'L','gel')}${zLin(u+'q',200,0,330,0,zSt(0,'#fff',0)+zSt(1,'#fff',.42))}</defs>`;
    /* 海の中：上からさす光 */
    far+=`<rect x="0" y="0" width="410" height="${by+60}" fill="url(#${u}a)"/><rect class="dvz-caus" x="200" y="40" width="210" height="${by-40}" fill="url(#${u}q)" filter="url(#${u}C)"/>`;
    [[230,26],[296,18],[350,24]].forEach(([x,w],i)=>{far+=`<polygon points="${x},-10 ${x+w},-10 ${x+w-50},${by} ${x-70},${by}" fill="url(#${u}b)" opacity="${zf(.6-i*.12)}"/>`});
    /* 潮の流れ：ドームをよけて流れる */
    [[-96,.9],[-66,.7],[-34,.5]].forEach(([d,o],i)=>{const y=by+d;far+=`<path class="dvz-flow" style="--i:${i}" d="M-10 ${y}C${fx-190} ${y} ${fx-150} ${y-(60+d*.5)} ${fx} ${by-R-18-i*12}S${fx+150} ${y} 420 ${y-6}" fill="none" stroke="${c2}" stroke-width="1.1" stroke-dasharray="14 9" stroke-linecap="round" opacity="${o}"/>`});
    /* ドーム：12本のあし（丸いかごの骨）。中はおだやか */
    sig+=`<path d="M${fx-R} ${by}A${R} ${R} 0 0 1 ${fx+R} ${by}Z" fill="url(#${u}c)"/>`;
    sig+=`<g filter="url(#${u}L)">`;for(let i=0;i<12;i++){const t=(i+.5)/12*Math.PI,ex=fx-Math.cos(t)*R,k=Math.abs(Math.cos(t));sig+=`<path d="M${fx} ${by-R}Q${zf(ex)} ${zf(by-R*(.96-k*.1))} ${zf(ex)} ${by}" fill="none" stroke="url(#${u}d)" stroke-width="${zf(2.6-k*1.2)}" stroke-linecap="round" opacity="${zf(.5+k*.4)}"/><path d="M${zf(ex)} ${by}l${ex<fx?-5:5} 4" stroke="${c1}" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`}
    sig+=`</g><circle cx="${fx}" cy="${by-R}" r="4.6" fill="${c1}"/><path d="M${fx} ${by-R-4}v-12" stroke="${c1}" stroke-width="1.4" stroke-linecap="round"/>`;
    /* 海の底と、サンゴのかけら */
    far+=`<rect x="0" y="${by}" width="410" height="150" fill="url(#${u}s)" filter="url(#${u}S)"/>`;
    near+=`<path d="M-10 ${by+2}Q150 ${by-4} 260 ${by+3}T420 ${by}" fill="none" stroke="${c2}" stroke-width="1.2" opacity=".8"/>`;
    [[fx+124,6,4],[fx+138,12,2.6],[fx+112,14,2],[fx-136,10,3],[fx-150,5,2]].forEach(([x,y,s])=>{near+=`<path d="M${x} ${by+y}l${s} ${-s*1.4} ${s*.7} ${s*.8} ${s} ${-s*.5} ${-s*.3} ${s*1.3}Z" fill="${c2}" opacity=".85"/>`});
    /* 毒のトゲ */
    [[-70,-92],[66,-96],[104,-58]].forEach(([x,y])=>{near+=`<path d="M${fx+x} ${by+y}l${x<0?-9:9} -12" stroke="${c1}" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>`});
    return [far,sig,near]}},

  /* エルフーン：つむじ風にのってあらわれ、どんな細いすき間もくぐりぬける。白い毛玉をのこしていく */
  547:{k:'gust',comp:'wrap',sig:'すき間をぬけるつむじ風と、のこされたわた',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zGlow(u+'a',330,40,190,'#fff',.36,.4)}${zLin(u+'b',400,0,170,0,zSt(0,c1,.85)+zSt(.6,c1,.55)+zSt(1,c1,.1))}${zLin(u+'c',400,0,170,0,zSt(0,c2,.95)+zSt(1,c2,.2))}${zRad(u+'p',0,0,1,zSt(0,'#fff',.95)+zSt(.6,'#fff',.5)+zSt(1,'#fff',0))}${zLin(u+'w',0,0,0,170,zSt(0,ck,.55)+zSt(1,ck,.12))}${zBlur(u+'f',3)}${zOv(u+'P','fluff','0.08 0.08',4,7)}${zMat(u+'M','wood')}</defs>`;
    far+=`<circle cx="330" cy="40" r="190" fill="url(#${u}a)"/>`;
    /* 家のかべの細いすき間（右のはし）。そこから入ってくる */
    far+=`<rect x="368" y="96" width="9" height="${fy-190}" rx="2" fill="${ck}" opacity=".6" filter="url(#${u}M)"/><rect x="386" y="96" width="14" height="${fy-190}" rx="2" fill="${ck}" opacity=".6" filter="url(#${u}M)"/><rect x="377" y="96" width="9" height="${fy-190}" fill="#fff" opacity=".5"/>`;
    /* つむじ風：すき間から出て、紋章をひとまわりするリボン */
    const rib=(o,w,g,op)=>`<path d="M381 ${fy-100}C${381+o} ${fy-70} ${fx+116} ${fy-70} ${fx+96} ${fy-6}C${fx+76} ${fy+84+o} ${fx-74} ${fy+104+o} ${fx-102} ${fy+22}C${fx-122} ${fy-44} ${fx-66} ${fy-104} ${fx} ${fy-98}C${fx+40} ${fy-94} ${fx+70} ${fy-72} ${fx+78} ${fy-50}" fill="none" stroke="url(#${u}${g})" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
    sig+=`<g class="dvz-spin">${rib(0,9,'b',.9)}${rib(12,3,'c',1)}${rib(-10,1,'c',.8)}</g>`;
    /* のこされたわた：やわらかい毛玉 */
    [[fx+70,-70,12],[fx+70,96,11],[fx-52,112,13],[fx-116,34,9],[fx+26,124,7],[fx-96,-66,8]].forEach(([x,y,r],i)=>{const yy=fy+y;near+=`<g class="dvz-puff" style="--i:${i}"><circle cx="${x}" cy="${yy+1}" r="${r*1.05}" fill="${c1}" opacity=".3"/><g transform="translate(${x} ${yy}) scale(${r})" filter="url(#${u}P)"><circle r="1" fill="url(#${u}p)"/><circle cx="-.5" cy=".3" r=".62" fill="url(#${u}p)"/><circle cx=".5" cy=".34" r=".58" fill="url(#${u}p)"/></g></g>`});
    /* 葉っぱ */
    [[fx+104,-30,30],[fx-84,-30,-40]].forEach(([x,y,r])=>{near+=`<path d="M${x} ${fy+y}q7 -9 16 -6q-3 10 -16 6Z" fill="${c1}" opacity=".9" transform="rotate(${r} ${x} ${fy+y})"/>`});
    return [far,sig,near]}},

  /* バンギラス：歩くだけで山がくずれ、川がうまり、地図を書きかえることになる */
  248:{k:'quake',comp:'land',sig:'書きかえられる地図と、くずれた山',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const hy=fy-10;
    far+=`<defs>${zLin(u+'a',0,hy-190,0,hy+4,zSt(0,c1,.7)+zSt(.6,c1,.3)+zSt(1,c1,0))}${zLin(u+'b',0,hy-110,0,hy+4,zSt(0,ck,.7)+zSt(1,ck,.05))}${zMat(u+'M','rock')}${zHatch(u+'s',-6,7,c1,.6,.9)}${zLin(u+'m',0,0,410,0,zSt(0,'#fff',0)+zSt(.3,'#fff',.9)+zSt(.75,'#fff',.6)+zSt(1,'#fff',0))}${zGlow(u+'g',fx,fy+44,90,c1,.5)}${zBlur(u+'f',7)}</defs>`;
    /* 奥の山なみ。右の山は上がくずれて、がれきが流れおちている */
    far+=`<path d="M120 ${hy}L170 ${hy-60} 196 ${hy-44} 240 ${hy-120} 262 ${hy-96} 290 ${hy-150} 312 ${hy-176} 330 ${hy-168} 338 ${hy-140} 356 ${hy-146} 364 ${hy-118} 384 ${hy-124} 410 ${hy-86} 410 ${hy}Z" fill="url(#${u}a)" filter="url(#${u}M)"/>`;
    far+=`<path d="M338 ${hy-140}L356 ${hy-146} 364 ${hy-118} 384 ${hy-124} 410 ${hy-86} 410 ${hy} 330 ${hy}Z" fill="url(#${u}b)" filter="url(#${u}M)"/>`;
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
    far+=`<defs>${zRad(u+'a',fx,fy+10,150,zSt(0,'#fff',.55)+zSt(.22,c1,.75)+zSt(.6,c1,.24)+zSt(1,c1,0))}${zLin(u+'b',150,0,410,0,zSt(0,ck,0)+zSt(.5,ck,.4)+zSt(1,ck,.6))}${zHatch(u+'h',90,9,ck,.5,1)}${zRad(u+'s',0,0,1,zSt(0,'#fff',.5)+zSt(.5,c2,.6)+zSt(1,c2,0))}${zLin(u+'c',0,fy+60,0,fy+150,zSt(0,ck,.7)+zSt(1,ck,.1))}${zBlur(u+'f',5)}${zMat(u+'M','coal')}${zOv(u+'P','fluff','0.05 0.07',9,8)}</defs>`;
    /* 炭鉱の中：奥は暗く、上に木のはり */
    far+=`<rect class="dvz-dim" x="150" y="${fy-150}" width="260" height="290" fill="url(#${u}b)"/><path d="M250 ${fy-104}h170" stroke="${c2}" stroke-width="7" opacity=".4"/><path d="M262 ${fy-100}v20M392 ${fy-100}v20" stroke="${c2}" stroke-width="5" opacity=".3"/>`;
    /* 炉：紋章の後ろでもえる石炭のあかり。こうらのすき間からもれる光のすじ */
    sig+=`<circle cx="${fx}" cy="${fy+10}" r="150" fill="url(#${u}a)"/>`;
    [-64,-30,0,30,64].forEach((d,i)=>{const a=(d-90)*Math.PI/180;sig+=`<line x1="${zf(fx+Math.cos(a)*62)}" y1="${zf(fy+Math.sin(a)*62)}" x2="${zf(fx+Math.cos(a)*(84+(i%2)*8))}" y2="${zf(fy+Math.sin(a)*(84+(i%2)*8))}" stroke="${c1}" stroke-width="3" stroke-linecap="round" opacity=".85"/>`});
    /* けむり：上へ、やわらかくふくらみながらのぼる */
    [[fx+60,-74,9],[fx+76,-96,13],[fx+66,-124,17],[fx+84,-156,22]].forEach(([x,y,r],i)=>{sig+=`<g class="dvz-smoke" style="--i:${i}"><g transform="translate(${x} ${fy+y}) scale(${r})" filter="url(#${u}P)"><circle r="1" fill="url(#${u}s)"/><circle cx=".7" cy=".3" r=".7" fill="url(#${u}s)"/><circle cx="-.6" cy=".4" r=".6" fill="url(#${u}s)"/></g></g>`});
    /* 足もと：石炭の層と、ほり出したかけら。火の粉 */
    near+=`<path d="M190 ${fy+96}q60 -8 110 0t110 -4V${fy+150}H190Z" fill="url(#${u}c)" filter="url(#${u}M)"/>`;
    [[fx+70,100,7],[fx+88,108,5],[fx+56,112,4],[fx-70,104,6],[fx-90,112,4]].forEach(([x,y,s])=>{near+=`<polygon points="${x-s},${fy+y} ${x-s*.3},${fy+y-s} ${x+s*.8},${fy+y-s*.6} ${x+s},${fy+y+s*.3} ${x},${fy+y+s*.7}" fill="${ck}" opacity=".85"/><line x1="${x-s*.3}" y1="${fy+y-s}" x2="${x+s*.8}" y2="${fy+y-s*.6}" stroke="${c1}" stroke-width="1" opacity=".9"/>`});
    [[fx-40,-80,0],[fx+52,-70,1],[fx-18,-104,2]].forEach(([x,y,i])=>{near+=`<circle class="dvz-zz" style="--i:${i}" cx="${x}" cy="${fy+y}" r="1.6" fill="${c1}"/>`});
    return [far,sig,near]}},

  /* タブンネ：耳のしょっかくでふれると、心臓の音で体調や気もちがわかる。2キロ先の小石の音も聞きとる */
  531:{k:'pulse',comp:'focus',acc:'#f0a8bb',sig:'ふれて聞く心臓の音と、遠い小石の音',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';const px=376,py=fy-128;
    far+=`<defs>${zGlow(u+'a',fx,fy,170,c2,.46,.45)}${zGlow(u+'b',fx-112,fy+70,40,c2,.7)}${zLin(u+'c',fx,fy,fx-112,fy+70,zSt(0,c2,.95)+zSt(1,c2,.5))}${zLin(u+'d',fx,fy,px,py,zSt(0,c2,.9)+zSt(1,c2,.2))}${zBlur(u+'f',4)}${zMat(u+'L','gel')}</defs>`;
    far+=`<circle cx="${fx}" cy="${fy}" r="170" fill="url(#${u}a)"/>`;
    /* 聞こえる音：紋章からひろがる、こまかい輪 */
    [74,92,114,140,170].forEach((r,i)=>{far+=`<circle class="dvz-ring" style="--i:${i}" cx="${fx}" cy="${fy}" r="${r}" fill="none" stroke="${c1}" stroke-width="${zf(1.2-i*.18)}" opacity="${zf(.7-i*.12)}"/>`});
    /* しょっかく：先がくるりと巻いた2本。1本は相手の胸に、1本は遠い音へ */
    sig+=`<path d="M${fx-50} ${fy+30}C${fx-80} ${fy+70} ${fx-96} ${fy+40} ${fx-108} ${fy+62}c-6 12 8 18 12 8c2 -6 -5 -8 -7 -3" fill="none" stroke="url(#${u}c)" stroke-width="4.4" stroke-linecap="round" filter="url(#${u}L)"/>`;
    sig+=`<path d="M${fx+36} ${fy-48}C${fx+70} ${fy-110} ${px-50} ${py+70} ${px-18} ${py+26}c7 -9 -4 -18 -10 -10c-3 5 3 8 6 5" fill="none" stroke="url(#${u}d)" stroke-width="3.8" stroke-linecap="round" filter="url(#${u}L)"/>`;
    /* ふれた相手：小さなあかりと、とくん・とくんの二重の輪 */
    sig+=`<circle cx="${fx-112}" cy="${fy+70}" r="40" fill="url(#${u}b)"/><circle cx="${fx-112}" cy="${fy+70}" r="5" fill="${c2}"/><circle class="dvz-beat" cx="${fx-112}" cy="${fy+70}" r="11" fill="none" stroke="${c2}" stroke-width="1.4"/><circle class="dvz-beat" style="--i:1" cx="${fx-112}" cy="${fy+70}" r="18" fill="none" stroke="${c2}" stroke-width=".9" opacity=".6"/>`;
    /* 遠くでころがった小石と、その小さな音 */
    near+=`<path d="M${px-6} ${py+3}q2 -8 8 -7t5 7q-6 4 -13 0Z" fill="${c1}"/><path d="M${px-12} ${py+9}h26" stroke="${c1}" stroke-width=".9" opacity=".6"/>`;
    [9,15,22].forEach((r,i)=>{near+=`<path d="M${px-r} ${py-2}a${r} ${r} 0 0 1 ${r} ${-r}" fill="none" stroke="${c1}" stroke-width="${zf(1.1-i*.25)}" stroke-linecap="round" opacity="${zf(.8-i*.2)}"/>`});
    [[fx+84,70],[fx-20,112],[fx+60,-96]].forEach(([x,y],i)=>{near+=zStar(x,fy+y,3,c2,.7)});
    return [far,sig,near]}},

  /* オニゴーリ：空気の中の水分を一瞬でこおらせる。まわりにダイヤモンドダスト。こおりのよろいで身を守る */
  362:{k:'frost',comp:'wrap',acc:'#4f74b8',sig:'こおりつく空気と、こおりのよろい',draw:(c1,c2,ck,[fx,fy],u)=>{let far='',sig='',near='';
    far+=`<defs>${zLin(u+'a',0,0,0,fy+140,zSt(0,c2,.56)+zSt(.6,c2,.22)+zSt(1,c2,0))}${zGlow(u+'b',fx,fy,180,'#fff',.36,.4)}${zLin(u+'c',fx-90,fy-90,fx+90,fy+90,zSt(0,'#fff',.85)+zSt(.4,c1,.6)+zSt(1,c2,.5))}${zLin(u+'d',fx+90,fy-90,fx-90,fy+90,zSt(0,c1,.75)+zSt(1,c2,.25))}${zLin(u+'e',fx+50,fy+20,410,fy+150,zSt(0,'#fff',.6)+zSt(.5,c1,.26)+zSt(1,c1,0))}${zBlur(u+'f',6)}${zMat(u+'M','ice')}${zOv(u+'G','fog','0.012 0.03',17,2.6)}</defs>`;
    /* ほら穴の奥：つめたい青い空気。上からたれるつらら */
    far+=`<rect x="0" y="0" width="410" height="${fy+140}" fill="url(#${u}a)"/><circle cx="${fx}" cy="${fy}" r="180" fill="url(#${u}b)"/>`;
    [[366,118],[378,150],[390,132],[262,92],[282,84]].forEach(([x,h],i)=>{far+=`<polygon points="${x-5},-6 ${x+5},-6 ${x},${h}" fill="${c1}" opacity="${zf(.5+(i%3)*.14)}" filter="url(#${u}M)"/><line x1="${x-2}" y1="-6" x2="${x}" y2="${h}" stroke="#fff" stroke-width=".6" opacity=".7"/>`});
    /* 吐く息：右下へひろがり、こおっていく */
    sig+=`<polygon points="${fx+40},${fy+28} 420,${fy+70} 420,${fy+190} ${fx+30},${fy+50}" fill="url(#${u}e)" filter="url(#${u}G)"/>`;
    /* こおりのよろい：紋章をかこむ、切り出した氷の板 */
    const pl=(a0,a1,r1,r2,g)=>{const p=(a,r)=>`${zf(fx+Math.cos(a*Math.PI/180)*r)},${zf(fy+Math.sin(a*Math.PI/180)*r)}`;return `<polygon points="${p(a0,r1)} ${p(a0+4,r2)} ${p((a0+a1)/2,r2+8)} ${p(a1-4,r2)} ${p(a1,r1)}" fill="url(#${u}${g})"/><polyline points="${p(a0+4,r2)} ${p((a0+a1)/2,r2+8)} ${p(a1-4,r2)}" fill="none" stroke="#fff" stroke-width=".9" opacity=".8"/>`};
    sig+=`<g class="dvz-armor" filter="url(#${u}M)">${pl(-152,-112,66,90,'c')}${pl(-104,-62,66,96,'d')}${pl(-54,-14,66,90,'c')}${pl(-6,34,66,94,'d')}${pl(42,82,66,88,'c')}${pl(134,172,66,86,'d')}</g>`;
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
function dvzDraw(el,F){const no=+el.dataset.id,I=DVZ_ID[no];if(!I)return;const L=dvzL(I,'var(--z1)','var(--z2)','var(--zk)',F,'z'+no);
  const a=el.querySelector('.dvz-far'),b=el.querySelector('.dvz-sig'),c=el.querySelector('.dvz-near');if(a&&b&&c){a.innerHTML=L[0];b.innerHTML=L[1];c.innerHTML=L[2]}
  el.style.setProperty('--fx',F[0]+'px');el.style.setProperty('--fy',F[1]+'px');el.dataset.f=F.join(',')}
/* 「ダメージ計算」のボタンが最初の画面に入らないときは、景色の帯を低くする（dvx-tight）。それでも入らなければ、文の右に紋章を置く形に戻す */
function dvzRoom(){const X=document.querySelector('#view .dvx-x'),b=X&&X.querySelector('.dvx-b-calc');if(!X||!b||!/dvx-l-(pano|center)/.test(X.className)&&!X.dataset.lay0)return;
  if(X.dataset.lay0){X.classList.remove('dvx-l-side');X.classList.add('dvx-l-'+X.dataset.lay0);delete X.dataset.lay0}X.classList.remove('dvx-tight');
  if(window.innerWidth>=700)return;const over=()=>b.getBoundingClientRect().bottom+scrY()>window.innerHeight;
  if(!over())return;X.classList.add('dvx-tight');if(!over())return;
  const m=X.className.match(/dvx-l-(pano|center)/);X.classList.remove('dvx-tight','dvx-l-'+m[1]);X.classList.add('dvx-l-side');X.dataset.lay0=m[1]}
function dvzFit(){dvzRoom();const el=document.querySelector('#view .dxd-h.dxd-v>.dvz-env.dvz-own'),em=document.querySelector('#view .dvz-por .dvz-em');if(!el||!em)return;
  const r=el.getBoundingClientRect(),e=em.getBoundingClientRect();if(!r.width||!e.width)return;
  const k=Math.max(r.width/400,r.height/520),x0=r.right-400*k,F=[Math.round((e.left+e.width/2-x0)/k),Math.round((e.top+e.height/2-r.top)/k)];
  el.style.setProperty('--ex',Math.round(e.left+e.width/2-r.left)+'px');el.style.setProperty('--ey',Math.round(e.top+e.height/2-r.top)+'px');
  if(F[0]<200||F[0]>380||F[1]<150||F[1]>470)return;DVZ_F=F;
  const cur=(el.dataset.f||'').split(',').map(Number);if(Math.abs(cur[0]-F[0])<3&&Math.abs(cur[1]-F[1])<3)return;dvzDraw(el,F)}
/* 構図（2026/12/05）：景色の見せ方をポケモンごとに。pano＝横に広い景色の帯（紋章は右）／center＝紋章をまん中に置いて景色で包む／side＝文の右に紋章（まわりに集める） */
const DVZ_LAY={land:'pano',wrap:'center',shift:'center',focus:'side'};
function dvzLay(q){const b=byNo[q.base]||q,I=DVZ_ID[q.no]||DVZ_ID[b.no];return I?(I.lay||DVZ_LAY[I.comp]||'side'):''}
let _dvzT=0;const dvzFitSoon=()=>{if(typeof requestAnimationFrame==='function')requestAnimationFrame(dvzFit)};
if(typeof window!=='undefined')window.addEventListener('resize',()=>{clearTimeout(_dvzT);_dvzT=setTimeout(dvzFit,160)});

/* ---- 型のデータから、役わりと型の名前を1つの判定で決める（2026/12/05 依頼主「役わり・型の名前・技・特性・持ち物・説明を、実際の型のデータでそろえる」）----
   前は、役わりの札（dsArch）・型の名前（bgRoleName）・説明の文（編集部）が別々の決め方で、食いちがっていた
   （カビゴン＝役わり「受けて流す役」／カード「物理アタッカー」、メガゲンガーのダブル＝ほろびのうた＋かげふみなのに「特殊で攻める役」など）。
   ここでは 技の内わけ・能力ポイントの振り方・持ち物・特性 を1回だけ見て k を決め、役わり role と型の名前 card を同じ k から出す。
   sp＝[HP,攻撃,防御,特攻,特防,素早さ] の能力ポイント。 */
const DVK_DIS=['ちょうはつ','アンコール','あくび','おにび','どくどく','でんじは','おきみやげ','こごえるかぜ'];
const DVK_SCR=['ひかりのかべ','リフレクター','オーロラベール'];
function dvxKind(p,sv){
  const ty=bgTy(p,sv),P=bgMvParts(sv,ty),ids=(sv.mv||[]).map(m=>m&&m.id).filter(x=>x!=null),nm=ids.map(id=>mName(id)),has=n=>nm.includes(n);
  const sp=Array.isArray(sv.sp)&&sv.sp.length===6?sv.sp:[0,0,0,0,0,0],bulk=sp[0]+sp[2]+sp[4],spe=sp[5];
  const ph=P.phys>P.spec||(P.phys===P.spec&&(sp[1]>sp[3]||(sp[1]===sp[3]&&sv.up===1))),side=ph?'物理':'特殊';
  const it=sv.it&&sv.it.k,ab=sv.ab&&sv.ab.k,abn=sv.ab&&sv.ab.n,pre=BG_IT_PRE[it]||'';
  const nAtk=P.atk.length,nSt=ids.length-nAtk-P.prio.length,dis=DVK_DIS.filter(has),scr=DVK_SCR.filter(has);
  const o=(k,role,card,ev)=>({k,role,card,ev:ev||[],ph,sp,bulk,spe});
  if(abn==='かわりもの')return o('copy','相手に変身する役','変身型',['特性かわりもの']);
  if(ab&&typeof WSET!=='undefined'&&WSET[ab]){const w=GM_WN[WSET[ab]];
    return P.setup.length&&nAtk>=2?o('wxsetup',`天気を作り、積んで攻める役（${w}）`,`${w}＋積みアタッカー`,[abn,mName(P.setup[0])]):o('weather',`天気を作る役（${w}）`,`${w}始動役`,[abn])}
  if(has('ほろびのうた')&&abn==='かげふみ')return o('trap','逃がさずに倒す役','ほろびのうた型',['かげふみ','ほろびのうた']);
  if(P.setup.length&&nAtk)return o('setup','積んで勝つ役',pre+'積みアタッカー',[mName(P.setup[0])]);
  if(has('トリックルーム')&&spe<=4)return o('tr',nAtk>=2?'トリックルームを張って攻める役':'トリックルームを張る役','トリックルーム型',['トリックルーム',`素早さの能力ポイント${spe}`]);
  if(abn==='いたずらごころ'&&nSt>=2)return o('prank','先に動いてじゃまする役','いたずらごころ型',['いたずらごころ',`変化技${nSt}つ`]);
  if((P.hazard.length||scr.length)&&(it==='focussash'||nAtk<=2))return o('lead',it==='focussash'?'先発で場を作る役':'場を作る役','起点作り',[...P.hazard.map(mName),...scr]);
  if(P.heal.length&&nAtk<=2&&bulk>=30)return o('wall',P.pivot.length?'受けて、交代でつなぐ役':'受けてねばる役','受けて粘る型',[mName(P.heal[0]),`HP・防御・特防の能力ポイント${bulk}`]);
  if(dis.length>=2&&nAtk<=2)return o('disrupt','じゃまをして崩す役','妨害型',dis);
  if(!nAtk&&!P.prio.length)return o('support','味方をささえる役','サポート型',[]);
  if(it==='choicescarf')return o('scarf','上から攻める役',`スカーフ${side}アタッカー`,['こだわりスカーフ']);
  if(bulk>=30&&spe<=8)return o('bulky',`耐えながら${side}で攻める役`,`耐久振り${side}アタッカー`,[`HP・防御・特防の能力ポイント${bulk}`,`素早さ${spe}`]);
  return o('attacker',`${side}で攻める役`,pre+`${side}アタッカー`,[`攻める技${nAtk+P.prio.length}つ`]);
}
const dvxKindM=M=>M._k||(M._k=dvxKind(M.p,M.sv));
const dvxCardName=(p,sv)=>dvxKind(p,sv).card;

/* ---- 編集部の言葉 ----
   v＝ひとこと（図鑑の説明をもとにした、その子の言い方）。head＝いまのおすすめの型を見てから出す説明。
   B＝型のたしかめ（has：技がすべて入っている／ab：特性／it：持ち物／k：上の判定／mega・dbl／sp：能力ポイント／acc：技の命中）。
   当てはまらなければ null を返し、判定 k ごとの事実だけの文（dvkLine）にもどる。
   「必ず」と読める書き方をしない：きあいのタスキ＝HPが満タンのとき、ばけのかわ＝HPが8分の1減る・かたやぶりは別、いたずらごころ＝あくタイプには失敗、など条件を書く。 */
function dvxB(M){const sv=M.sv||{},mv=(sv.mv||[]).filter(x=>x&&x.id!=null),nm=mv.map(x=>mName(x.id)),q=M.form||M.p,K=dvxKindM(M);
  return {q,s:q.s,k:K.k,K,sp:K.sp,mega:!!M.p.base,dbl:M.f==='double',st:M.st,has:(...a)=>a.every(n=>nm.includes(n)),any:(...a)=>a.some(n=>nm.includes(n)),ab:n=>!!sv.ab&&sv.ab.n===n,it:n=>!!sv.it&&sv.it.n===n,
    acc:n=>{const x=mv.find(y=>mName(y.id)===n),i=x&&mvInfo(x.id);return i?i.acc:null},
    ty:()=>{const t=[];mv.forEach(x=>{const i=mvInfo(x.id);if(i&&i.pow>0&&i.t&&!t.includes(i.t))t.push(i.t)});return t}}}
const DVK_SASH='HPが満タンなら、きあいのタスキで一撃では倒れない';
const dvxAtkLine=(B,k,lab)=>{const t=B.ty();return t.length?`${lab}${B.s[k]}から、${t.slice(0,3).join('・')}の技で攻める。`:null};
/* 振り方の事実（どこに振り、どこに振っていないか） */
function dvkSpTxt(B){const n=['HP','攻撃','防御','特攻','特防','素早さ'],on=B.sp.map((v,i)=>[v,i]).filter(x=>x[0]>=16).sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>n[x[1]]);
  return on.length?`${on.join('と')}に振った型`+(B.sp[5]<=4?'で、素早さには振っていない':''):''}
/* 判定ごとの、事実だけの文（編集部の文が型に合わないときに出す） */
function dvkLine(B){const t=B.ty().slice(0,3).join('・'),sp=dvkSpTxt(B),a=B.K.ph?1:3,lab=B.K.ph?'攻撃':'特攻';
  switch(B.k){
    case 'bulky':case 'attacker':return sp&&t?`${sp}。${lab}${B.s[a]}から、${t}の技で攻める。`:dvxAtkLine(B,a,lab);
    case 'scarf':return `こだわりスカーフで素早さ1.5倍。かわりに、同じ技しか出せない。`;
    case 'tr':return `${sp||'素早さに振らない型'}。トリックルームで、遅いほうが先に動く場を作る。`;
    default:return null}}
const DVX_ED={
  445:{v:['速さも火力も。','戦い方は、ひとつじゃない。'],
    head:B=>B.mega?(B.ab('すなのちから')&&B.has('つるぎのまい')?'つるぎのまいで攻撃を2段階上げる。すなのちからは、砂嵐の中でだけ、じめん・いわ・はがねの技を強くする。'
        :B.ab('すなのちから')?`${dvkSpTxt(B)}。すなのちからは、砂嵐の中でだけ働く特性。`
        :B.ab('ふゆう')?`${dvkSpTxt(B)}。ふゆうで、じめんの技を受けない。`:null)
      :B.k==='lead'&&B.has('ステルスロック','じしん')&&B.it('きあいのタスキ')?`${DVK_SASH}。そのあいだにステルスロックをまき、じしんで削る。`
      :B.it('こだわりスカーフ')&&B.has('じしん')?`こだわりスカーフで素早さ1.5倍。かわりに、同じ技しか出せない。${B.dbl?'じしんは味方にも当たる。':''}`:null},
  184:{v:['小さな体に、','大きな力。'],
    head:B=>B.ab('ちからもち')&&B.has('はらだいこ','アクアジェット')?'ちからもちで攻撃は2倍。はらだいこは、HPを半分使って攻撃を最大まで上げる。そのあと、アクアジェットで先に動く。':null},
  279:{v:['雨をつれて、','仲間のもとへ。'],
    head:B=>!B.ab('あめふらし')?null:B.has('とんぼがえり')?`場に出ると雨になる${B.it('しめったいわ')?'（しめったいわで長く続く）':''}。とんぼがえりで、雨で強くなる仲間と交代する。`:B.has('おいかぜ')?'場に出ると雨になる。おいかぜで、味方の素早さも上げる。あとから別の天気にされると、雨は消える。':null},
  143:{v:['食べて、寝て、','びくともしない。'],
    head:B=>B.has('あくび')?`HP${B.s[0]}の体で受けながら攻める。あくびは、相手に「交代か、ねむってしまうか」をせまる技。${B.has('ヘビーボンバー')?'ヘビーボンバーは、自分が相手より重いほど強い。':B.it('たべのこし')?'たべのこしで少しずつ回復。':''}`:null},
  778:{v:['近づきたくて、','布をかぶった。'],
    head:B=>!B.ab('ばけのかわ')?null:B.has('つるぎのまい')?'ばけのかわが、最初の攻撃を1回だけ防ぐ（HPは8分の1減る。かたやぶりは防げない）。そのあいだに、つるぎのまい。':B.has('かげうち')?'ばけのかわが、最初の攻撃を1回だけ防ぐ（HPは8分の1減る。かたやぶりは防げない）。かげうちは、先に動ける技。':null},
  94:{v:['気づけば、','すぐ後ろに。'],
    head:B=>B.k==='trap'?'かげふみで、相手は交代できない（ゴーストタイプは別）。ほろびのうたを聞いたポケモンは3ターン後に倒れるので、自分は先に交代する。'
      :B.mega&&B.ab('かげふみ')&&B.has('わるだくみ')?'かげふみで、相手は交代できない（ゴーストタイプは別）。そのあいだに、わるだくみで特攻を2段階上げる。'
      :B.has('でんじは','たたりめ')?`たたりめは、状態異常の相手に威力2倍。でんじはのまひと組み合わせる。${B.it('きあいのタスキ')?DVK_SASH+'。':''}`
      :B.k==='tr'?`${dvkSpTxt(B)}。トリックルームで、遅いほうが先に動く場を作る。`:null},
  212:{v:['かたい体で、','一手先に。'],
    head:B=>B.k==='wall'&&B.has('はねやすめ','バレットパンチ')?`HPと防御に振り、はねやすめで回復しながら受ける。テクニシャンで、先に動けるバレットパンチは威力1.5倍。${B.has('とんぼがえり')?'とんぼがえりで交代する。':''}`
      :B.ab('テクニシャン')&&B.has('バレットパンチ','つるぎのまい')?'つるぎのまいで攻撃を2段階上げる。テクニシャンで、先に動けるバレットパンチは威力1.5倍。'
      :dvxAtkLine(B,1,'攻撃')},
  282:{v:['守りたい人が、','いるから。'],
    head:B=>B.ab('フェアリースキン')&&B.has('ハイパーボイス')?(B.k==='tr'?'フェアリースキンで、ハイパーボイスがフェアリー技になる。相手2匹に当たる。素早さには振らず、トリックルームで先に動く。':`フェアリースキンで、ハイパーボイスがフェアリー技になり、威力も上がる。${B.has('めいそう')?'めいそうで特攻と特防を上げる。':''}`)
      :B.ab('トレース')&&B.has('めいそう','ムーンフォース')?'めいそうで特攻と特防を上げ、ムーンフォースで押す。トレースは、場に出たとき相手の特性を写す（写せない特性もある）。'
      :B.ab('トレース')&&B.has('ムーンフォース')?`特攻${B.s[3]}のムーンフォース。トレースは、場に出たとき相手の特性を写す（写せない特性もある）。`:null},
  637:{v:['灰の空に、','太陽がのぼる。'],
    head:B=>B.has('ちょうのまい')?'ちょうのまい1回で、特攻・特防・素早さが1段階ずつ上がる。舞うほど、先に動いて押せる。':dvxAtkLine(B,3,'特攻')},
  681:{v:['盾でうけ、','剣でかえす。'],
    head:B=>!(B.ab('バトルスイッチ')&&B.has('キングシールド'))?null:B.has('つるぎのまい')?'つるぎのまいは、盾の姿のまま使える。攻撃技で剣の姿に、キングシールドで盾の姿にもどる。'
      :`攻撃技を使うと剣の姿に、キングシールドで盾の姿にもどる。姿で、攻めと守りの数字が入れかわる。${B.has('ワイドガード')?'ワイドガードは、相手の全体技から味方も守る。':''}`},
  132:{v:['きみになる。','だいたい、ね。'],
    head:B=>B.ab('かわりもの')?`場に出ると、目の前の相手に変身する（HPだけは自分のまま）。能力の上がり方も写す。${B.it('こだわりスカーフ')?'こだわりスカーフのぶん、ふつうは同じ相手より先に動ける。':''}`:null},
  748:{v:['12本のあしが、','わが家になる。'],
    head:B=>B.has('どくどく')?`防御${B.s[2]}・特防${B.s[4]}で受け、どくどくで少しずつ削る（どく・はがねタイプには効かない）。${B.ab('さいせいりょく')?'交代するたび、さいせいりょくで回復。':''}`
      :B.has('とびかかる')?`${dvkSpTxt(B)}。とびかかるは、当たると相手の攻撃を1段階下げる。`:null},
  547:{v:['風にのって、','いたずらしに。'],
    head:B=>!B.ab('いたずらごころ')?null:B.has('おいかぜ')?`いたずらごころで、おいかぜを先に出せる。味方の素早さが上がる。${B.has('アンコール')?'アンコールのように相手に使う変化技は、あくタイプには失敗する。':B.has('ちょうはつ')?'ちょうはつのように相手に使う変化技は、あくタイプには失敗する。':'相手に使う変化技は、あくタイプには失敗する。'}`:B.has('アンコール','ちょうはつ')?'いたずらごころで、変化技を先に出せる（あくタイプの相手には失敗する）。アンコールとちょうはつで、相手の動きをしばる。':null},
  248:{v:['歩けば、','地図が変わる。'],
    head:B=>!B.ab('すなおこし')?null:B.has('りゅうのまい')?'場に出ると砂嵐になる。りゅうのまいで、攻撃と素早さを1段階ずつ上げる。'
      :`場に出ると砂嵐になる。砂嵐の中では、いわタイプの特防が1.5倍。${B.it('ふうせん')?'ふうせんは、攻撃を受けるまで、じめんの技を受けない。':B.it('ヨプのみ')?'ヨプのみが、ばつぐんのかくとう技を1回だけ半分にする。':B.has('いわなだれ')&&B.dbl?'いわなだれは相手2匹に当たる。':''}`},
  324:{v:['こうらの中に、','小さな炉。'],
    head:B=>!B.ab('ひでり')?null:B.has('あくび','ステルスロック')?'場に出ると晴れになる。あくびとステルスロックで、後ろの仲間が動きやすい場を作る。':B.has('ふんか')?'場に出ると晴れになる。ふんかは、自分のHPが多いほど強く、晴れでさらに1.5倍。':null},
  531:{v:['心臓の音で、','きもちがわかる。'],
    head:B=>B.has('でんじは','いのちのしずく')?`でんじはで相手を遅くし、いのちのしずくで回復する。${B.ab('さいせいりょく')?'交代するたび、さいせいりょくでもHPが回復。':B.ab('いやしのこころ')&&!B.dbl?'いやしのこころは味方を治す特性なので、シングルでは働かない。':''}`
      :B.ab('いやしのこころ')&&B.has('ハイパーボイス')?`${dvkSpTxt(B)}。ハイパーボイスは相手2匹に当たる。いやしのこころは、ときどき味方の状態異常を治す。`
      :B.ab('さいせいりょく')?`${dvkSpTxt(B)}。交代するたび、さいせいりょくでHPが回復。${B.ty().filter(t=>t!=='ノーマル').slice(0,2).join('・')}の技で、相手の弱点をつく。`:null},
  362:{v:['吐く息ひとつで、','空気がこおる。'],
    head:B=>B.has('ひかりのかべ','まきびし','ちょうはつ')?'ひかりのかべとまきびしで場を作り、ちょうはつで相手の変化技を止める。'
      :B.has('ふぶき','フリーズドライ')?`ふぶきは相手2匹に当たる${B.acc('ふぶき')&&B.acc('ふぶき')<100?`（命中${B.acc('ふぶき')}%）`:''}。フリーズドライは、みずタイプにもばつぐん。`
      :B.ab('フリーズスキン')&&!B.ty().includes('ノーマル')?`${dvkSpTxt(B)}。${B.ty().filter(t=>t!=='こおり').slice(0,3).join('・')}の技で攻める。フリーズスキンが働くノーマル技は、この型には入っていない。`:null}
};
const dvxEd=q=>DVX_ED[q.base||q.no]||null;
const dvxVoice=q=>{const e=dvxEd(q);return e?e.v:null};
/* 役わりの札＝型のデータの判定。説明の文＝編集部の言葉が型に合うときだけそれを、合わなければ判定ごとの事実の文、それも無ければ前の自動の文 */
function dvxRole(M,A){try{return dvxKindM(M).role}catch(x){return DS_ARCHN[A.k](A.k==='weather'?A.w:A.side)}}
function dvxHead(M,A){const e=dvxEd(M.form||M.p);let h=null,B=null;try{B=dvxB(M);h=e&&e.head?e.head(B):null}catch(x){}if(!h&&B)try{h=dvkLine(B)}catch(x){}return h||dsHeadline(M,A)}
