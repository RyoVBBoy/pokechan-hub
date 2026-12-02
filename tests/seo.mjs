// 検索向けの静的ページ（2026/12/02）：写しの dist に gen-pages で作り（集計は読まない）、題名・説明・canonical・sitemap・匹数・日付・リンクを確かめる
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const TMP=fs.mkdtempSync('/tmp/gk-seo-');fs.cpSync(path.join(ROOT,'dist'),path.join(TMP,'dist'),{recursive:true});
fs.mkdirSync(path.join(TMP,'src'),{recursive:true});fs.copyFileSync(path.join(ROOT,'src/styles.css'),path.join(TMP,'src/styles.css'));
const SITE='https://seo.example.test';
execFileSync(process.execPath,[path.join(ROOT,'tools/gen-pages.cjs')],{env:{...process.env,GEN_ROOT:TMP,GEN_OFFLINE:'1',SITE_URL:SITE},stdio:'pipe',timeout:600000});
const D=path.join(TMP,'dist'),read=f=>fs.readFileSync(path.join(D,f),'utf8');
const sm=read('sitemap.xml'),urls=[...sm.matchAll(/<loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)].map(m=>({u:m[1],d:m[2]}));
ok(urls.length>500,'sitemap の数 '+urls.length);
ok(new Set(urls.map(x=>x.u)).size===urls.length,'sitemap に同じアドレスがない');
ok(urls.every(x=>x.u.startsWith(SITE+'/')),'sitemap は SITE_URL のアドレスだけ');
const today=new Date().toISOString().slice(0,10);
ok(urls.filter(x=>x.d===today).every(x=>x.u===SITE+'/'||x.u===SITE+'/ranking/'),'今日の日付はトップ（とランキング）だけ');
ok(urls.every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.d)&&x.d<=today),'日付の形・未来の日付がない');
ok(/Sitemap: https:\/\/seo\.example\.test\/sitemap\.xml/.test(read('robots.txt')),'robots.txt に sitemap');
/* ページごと：題名・説明・canonical がそろい、題名と canonical は重ならない、canonical は自分のアドレス、ファイルがある */
const titles=new Map(),canon=new Set();let pages=0,missing=[];
for(const {u} of urls){const rel=u.slice(SITE.length+1);const f=rel?path.join(rel,'index.html'):'index.html';
  if(!fs.existsSync(path.join(D,f))){missing.push(rel);continue}pages++;
  const h=read(f),t=(h.match(/<title>([^<]*)<\/title>/)||[])[1]||'',ds=(h.match(/<meta name="description" content="([^"]*)"/)||[])[1]||'',c=(h.match(/<link rel="canonical" href="([^"]*)"/)||[])[1]||'';
  if(!t||!ds||!c)missing.push(rel+'（題名・説明・canonical）');
  if(c&&c!==u)missing.push(rel+'（canonical が違う '+c+'）');
  if(t)titles.set(t,(titles.get(t)||0)+1);canon.add(c)}
ok(!missing.length,'すべてのページにファイル・題名・説明・自分の canonical '+missing.slice(0,5).join(' / '));
const dupT=[...titles].filter(([,c])=>c>1);ok(!dupT.length,'題名が重ならない '+dupT.slice(0,3).map(x=>x[0]).join(' / '));
/* 匹数：トップの説明・一覧の題名が図鑑のデータと同じ */
const nmon=(fs.readFileSync(path.join(ROOT,'src/js/02-data.js'),'utf8').match(/const RAWDATA=`([\s\S]*?)`/)[1].trim().split('\n').length);
ok(read('index.html').includes(`収録ポケモン${nmon}匹`),'トップの説明の匹数 '+nmon);
ok(read('pokemon/index.html').includes(`（${nmon}匹）`),'ポケモン一覧の題名の匹数');
/* ページの中のリンク（同じサイトの静的ページ）が実在する */
const bad=new Set();for(const f of ['pokemon/index.html','type/index.html','build/index.html','pokemon/445/index.html','counter/445/index.html']){
  if(!fs.existsSync(path.join(D,f)))continue;
  for(const m of read(f).matchAll(/href="(\.\.\/|\.\/|\/)?((?:pokemon|counter|type|build)\/[^"#?]*)"/g)){let p=m[2];if(!p.endsWith('/'))continue;if(!fs.existsSync(path.join(D,p,'index.html')))bad.add(p)}}
ok(!bad.size,'ページの中のリンクが実在する '+[...bad].slice(0,5).join(' / '));
fs.rmSync(TMP,{recursive:true,force:true});
console.log(process.exitCode?'seo: NG':`seo: OK（${n}項目・${pages}ページ）`);
