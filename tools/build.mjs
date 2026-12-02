// サイトの組み立て：src/ → dist/
//   - JS（src/js を order.json の順につなげる）と CSS を、中身に応じた名前（ハッシュ付き）で dist/assets/ に出す
//   - ファイル名が変わるので、ブラウザは古いキャッシュを使わず、変わっていないファイルは長く使い回せる
// 使い方: node tools/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { PROD, previewConfig, scanDir } from './target.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const SRC = path.join(ROOT, 'src');
/* 行き先（2026/12/02 最終点検 4）：BUILD_TARGET=preview は試し公開用。本番の config/public.json の値は使わず、PREVIEW_* の試し用の値だけで組み立てる
   （欠けている・本番と同じ・形がおかしいときは止める）。出力先は BUILD_DIST（試し公開のはじめは dist-preview。本番の dist は上書きしない） */
const TARGET = process.env.BUILD_TARGET === 'preview' ? 'preview' : (process.env.BUILD_TARGET && process.env.BUILD_TARGET !== 'production' ? (() => { throw new Error('BUILD_TARGET は production か preview です'); })() : 'production');
const PV = TARGET === 'preview' ? previewConfig(process.env, ROOT) : null;
const DIST = path.join(ROOT, process.env.BUILD_DIST || (TARGET === 'preview' ? 'dist-preview' : 'dist'));
const OUTD = path.join(ROOT, TARGET === 'preview' ? 'out/preview' : 'out');
/* 試し公開の JS・チャンクでは、本番の Worker の名前が書かれた初期値を、試し用の API に置きかえる（あとで調べて残っていれば止める） */
const subApi = t => PV ? t.replaceAll(PROD.api, PV.api) : t;
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 10);

const order = JSON.parse(fs.readFileSync(path.join(SRC, 'js/order.json'), 'utf8'));
/* 使う画面でだけ読む部品（src/js/lazy.json、2026/12/01）：app.js から外し、chunk に分ける。1ファイル版（out/single.html）は全部を入れる */
const lazyCfg = JSON.parse(fs.readFileSync(path.join(SRC, 'js/lazy.json'), 'utf8'));
const lazyNames = Object.keys(lazyCfg).filter(k => !k.startsWith('_'));
const lazyFiles = new Set(lazyNames.flatMap(k => lazyCfg[k]));
for (const f of lazyFiles) if (!order.includes(f)) throw new Error(`lazy.json の ${f} が order.json にありません`);
const jsAll = subApi(order.map(f => fs.readFileSync(path.join(SRC, 'js', f), 'utf8')).join(''));
const chunks = Object.fromEntries(lazyNames.map(k => { const c = lazyCfg[k].map(f => fs.readFileSync(path.join(SRC, 'js', f), 'utf8')).join(''); return [k, { name: `assets/chunk-${k}.${hash(subApi(c))}.js`, code: subApi(c) }]; }));
const js = subApi(`const LAZY_CHUNKS=${JSON.stringify(Object.fromEntries(Object.entries(chunks).map(([k, v]) => [k, v.name])))};\n` + order.filter(f => !lazyFiles.has(f)).map(f => fs.readFileSync(path.join(SRC, 'js', f), 'utf8')).join(''));
/* 文字サイズ（2026/11/11、src/js/71-fontsize.js）：文字の大きさ（font-size と font の大きさ）を「もとの大きさ × var(--fsk, 1)」に書きかえて出す。
   --fsk を変えるだけでサイト全体の文字がいっぺんに変わる（はじめは1なので見た目は同じ）。
   iPhone は16px未満の入力欄を押すと画面が拡大されるので、入力欄（input・textarea・select）の16px以上の大きさは16px未満にしない */
