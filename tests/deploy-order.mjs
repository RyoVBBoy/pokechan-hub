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
ok(y.includes('/api/version')&&y.includes('worker/dist/build.json')&&y.includes('want_build'),'G10 サーバーの版（build）を確かめる（HTTP 200 だけにしない）');
ok(y.includes('want_css')&&y.includes('api_min'),'G10 サイトの app.css と API の段階も確かめる');
ok(/\[ -n "\$want_build" \]/.test(y),'G10 版の印が空なら失敗にする');
{const b=JSON.parse(fs.readFileSync(path.join(ROOT,'worker/dist/build.json'),'utf8')),v=JSON.parse(fs.readFileSync(path.join(ROOT,'dist/version.json'),'utf8'));
  ok(/^[0-9a-f]{16}$/.test(b.build)&&b.api>=v.api_min,'G10 組み立てた版の印がある・サーバーの API の段階がサイトの要る段階以上');
  ok(/^assets\/app\.[0-9a-f]+\.js$/.test(v.js)&&/^assets\/app\.[0-9a-f]+\.css$/.test(v.css),'G10 サイトの版の印（js・css）');
  const w=fs.readFileSync(path.join(ROOT,'worker/dist/worker.js'),'utf8');ok(w.includes(`WORKER_BUILD='${b.build}'`)&&!w.includes('__WORKER_BUILD__'),'G10 サーバーに版の印が入っている')}
const wm=(await import(path.join(ROOT,'worker/dist/worker.js'))).default;
globalThis.caches=globalThis.caches||{default:{match:async()=>null,put:async()=>{}}};
{const r=await wm.fetch(new Request('https://x.dev/api/version'),{},{waitUntil(){}});const j=await r.json();
  const b=JSON.parse(fs.readFileSync(path.join(ROOT,'worker/dist/build.json'),'utf8'));ok(r.status===200&&j.build===b.build&&j.api===b.api,'G10 /api/version が組み立てた版を返す '+JSON.stringify(j))}
/* G10：試し公開は本番に触れない（手で実行のみ・本番と違う D1/Worker/Pages・cron/R2/AI の切りかえなし） */
{const pv=fs.readFileSync(path.join(ROOT,'.github/workflows/preview.yml'),'utf8');
  ok(/on:\n\s+workflow_dispatch:\n/.test(pv)&&!/\n\s+push:/.test(pv)&&!/schedule:/.test(pv),'G10 試し公開は手で実行したときだけ');
  ok(pv.includes('"$D1_PREV" != "$D1_PROD"')&&pv.includes('*-preview)')&&pv.includes("grep -qE 'crons|r2_buckets|EXT_AI|AI_ENABLED|AI_B1'"),'G10 試し公開は本番の D1・名前を使わず、cron・R2・AI の切りかえを付けない');
  ok(!/secrets\.(ADMIN_TOKEN|APP_TOKEN|GEMINI|ANTHROPIC|OPENAI|CLOUDFLARE_API_TOKEN|CLOUDFLARE_ACCOUNT_ID)/.test(pv),'G10 試し公開に本番の合言葉・AI のキー・本番の Cloudflare の鍵を渡さない');
  ok(/environment: preview/.test(pv)&&pv.includes('secrets.PREVIEW_CLOUDFLARE_API_TOKEN'),'G10 試し公開は専用の Environment と試し用の鍵だけを使う');
  ok(!/^\s+keep_vars = true/m.test(pv)&&/^\s+keep_vars = false/m.test(pv),'G10 試し公開は Worker の既存の変数を引きつがない');
  ok(pv.includes('BUILD_TARGET: preview')&&pv.includes('WORKER_TARGET: preview')&&pv.includes('tools/preview-package.mjs')&&pv.includes('tests/preview-isolation.mjs')&&pv.includes('worker/dist-preview/worker.js'),'G10 試し用の組み立て・一式・隔離の確かめを通してから公開する');
  ok(pv.includes('"target":"preview"')&&pv.includes('out/preview-pkg'),'G10 公開後に試し公開の Worker であることを確かめ、組み立てた一式を公開する');
  ok(/cd out\/preview-pkg && npx --yes wrangler@3 pages deploy dist /.test(pv)&&(pv.match(/pages deploy/g)||[]).length===1,'G10 本番用の dist を試し用のサイトとして公開しない')}
console.log(process.exitCode?'deploy-order: NG':`deploy-order: OK（${n}項目）`);
