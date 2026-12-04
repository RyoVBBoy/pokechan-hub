# 事業の変更を製品の公開版に合わせる準備（2026-12-04）

- このブランチ：`claude/festive-mayer-qrujrb`（PR #43、下書き・マージしない）。
- 公開版（いま公開されている main）：`bbe6f77`（PR #37 のマージ、M-D の参加できるポケモン）。このブランチは main の最新から分かれているので、**main とは衝突しません**。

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

## ほかの開いている PR との重なり（2026-12-04）

| PR | 重なるファイル | 衝突のしかた | 直し方 |
|---|---|---|---|
| #41（P04 はやてがえし） | `CLAUDE.md` | 同じ場所への追記 | 両方の行を残す |
| #40（図鑑の型・育成） | `src/js/order.json` | 87-ai.js の後ろに、どちらも1行を足す | 2行とも残す（`88-retention.js`・`90-buildguide.js`。どちらも 97 より前） |
| #38・#33・#32 | 多数 | main より古い土台なので、このブランチと関係なく main と衝突している | それぞれの PR の作業で直す |

- 前は `tests/run.mjs` も #40・#41 と衝突していました（同じ1行の一覧）。`tests/business.mjs` を `run.mjs` から外し、`deploy.yml` の別の手順にしたので、この衝突はなくなりました。

## マージの順番の提案（依頼主が決める）
1. 製品の PR（#41・#40 など）を先に、いつもどおりマージする。
2. そのあと、このブランチに main を取りこみ、上の表のとおりに衝突を直して、テストを流し直す。
3. 依頼主が「事業の変更を公開してよい」と決めたら、マージする。公開しても、計測・広告・課金はどれも無効のまま。