const fsScale = text => text.replace(/([^{}]*)\{([^{}]*)\}/g, (all, sel, body) => {
  const inp = /(^|[\s,>+~(])(input|textarea|select)\b/.test(sel.replace(/\/\*[\s\S]*?\*\//g, ''));
  const sz = px => { const k = `calc(${px}px * var(--fsk, 1))`; return inp && +px >= 16 ? `max(${px}px, ${k})` : k; };
  const b = body
    .replace(/(^|[;\s])font-size:\s*([\d.]+)px/g, (m, a, px) => `${a}font-size:${sz(px)}`)
    .replace(/(^|[;\s])font:([^;}]*?)(^|\s)([\d.]+)px(?=[\s/])/g, (m, a, pre, sp, px) => `${a}font:${pre}${sp}${sz(px)}`);
  return `${sel}{${b}}`;
});
const css = fsScale(fs.readFileSync(path.join(SRC, 'styles.css'), 'utf8'));
const shell = fs.readFileSync(path.join(SRC, 'index.html'), 'utf8');
// 公開してよい設定（Firebase のウェブ用の値など）を window.PC_CONFIG としてページに入れる
const cfgFile = path.join(ROOT, 'config/public.json');
const cfg = TARGET === 'preview' ? {} : (fs.existsSync(cfgFile) ? JSON.parse(fs.readFileSync(cfgFile, 'utf8')) : {});
const fb = TARGET === 'preview' ? PV.firebase : (cfg.firebase || {});
const ai = cfg.ai || {};
/* 試し公開：AI はすべて止める（設定ファイルから読まない）。api＝この試し公開の Worker、authHosts＝ログインの窓口をサイトの中に置ける試し用のアドレス、target＝画面・テストが試し公開と分かる印 */
const pub = TARGET === 'preview'
  ? { target: 'preview', api: PV.api, authHosts: PV.authHosts, firebase: { apiKey: fb.apiKey, authDomain: fb.authDomain, projectId: fb.projectId, appId: fb.appId }, apple: false, ai: { enabled: false, partyConsult: false, auditHold: true, adminPreview: false } }
  : { firebase: fb.apiKey ? { apiKey: fb.apiKey, authDomain: fb.authDomain, projectId: fb.projectId, appId: fb.appId } : null, apple: !!cfg.apple, ai: { enabled: ai.enabled === true, partyConsult: ai.partyConsult === true, auditHold: ai.auditHold !== false, adminPreview: ai.auditHold !== false && ai.adminPreview === true } };
const cfgTag = `<script>window.PC_CONFIG=${JSON.stringify(pub).replace(/</g, '\\u003c')};</script>`;

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST, 'assets'), { recursive: true });
const jsName = `assets/app.${hash(js)}.js`, cssName = `assets/app.${hash(css)}.css`;
fs.writeFileSync(path.join(DIST, jsName), js);
for (const v of Object.values(chunks)) fs.writeFileSync(path.join(DIST, v.name), v.code);
fs.writeFileSync(path.join(DIST, cssName), css);
if (!shell.includes('__JS__') || !shell.includes('__CSS__')) throw new Error('src/index.html に __JS__ / __CSS__ がありません');
/* 収録ポケモンの数（2026/12/01）：手で書かず、02-data.js の RAWDATA の行の数から入れる */
const NMON = (() => { const m = fs.readFileSync(path.join(SRC, 'js/02-data.js'), 'utf8').match(/const RAWDATA=`([\s\S]*?)`/); if (!m) throw new Error('02-data.js の RAWDATA が見つかりません'); return m[1].trim().split('\n').length; })();
if (!shell.includes('__NMON__')) throw new Error('src/index.html に __NMON__ がありません');
fs.writeFileSync(path.join(DIST, 'index.html'), shell.replace('__NMON__', String(NMON)).replace('<script src="__JS__"></script>', cfgTag + `<script src="${jsName}"></script>`).replace('__CSS__', cssName));

// 1ファイル版（オフラインで開いて確かめる用）。公開しない（中に大きなスクリプトがあり、下のセキュリティの決まりに合わないため）＝ out/ に置く
fs.mkdirSync(OUTD, { recursive: true });
const single = shell.replace('__NMON__', String(NMON)).replace('<link rel="stylesheet" href="__CSS__">', `<style>${css}</style>`).replace('<script src="__JS__"></script>', cfgTag + `<script>${jsAll}</script>`);
if (!PV) fs.writeFileSync(path.join(ROOT, 'out/single.html'), single);   // 試し公開には1ファイル版を作らない

