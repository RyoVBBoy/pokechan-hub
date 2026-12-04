// 経営ダッシュボードを1つのファイルにまとめる（ダブルクリックで開ける。サーバー不要・外部への通信なし）
// 使い方: node tools/business/build-dashboard.mjs  →  docs/business/executive-dashboard.standalone.html
import fs from 'node:fs';
import path from 'node:path';
const DIR=path.resolve(path.dirname(new URL(import.meta.url).pathname),'../../docs/business');
export function bundle(){
  const html=fs.readFileSync(path.join(DIR,'executive-dashboard.html'),'utf8');
  const mod=f=>fs.readFileSync(path.join(DIR,f),'utf8').replace(/^export\s+/gm,'').replace(/^if \(typeof process[\s\S]*$/m,'').replace(/^import \{[^}]+\} from '\.\/[a-z-]+\.mjs';\n/gm,'');
  const code=mod('financial-model.mjs')+'\n'+mod('entity-model.mjs')+'\n'+mod('kpi.mjs');
  const out=html.replace(/^import \{[^}]+\} from '\.\/(financial-model|entity-model|kpi)\.mjs';\n/gm,'').replace('<script type="module">','<script type="module">\n'+code.replace(/<\/script/gi,'<\\/script')+'\n');
  if(/from '\.\//.test(out))throw new Error('import が残っています');
  return out;
}
if(import.meta.url===`file://${process.argv[1]}`){fs.writeFileSync(path.join(DIR,'executive-dashboard.standalone.html'),bundle());console.log('wrote executive-dashboard.standalone.html')}
