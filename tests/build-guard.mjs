// Refuse to run tests against missing or stale build artifacts (2026/12/01: a CI run whose
// browser install failed went on to run tests without dist/ and worker/dist/, producing misleading
// ERR_MODULE_NOT_FOUND failures). Each artifact must exist and be at least as new as its sources.
import fs from 'node:fs';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const newest=dir=>{let t=0;const walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);
  if(e.isDirectory())walk(p);else t=Math.max(t,fs.statSync(p).mtimeMs)}};walk(path.join(ROOT,dir));return t};
export function buildProblems(){
  const out=[];
  const chk=(art,srcs)=>{const p=path.join(ROOT,art);
    if(!fs.existsSync(p)){out.push(art+' is missing');return}
    const a=fs.statSync(p).mtimeMs,s=Math.max(...srcs.map(newest));
    if(a+1<s)out.push(art+' is older than its sources ('+srcs.join(', ')+')');};
  chk('dist/index.html',['src']);
  chk('worker/dist/worker.js',['worker/src','src/js']);
  return out;
}
export function assertBuilt(){
  const pr=buildProblems();
  if(pr.length){console.error('Build artifacts are not usable: '+pr.join('; ')+'. Run: node tools/build.mjs && python3 worker/build.py');process.exit(2)}
}
if(import.meta.url==='file://'+process.argv[1])assertBuilt();
