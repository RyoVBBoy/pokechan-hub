// 公開の順番（2026/12/02）：サーバー（Workers）を先、サイト（Pages）をあと。そのあとに公開の確かめ。テストに受からないと公開しない
import fs from 'node:fs';
import path from 'node:path';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname),'..');
const y=fs.readFileSync(path.join(ROOT,'.github/workflows/deploy.yml'),'utf8');
let n=0;const ok=(c,m)=>{n++;if(!c){console.error('NG',m);process.exitCode=1}};
const at=s=>y.indexOf(s);
const test=at('- name: テスト'),wk=at('- name: サーバーを公開（Cloudflare Workers）'),pg=at('- name: サイトを公開（Cloudflare Pages）'),ver=at('- name: 公開の確かめ');
ok(test>0&&wk>test&&pg>test,'テストのあとに公開する');
ok(wk>0&&pg>wk,'サーバーを先、サイトをあと');
ok(ver>pg,'サイトのあとに公開の確かめ');
ok(/assets\\\.\[0-9a-f\]\*\\\.js|assets\\\\\.\[0-9a-f\]/.test(y)||y.includes("grep -o 'assets/app"),'確かめは、この版の app.js を見る');
ok(/group: deploy\n\s+cancel-in-progress: false/.test(y),'G10 公開の実行は途中で打ち切らない（cancel-in-progress: false）');
console.log(process.exitCode?'deploy-order: NG':`deploy-order: OK（${n}項目）`);
