// 検索向けページの技術的な点検（読むだけ。ネットワーク・書き込みなし）
// 使い方: node tools/business/seo-audit.mjs [dist] [--site https://example] [--json] [--gate]
// --gate: 重大な問題（CRITICAL）があるときだけ終了コード1（公開の流れで使う）
// 出力: 問題の一覧（error=公開前に直す / warn=直すと良い）と集計。error があれば終了コード1。
import fs from 'node:fs';
import path from 'node:path';

const attr=(tag,name)=>{const m=tag.match(new RegExp(`\\s${name}\\s*=\\s*"([^"]*)"`,'i'));return m?m[1]:null};
const metaBy=(html,key,val)=>{for(const m of html.matchAll(/<meta\b[^>]*>/gi)){if((attr(m[0],key)||'').toLowerCase()===val)return attr(m[0],'content')}return null};
const unesc=s=>s==null?s:s.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');

export function auditPage(html,{rel,site}){
  const issues=[];const add=(sev,code,msg)=>issues.push({sev,code,rel,msg});
  const title=unesc((html.match(/<title>([\s\S]*?)<\/title>/i)||[])[1]?.trim()??null);
  const robots=(metaBy(html,'name','robots')||'').toLowerCase();
  const noindex=/noindex/.test(robots);
  const desc=unesc(metaBy(html,'name','description'));
  const canon=(()=>{for(const m of html.matchAll(/<link\b[^>]*>/gi)){if((attr(m[0],'rel')||'').toLowerCase()==='canonical')return attr(m[0],'href')}return null})();
  const h1=(html.match(/<h1[\s>]/gi)||[]).length;
  if(!title)add('error','title-missing','<title> がない');
  else if([...title].length>70)add('warn','title-long',`題名が${[...title].length}文字（検索結果で省略されやすい）`);
  if(!noindex){
    if(!desc)add('error','desc-missing','meta description がない・空');
    else if([...desc].length<50)add('warn','desc-short',`説明が${[...desc].length}文字と短い`);
    else if([...desc].length>160)add('warn','desc-long',`説明が${[...desc].length}文字（省略されやすい）`);
    if(!canon)add('error','canonical-missing','canonical がない');
    else{
      if(!/^https:\/\//.test(canon))add('error','canonical-relative',`canonical が絶対URLでない: ${canon}`);
      if(site){const want=site+'/'+(rel==='index.html'?'':rel.replace(/index\.html$/,''));if(canon!==want)add('error','canonical-mismatch',`canonical ${canon} ≠ ${want}`)}
    }
    if(h1!==1&&rel!=='index.html')add('warn','h1-count',`h1 が${h1}個`);
    if(!metaBy(html,'property','og:title')&&rel!=='index.html')add('warn','og-missing','og:title がない');
  }
  for(const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)){try{JSON.parse(m[1])}catch(e){add('error','jsonld-invalid','JSON-LD が読めない')}}
  return {rel,title,desc,canon,noindex,issues};
}