// src/static の中身（通知の受け取り sw.js・ホーム画面用の manifest とアイコン）はそのまま dist に置く
const ST = path.join(SRC, 'static');
if (fs.existsSync(ST)) for (const f of fs.readdirSync(ST)) fs.copyFileSync(path.join(ST, f), path.join(DIST, f));
// オフライン（2026/12/01）：sw.js に、この版の画面の部品の一覧と版の印を入れる（版が変わると古い保存を消す）
{const swp = path.join(DIST, 'sw.js');
  if (fs.existsSync(swp)) {
    const shellFiles = ['./', 'index.html', jsName, cssName, 'manifest.webmanifest', 'logo.png', 'icon-192.png'].filter(f => f === './' || fs.existsSync(path.join(DIST, f)));
    const ver = hash(jsName + cssName + fs.readFileSync(path.join(DIST, 'index.html'), 'utf8'));
    const t = fs.readFileSync(swp, 'utf8');
    if (!t.includes('__SW_VER__') || !t.includes('__SW_SHELL__')) throw new Error('sw.js に __SW_VER__ / __SW_SHELL__ がありません');
    fs.writeFileSync(swp, t.replaceAll('__SW_VER__', ver).replaceAll('__SW_SHELL__', JSON.stringify(shellFiles)));
  }}

// G10（2026/12/02）：この版のサイトの印（公開の確かめに使う）。API_MIN＝このサイトが要るサーバーの API の段階（worker/build.py の API_LEVEL 以下）
const API_MIN = 3;
fs.writeFileSync(path.join(DIST, 'version.json'), JSON.stringify({ js: jsName, css: cssName, api_min: API_MIN, ...(PV ? { target: 'preview' } : {}) }));
// _headers（Cloudflare Pages）：キャッシュ＋セキュリティの決まり（2026/11/05 セキュリティ対策）
//   /__/（Firebase のログインの窓口を取り次ぐ所）は Firebase 自身の決まりで動くので、ここの決まりを外す（自分のページの中に埋め込まれるため）
//   CSP＝このページが読み込んでよい場所の一覧。書かれていない場所のスクリプト・通信・埋め込みはブラウザが止める（XSS の被害を小さくする最後の壁）
//   ページの中に直接書いたスクリプトは PC_CONFIG の1つだけで、その中身の指紋（sha256）だけを許す
const sha = s => crypto.createHash('sha256').update(s).digest('base64');
const cfgHash = `'sha256-${sha(cfgTag.replace(/^<script>|<\/script>$/g, ''))}'`;
const API = PV ? PV.api : PROD.api;
const AUTH_FRAME = PV ? PV.firebase.authDomain : PROD.firebaseHost;
const CSP = [
  "default-src 'self'",
  `script-src 'self' ${cfgHash} https://www.gstatic.com https://apis.google.com https://cdn.jsdelivr.net 'wasm-unsafe-eval'`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src 'self' data: blob: ${API}`,
  `connect-src 'self' ${API} https://*.googleapis.com https://www.gstatic.com https://apis.google.com https://championsbattledata.com https://cdn.jsdelivr.net`,
  "worker-src 'self' blob:",
  "media-src 'self' blob: data:",
  `frame-src 'self' https://${AUTH_FRAME} https://accounts.google.com https://apis.google.com`,
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests'
].join('; ');
const SEC = `  Content-Security-Policy: ${CSP}
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), hid=(), midi=(), magnetometer=(), gyroscope=(), accelerometer=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin-allow-popups
  Cross-Origin-Resource-Policy: same-origin
  X-Permitted-Cross-Domain-Policies: none
`;
fs.writeFileSync(path.join(DIST, '_headers'), `/*
${SEC}/__/*
  ! Content-Security-Policy
  ! X-Frame-Options
  ! Cross-Origin-Resource-Policy
  ! Cross-Origin-Opener-Policy
/sw.js
  Cache-Control: public, max-age=0, must-revalidate
/assets/app.*
  Cache-Control: public, max-age=31536000, immutable
/*.html
  Cache-Control: public, max-age=0, must-revalidate
/
  Cache-Control: public, max-age=0, must-revalidate
`);
fs.writeFileSync(path.join(OUTD, 'csp.txt'), CSP);
/* 試し公開：本番の資源を指す文字列が成果物に1つでも残っていたら、公開の前に止める */
if (PV) { const hits = scanDir(DIST, ROOT); if (hits.length) throw new Error('試し公開の成果物に本番の資源が残っています：\n' + hits.join('\n')); }
console.log('built', jsName, (js.length / 1024).toFixed(0) + 'KB', cssName, (css.length / 1024).toFixed(0) + 'KB');
