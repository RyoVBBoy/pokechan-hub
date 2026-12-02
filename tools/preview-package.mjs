// 試し公開の Pages に載せるものを、本番と混ざらない別の場所（out/preview-pkg）にそろえる（2026/12/02 最終点検 4）。
//   ・dist-preview（BUILD_TARGET=preview で組み立てたサイト）をそのまま dist に
//   ・functions（ログインの窓口の取り次ぎ・共有リンク）を、取り次ぎ先を試し用の Firebase に書きかえて置く
//   そのあと、中身に本番の資源（Worker・Firebase の窓口・apiKey・appId）が1つでも残っていれば止める。公開（wrangler pages deploy）は out/preview-pkg の中から行う。
// 使い方: BUILD_TARGET=preview node tools/build.mjs && node tools/preview-package.mjs   （PREVIEW_* の環境変数が要る）
import fs from 'node:fs';
import path from 'node:path';
import { PROD, previewConfig, scanDir } from './target.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PV = previewConfig(process.env, ROOT);
const SRC_DIST = path.join(ROOT, process.env.BUILD_DIST || 'dist-preview');
const PKG = path.join(ROOT, 'out/preview-pkg');
if (!fs.existsSync(path.join(SRC_DIST, 'version.json')) || JSON.parse(fs.readFileSync(path.join(SRC_DIST, 'version.json'), 'utf8')).target !== 'preview')
  throw new Error('試し公開の組み立て（BUILD_TARGET=preview）ではないサイトは載せません: ' + SRC_DIST);
fs.rmSync(PKG, { recursive: true, force: true });
fs.cpSync(SRC_DIST, path.join(PKG, 'dist'), { recursive: true });
fs.cpSync(path.join(ROOT, 'functions'), path.join(PKG, 'functions'), { recursive: true });
const fn = path.join(PKG, 'functions/__/[[path]].js');
const t = fs.readFileSync(fn, 'utf8');
if (!t.includes(`const FIREBASE_HOST='${PROD.firebaseHost}';`)) throw new Error('functions/__ の FIREBASE_HOST の書き方が変わりました。取り次ぎ先を試し用に書きかえられません');
fs.writeFileSync(fn, t.replace(`const FIREBASE_HOST='${PROD.firebaseHost}';`, `const FIREBASE_HOST='${PV.firebase.authDomain}';`));
const hits = scanDir(PKG, ROOT);
if (hits.length) throw new Error('試し公開に載せるものに本番の資源が残っています：\n' + hits.join('\n'));
console.log('preview package OK:', path.relative(ROOT, PKG), '（取り次ぎ先 ' + PV.firebase.authDomain + '）');
