// 組み立ての「行き先」（本番か試し公開か）の決まりと確かめ（2026/12/02 最終点検 4）。
//   tools/build.mjs・tools/preview-package.mjs・tests/preview-isolation.mjs が同じ決まりを使う（決まりを2か所に書かない）。
//   試し公開（BUILD_TARGET=preview）は、本番の設定ファイル（config/public.json）の値を「使わない」。本番の値は「同じでないこと」を確かめるためにだけ読む。
//   試し用の値は環境変数 PREVIEW_* から明示的に受け取り、1つでも欠ける・本番と同じ・形がおかしいときは、組み立てを止める（fail-closed）。
import fs from 'node:fs';
import path from 'node:path';

/* 本番の資源の名前（試し公開に入ってはいけないもの）。変えたらここだけ直す */
export const PROD = {
  api: 'https://pokechan-tap.pokechan.workers.dev',
  apiHost: 'pokechan-tap.pokechan.workers.dev',
  worker: 'pokechan-tap',
  pages: 'pokechan-hub',
  firebaseHost: 'pokechan-hub.firebaseapp.com',
  firebaseProject: 'pokechan-hub',
  pagesHosts: ['pokechan-hub.pages.dev', 'game-kids.app', 'www.game-kids.app']
};

/* 本番の Firebase の値（config/public.json）。試し公開では「使う」のではなく「同じでないか比べる」ためだけに読む */
export function prodFirebase(root) {
  const f = path.join(root, 'config/public.json');
  const j = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {};
  return j.firebase || {};
}

/* 試し公開の設定を環境変数から作る。問題があれば、すべて並べて throw する */
export function previewConfig(env, root) {
  const prod = prodFirebase(root);
  const g = k => String(env[k] || '').trim();
  const E = [];
  const need = ['PREVIEW_API_URL', 'PREVIEW_WORKER_NAME', 'PREVIEW_PAGES_PROJECT', 'PREVIEW_FIREBASE_API_KEY', 'PREVIEW_FIREBASE_AUTH_DOMAIN', 'PREVIEW_FIREBASE_PROJECT_ID', 'PREVIEW_FIREBASE_APP_ID'];
  for (const k of need) if (!g(k)) E.push(`${k} がありません（試し公開は本番の値を使わないので、試し用の値を全部そろえてください）`);
  if (E.length) throw new Error('試し公開の設定が足りません：\n' + E.join('\n'));
  const worker = g('PREVIEW_WORKER_NAME'), pages = g('PREVIEW_PAGES_PROJECT'), pid = g('PREVIEW_FIREBASE_PROJECT_ID');
  const key = g('PREVIEW_FIREBASE_API_KEY'), app = g('PREVIEW_FIREBASE_APP_ID'), authDomain = g('PREVIEW_FIREBASE_AUTH_DOMAIN');
  if (!/^[a-z0-9-]+-preview$/.test(worker) || worker === PROD.worker) E.push('PREVIEW_WORKER_NAME は「〜-preview」で、本番の名前（' + PROD.worker + '）と違うこと');
  if (!/^[a-z0-9-]+-preview$/.test(pages) || pages === PROD.pages) E.push('PREVIEW_PAGES_PROJECT は「〜-preview」で、本番の名前（' + PROD.pages + '）と違うこと');
  let api = null;
  try {
    const u = new URL(g('PREVIEW_API_URL'));
    if (u.protocol !== 'https:' || u.pathname !== '/' || u.search || u.hash || u.username || u.port) E.push('PREVIEW_API_URL は https://名前.アカウント.workers.dev の形（パス・ポートなし）');
    else if (u.hostname === PROD.apiHost) E.push('PREVIEW_API_URL が本番の Worker です');
    else if (!new RegExp('^' + worker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\.[a-z0-9-]+\\.workers\\.dev$').test(u.hostname)) E.push('PREVIEW_API_URL のホスト名は「' + worker + '.〇〇.workers.dev」であること（試し用の Worker の名前と合わせる）');
    else api = u.origin;
  } catch (e) { E.push('PREVIEW_API_URL が URL として読めません'); }
  if (!/^[a-z0-9-]{1,32}-preview$/.test(pid) || pid === prod.projectId || pid === PROD.firebaseProject) E.push('PREVIEW_FIREBASE_PROJECT_ID は「〜-preview」で、本番の Firebase プロジェクトと違うこと');
  if (authDomain !== pid + '.firebaseapp.com' || authDomain === (prod.authDomain || PROD.firebaseHost)) E.push('PREVIEW_FIREBASE_AUTH_DOMAIN は「' + pid + '.firebaseapp.com」であること（本番の認証の窓口ではない）');
  if (!/^AIza[0-9A-Za-z_-]{35}$/.test(key) || key === prod.apiKey) E.push('PREVIEW_FIREBASE_API_KEY の形が違う、または本番と同じです');
  const am = /^1:(\d+):web:[0-9a-f]+$/.exec(app), pm = /^1:(\d+):web:/.exec(prod.appId || '');
  if (!am || app === prod.appId || (pm && am[1] === pm[1])) E.push('PREVIEW_FIREBASE_APP_ID の形が違う、または本番のプロジェクトのものです（別の Firebase プロジェクトで作ったウェブアプリの ID が要ります）');
  if (E.length) throw new Error('試し公開の設定が安全の決まりに合いません：\n' + E.join('\n'));
  return {
    api, worker, pages,
    firebase: { apiKey: key, authDomain, projectId: pid, appId: app },
    authHosts: [pages + '.pages.dev', 'preview.' + pages + '.pages.dev'],
    origins: ['https://' + pages + '.pages.dev', 'https://preview.' + pages + '.pages.dev']
  };
}

/* 本番の資源を指す文字列が、試し公開の成果物（サイト・見出し・取り次ぎの関数）に残っていないか調べる。見つかった所の一覧を返す（空なら合格） */
export function prodHits(text, root) {
  const prod = prodFirebase(root), hits = [];
  const bad = [[PROD.apiHost, '本番の Worker'], [PROD.firebaseHost, '本番の Firebase の窓口']];
  if (prod.apiKey) bad.push([prod.apiKey, '本番の Firebase の apiKey']);
  if (prod.appId) bad.push([prod.appId, '本番の Firebase の appId']);
  if (prod.authDomain && prod.authDomain !== PROD.firebaseHost) bad.push([prod.authDomain, '本番の Firebase の authDomain']);
  for (const [s, why] of bad) if (s && text.includes(s)) hits.push(why + '（' + s + '）');
  if (/"projectId"\s*:\s*"pokechan-hub"/.test(text)) hits.push('本番の Firebase の projectId');
  return hits;
}

/* ディレクトリの中の文字のファイルを全部調べる（画像などの2進は飛ばす） */
export function scanDir(dir, root) {
  const out = [];
  const walk = d => { for (const n of fs.readdirSync(d)) { const f = path.join(d, n), st = fs.statSync(f); if (st.isDirectory()) { walk(f); continue; } if (!/\.(js|mjs|cjs|html|json|css|txt|webmanifest|toml|svg)$|^_headers$/.test(n) && n !== '_headers') continue; const h = prodHits(fs.readFileSync(f, 'utf8'), root); for (const x of h) out.push(path.relative(dir, f) + '：' + x); } };
  walk(dir);
  return out;
}
