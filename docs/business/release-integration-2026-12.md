# 事業の変更を製品の公開版に合わせる準備（2026-12-04）

- このブランチ：`claude/festive-mayer-qrujrb`（PR #43、下書き・マージしない）。
- 公開版（いまの main）：`4348c6f`（PR #42 のマージ。#41 は #42 に含まれる）。2026-12-04 にこのブランチへ取りこみ済み（`693ee22`）。#42 の保存まわりの直し・製品の改善はそのまま残しています。

## 製品のファイルで、このブランチが変えるもの

| ファイル | 変えたこと | 公開したときの動き |
|---|---|---|
| `src/js/88-retention.js`（新しい）・`order.json` に1行 | 定着の計測 | **無効**（`analytics.retention:false`）。何も送らず、端末にも何も置かない |
| `src/js/43-usage.js` | 上の計測を呼ぶ2行（無効なら何もしない） | 今までの記録は変わらない（tests/admhits.mjs で確認） |
| `worker/src/hits.js` | 定着・静的ページの記録の受け口 | 変数（`RETENTION_ENABLED`・`STATIC_ANALYTICS_ENABLED`）がなければ 400 で数えない。今までの記録は変わらない |
| `config/public.json` | `analytics.retention:false` | 変化なし |
| `tools/gen-pages.cjs` | 404 を検索に出さない・説明を足す・ツールの検索向けページ14・lastmod はランキングだけ・解析（無効）・Search Console の目印（任意） | 検索向けページが14増える（613→627） |
| `src/index.html` | meta description（PR #25 の内容） | 説明の文が変わる |
| `.github/workflows/deploy.yml` | ①Variables の `GSC_VERIFICATION`・`STATIC_ANALYTICS` を組み立てに渡す（未設定なら何もしない）②**SEO の重大な問題があれば公開を止める**手順 ③`tests/business.mjs` | 公開の流れに手順が2つ増える |

## SEO の公開の条件（`seo-audit.mjs --gate`）
- main の最新（`bbe6f77`）を含むこのブランチで、本番と同じ手順（`build.mjs` → `gen-pages.cjs`）で作り、確かめました。
  - 結果：627ページ・重大な問題0件（warn 1件＝`tool/cmp/` の説明46文字）→ 公開は止まらない。
- 止めるのは、検索から消える・大きく壊れることが確かな問題だけです（`CRITICAL`）。説明の長さや重複では止めません。
- 公開の手順で `SITE_URL` に `https://` がなくても、点検の側で補います（gen-pages と同じ）。

## main（PR #42）を取りこんだときの衝突（2026-12-04、解決済み）

| ファイル | 直し方 |
|---|---|
| `CLAUDE.md` | 事業のメモと製品のメモ（はやてがえし・型の品質など）を両方残した |
| `src/js/order.json` | `88-retention.js` と `88-buildcheck.js`・`88-party-core.js`・`89-battle-scenarios.js` を全部残した（どれも 97 より前） |

- 取りこんだあと、本番と同じ手順で作り直し、SEO の公開の条件を確かめました：627ページ・重大な問題0件（warn 1件）。
- `tests/business.mjs` 41件すべて合格。

## ほかの開いている PR との重なり（2026-12-04 時点、#42 の取りこみ前に調べたもの）

| PR | 重なるファイル | 衝突のしかた | 直し方 |
|---|---|---|---|
| #41（P04 はやてがえし） | `CLAUDE.md` | 同じ場所への追記 | 両方の行を残す |
| #40（図鑑の型・育成） | `src/js/order.json` | 87-ai.js の後ろに、どちらも1行を足す | 2行とも残す（`88-retention.js`・`90-buildguide.js`。どちらも 97 より前） |
| #38・#33・#32 | 多数 | main より古い土台なので、このブランチと関係なく main と衝突している | それぞれの PR の作業で直す |

- 前は `tests/run.mjs` も #40・#41 と衝突していました（同じ1行の一覧）。`tests/business.mjs` を `run.mjs` から外し、`deploy.yml` の別の手順にしたので、この衝突はなくなりました。

## マージの順番の提案（依頼主が決める）
1. （済）製品の PR #42 を先にマージ（#41 は #42 に含まれる）。
2. （済）このブランチに main を取りこみ、衝突を直して、テストと SEO の条件を流し直した。
3. 依頼主が「事業の変更を公開してよい」と決めたら、マージする。公開しても、計測・広告・課金はどれも無効のまま。