export function auditDist(dir,{site=''}={}){
  site=site.replace(/\/$/,'');
  const pages=[];
  const walk=d=>{for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory())walk(p);else if(f.name.endsWith('.html'))pages.push(path.relative(dir,p).split(path.sep).join('/'))}};
  walk(dir);
  const res=pages.sort().map(rel=>auditPage(fs.readFileSync(path.join(dir,rel),'utf8'),{rel,site}));
  const issues=res.flatMap(r=>r.issues);
  const g=(sev,code,msg,rel='-')=>issues.push({sev,code,rel,msg});
  // 404 は検索に出さない
  const p404=res.find(r=>r.rel==='404.html');if(p404&&!p404.noindex)g('error','404-indexable','404.html に noindex がない','404.html');
  // 題名・説明の重複
  const dup=(key,code)=>{const m=new Map();for(const r of res){if(r.noindex||!r[key])continue;(m.get(r[key])||m.set(r[key],[]).get(r[key])).push(r.rel)}for(const[v,l]of m)if(l.length>1)g('warn',code,`${l.length}ページで同じ: ${v.slice(0,40)}… (${l.slice(0,3).join(', ')})`)};
  dup('title','title-dup');dup('desc','desc-dup');
  // robots.txt と sitemap
  const robots=fs.existsSync(path.join(dir,'robots.txt'))?fs.readFileSync(path.join(dir,'robots.txt'),'utf8'):null;
  const home=res.find(r=>r.rel==='index.html');if(home&&home.noindex)g('error','home-noindex','トップページに noindex がある','index.html');
  if(robots){let star=false;for(const l of robots.split(/\r?\n/)){const m=l.match(/^\s*(user-agent|disallow)\s*:\s*(\S*)/i);if(!m)continue;if(/user-agent/i.test(m[1]))star=m[2]==='*';else if(star&&m[2]==='/')g('error','robots-blockall','robots.txt が全ページを止めている（Disallow: /）')}}
  if(!robots)g('error','robots-missing','robots.txt がない');else if(!/^Sitemap:\s*https:\/\//mi.test(robots))g('error','robots-sitemap','robots.txt に Sitemap がない');
  const smf=path.join(dir,'sitemap.xml');let sm=[];let lastmods=[];
  if(!fs.existsSync(smf))g('error','sitemap-missing','sitemap.xml がない');
  else{const x=fs.readFileSync(smf,'utf8');sm=[...x.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);lastmods=[...x.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map(m=>m[1]);
    if(new Set(sm).size!==sm.length)g('error','sitemap-dup','sitemap に同じURLが2回');
    const toRel=u=>{const p=site&&u.startsWith(site+'/')?u.slice(site.length+1):u.replace(/^https?:\/\/[^/]+\//,'');return p===''?'index.html':p.replace(/\/?$/,'/')+'index.html'};
    const have=new Set(res.map(r=>r.rel));
    for(const u of sm){const r=toRel(u);if(!have.has(r))g('error','sitemap-404',`sitemap のURLにページがない: ${u}`);const pr=res.find(q=>q.rel===r);if(pr&&pr.noindex)g('error','sitemap-noindex',`noindex のページが sitemap にある: ${u}`)}
    const inSm=new Set(sm.map(toRel));
    for(const r of res)if(!r.noindex&&r.rel!=='404.html'&&!inSm.has(r.rel))g('warn','sitemap-orphan',`sitemap にない検索向けページ`,r.rel);
    if(lastmods.length>20&&new Set(lastmods).size===1)g('warn','lastmod-uniform','全ページの lastmod が同じ日付（内容が変わっていないページにも付けると、検索エンジンに無視されやすい）');
  }
  const count=s=>issues.filter(i=>i.sev===s).length;
  return {pages:res.length,indexable:res.filter(r=>!r.noindex).length,sitemap:sm.length,errors:count('error'),warnings:count('warn'),issues};
}

// 公開を止める条件（2026/12/04）：検索から消える・大きく壊れることが確かな error だけ。説明の長さ・重複などは止めない。
export const CRITICAL=new Set(['robots-missing','robots-sitemap','robots-blockall','home-noindex','sitemap-missing','sitemap-404','sitemap-noindex','sitemap-dup','canonical-relative','canonical-mismatch','404-indexable','title-missing','jsonld-invalid']);
export const gateFail=r=>r.issues.filter(i=>i.sev==='error'&&CRITICAL.has(i.code));

if(import.meta.url===`file://${process.argv[1]}`){
  const a=process.argv.slice(2);const dir=a.find(x=>!x.startsWith('--')&&a[a.indexOf(x)-1]!=='--site')||'dist';
  const si=a.indexOf('--site');let site=(si>=0?a[si+1]:(process.env.SITE_URL||'')).trim().replace(/\/+$/,'');if(site&&!/^https?:\/\//.test(site))site='https://'+site;
  const r=auditDist(dir,{site});
  if(a.includes('--json'))console.log(JSON.stringify(r,null,1));
  else{
    console.log(`ページ ${r.pages}（検索向け ${r.indexable}）・sitemap ${r.sitemap}・error ${r.errors}・warn ${r.warnings}`);
    const by={};for(const i of r.issues)(by[i.sev+' '+i.code]||(by[i.sev+' '+i.code]=[])).push(i);
    for(const[k,l]of Object.entries(by))console.log(`${k} ×${l.length}  例: ${l[0].rel} ${l[0].msg}`);
  }
  if(a.includes('--gate')){const f=gateFail(r);if(f.length){console.log(`公開を止めます：重大な問題 ${f.length}件`);for(const i of f.slice(0,20))console.log(`  ${i.code} ${i.rel} ${i.msg}`)}else console.log('重大な問題はありません（公開の条件を満たします）');process.exit(f.length?1:0)}
  process.exit(r.errors?1:0);
}
