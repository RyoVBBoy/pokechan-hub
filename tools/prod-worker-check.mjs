// 本番のサーバー（Worker）を外から確かめる（2026/12/04）。読むだけ・合言葉は使わない・数を増やす書きこみはしない。
// 使い方：node tools/prod-worker-check.mjs [サーバーのアドレス]（既定は本番）。GitHub Actions の prod-worker-check.yml から流す。
// 確かめること：①だれでも見られる API が動く ②安全のための見出し ③呼び出してよいサイトだけに CORS
// ④ログインが要る API はログインなしで断る ⑤管理用の API は合言葉なしで断る（合言葉を送らない＝まちがいの回数にも数えない）
// ⑥定着の計測・静的ページの解析・AI は無効（受け付けない）⑦閉じた受け口（背面タップ）は 410 ⑧形のおかしい記録は断る
// ⑥⑧はサーバーが受け付けない形だけを送るので、記録は増えない（もし有効になっていたら、それ自体がこのテストの失敗になる）。
const API = (process.argv[2] || process.env.WORKER_URL || 'https://pokechan-tap.pokechan.workers.dev').replace(/\/+$/, '');
const SITE = 'https://pokechan-hub.pages.dev', EVIL = 'https://evil.example';
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK ' : 'NG ') + m); if (!c) bad++; };
const req = async (p, o = {}) => { const r = await fetch(API + p, { redirect: 'manual', ...o, headers: { 'User-Agent': 'gamekids-ci-check', ...(o.headers || {}) } });
  let t = ''; try { t = await r.text(); } catch (e) {} return { s: r.status, h: r.headers, t }; };
const post = (p, body, origin = SITE) => req(p, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain' }, body: JSON.stringify(body) });
const jmon = () => { const n = Date.now() + 9 * 36e5, d = new Date(n), wd = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - wd)).toISOString().slice(0, 10); };

console.log('対象：' + API);
// ① だれでも見られる API
const se = await req('/api/seasons', { headers: { Origin: SITE } });
ok(se.s === 200 && /^\s*[\[{]/.test(se.t), `GET /api/seasons → ${se.s}（JSON）`);
const tl = await req('/api/tl', { headers: { Origin: SITE } });
ok(tl.s === 200, `GET /api/tl → ${tl.s}`);
// ② 安全のための見出し（API）
const h = se.h;
ok(h.get('x-content-type-options') === 'nosniff', 'X-Content-Type-Options: nosniff');
ok(h.get('x-frame-options') === 'DENY', 'X-Frame-Options: DENY');
ok(/max-age=\d{7,}/.test(h.get('strict-transport-security') || ''), 'Strict-Transport-Security: ' + h.get('strict-transport-security'));
ok(/default-src 'none'/.test(h.get('content-security-policy') || '') && /sandbox/.test(h.get('content-security-policy') || '') && /frame-ancestors 'none'/.test(h.get('content-security-policy') || ''), "CSP: default-src 'none'; frame-ancestors 'none'; sandbox");
ok(h.get('referrer-policy') === 'no-referrer', 'Referrer-Policy: no-referrer');
ok(h.get('cross-origin-resource-policy') === 'same-site', 'Cross-Origin-Resource-Policy: same-site');
// ③ CORS
ok(h.get('access-control-allow-origin') === SITE, `CORS：自分のサイト（${SITE}）は許可`);
const ev = await req('/api/seasons', { headers: { Origin: EVIL } });
ok(!ev.h.get('access-control-allow-origin'), 'CORS：ほかのサイトは許可しない');
// ④ ログインが要る API
for (const [m, p] of [['GET', '/api/me'], ['GET', '/api/me/teams'], ['GET', '/api/me/memo'], ['GET', '/api/me/favs'], ['GET', '/api/me/bookmarks']]) {
  const r = await req(p, { method: m, headers: { Origin: SITE } }); ok(r.s === 401, `${m} ${p}（ログインなし）→ ${r.s}`); }
const bt = await req('/api/me', { headers: { Origin: SITE, Authorization: 'Bearer not-a-real-token' } });
ok(bt.s === 401, `GET /api/me（偽のトークン）→ ${bt.s}`);
const pt = await req('/api/me/teams', { method: 'POST', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: '{"list":[]}' });
ok(pt.s === 401, `POST /api/me/teams（ログインなし）→ ${pt.s}`);
const dm = await req('/api/dm', { headers: { Origin: SITE } });
ok(dm.s === 401 || dm.s === 404, `GET /api/dm（ログインなし）→ ${dm.s}`);
// ⑤ 管理用の API（合言葉を送らない）
for (const p of ['/api/admin/hits', '/api/admin/quota']) { const r = await req(p, { headers: { Origin: SITE } }); ok(r.s === 401 || r.s === 403, `GET ${p}（合言葉なし）→ ${r.s}`); }
// ⑥ 無効のままの機能
const wk = jmon();
const rc = await post('/api/hit', { c: wk, w: 0 }); ok(rc.s === 400, `定着の計測 {c:'${wk}',w:0} → ${rc.s}（400＝無効）`);
const ra = await post('/api/hit', { a: wk, w: 0 }); ok(ra.s === 400, `定着の使い始め {a:'${wk}',w:0} → ${ra.s}（400＝無効）`);
const sa = await post('/api/hit', { s: 'p', v: 1, r: 'direct' }); ok(sa.s === 400, `静的ページの解析 {s:'p'} → ${sa.s}（400＝無効）`);
for (const p of ['/api/ai/v1/context', '/api/ai/v1/answer']) {
  const r = await req(p, { method: p.endsWith('answer') ? 'POST' : 'GET', headers: { Origin: SITE, 'Content-Type': 'application/json' }, body: p.endsWith('answer') ? '{}' : undefined });
  ok(r.s === 503 && /ai_disabled/.test(r.t), `AI ${p} → ${r.s} ${(r.t.match(/ai_disabled/) || [''])[0]}`); }
// ⑦ 閉じた受け口
const tap = await req('/', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: 'x' });
ok(tap.s === 410, `POST /（背面タップ、終了）→ ${tap.s}`);
// ⑧ 形のおかしい記録は断る（記録は増えない）
const be = await post('/api/hit', { e: 'not_a_real_event' }); ok(be.s === 400, `表にない操作の記録 → ${be.s}`);
const bx = await post('/api/hit', { c: wk, w: 0, uid: 'x' }); ok(bx.s === 400, `余計な項目つきの定着の記録 → ${bx.s}`);
console.log(bad ? `NG ${bad}件` : 'すべて合格'); process.exit(bad ? 1 : 0);
