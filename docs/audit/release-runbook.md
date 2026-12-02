# 公開・ロールバック・分離した試し公開の手順（G10）

この文書は、監査ブランチ（claude/game-kids-product-audit-hruli0）で整えた公開まわりの決まりをまとめたものです。
**ここに書いた手順は、この環境からは実行していません（本番に触れないため）。実行する前に、依頼主の確認が要ります。**

## 1. 公開の順番と、途中で止まったとき
1. main に入ると GitHub Actions（.github/workflows/deploy.yml）が動く：組み立て → テスト → **サーバー（Worker）→ サイト（Pages）** → 公開の確かめ。
2. サーバーを先にするのは、新しいサーバーが前の版のサイトとも動くため（tests/reaudit.mjs の前の版の確かめ）。逆に、新しいサイトが前のサーバーにつながると、添付・送信の番号などを黙って落とす。
3. 公開の実行は途中で打ち切らない（`cancel-in-progress: false`。tests/deploy-order.mjs）。待っているものは最新の1つだけ残る。
4. 途中でサーバーだけ新しくなって止まったとき：サイトは前の版のまま動く。同じコミットで「Run workflow」を押し直せば続きから公開できる。

## 2. ロールバック
| 対象 | やり方 | 注意 |
|---|---|---|
| サイト（Cloudflare Pages） | Cloudflare の画面で Pages → pokechan-hub → デプロイの一覧 → 前のデプロイの「ロールバック」 | 画面の再読み込み後は前の版。Service Worker は版ごとの保存を持つので、開いている端末は次の起動で入れかわる |
| サーバー（Worker） | `npx wrangler rollback`（直前の版）または Cloudflare の画面で Workers → pokechan-tap → デプロイ → 前の版に戻す | D1 の表は「CREATE IF NOT EXISTS」「ALTER ADD COLUMN」だけで足してあるので、前の版のサーバーでも動く（足した表・列は使われないだけ） |
| D1 のデータ | 戻さない。今回足したのは ext_ai_try（AI の試した回数）・admin_log・dm_req_log・ai_conv など、なくても前の版が動く表だけ | 必要なら Cloudflare の D1 の Time Travel（30日）で戻せる。実行すると、その時刻以降の投稿・メッセージも戻るので、依頼主の判断が要る |

### 前の版・新しい版の組み合わせ（互換）
- 新しい画面 × 前のサーバー：パーティの保存に付ける `base` は前のサーバーが無視する（前の決まりのまま保存）。画像の `?t=` 札は前のサーバーが無視する。
- 前の画面 × 新しいサーバー：`base` のない保存は前の決まりで受ける。画像の札がなくても、公開アカウントの画像は今までどおり見られる。非公開アカウントの画像は、札のない前の画面では見えなくなる（意図した変更）。

## 3. 止めるためのスイッチ（変数で切れるもの）
| 変数（Cloudflare の変数・Secrets） | 効果 |
|---|---|
| `AI_ENABLED` / `AI_B1_ENABLED` | Game Kid/s AI。未設定なら動かない（既定） |
| `EXT_AI_OPP_USER` `EXT_AI_OPP_TRIES` `EXT_AI_OPP_GLOBAL`（replay も同じ形） | 選出画面・振り返りの AI の1日の上限。小さくすれば止められる。**全員の合計の初期値は大きめ**なので、予算に合わせて設定する |
| `ADMIN_UIDS` / `ADMIN_REQUIRE_PERSONAL=1` | 管理者を個人のログイン＋2段階認証にし、共有の合言葉を止める（未設定の間は共有の合言葉のまま） |
| `MEDIA_SIGN_KEY` | 非公開アカウントの画像の札の鍵（未設定なら ADMIN_TOKEN で代用。どちらも無ければ非公開の画像は見えない＝安全側） |
| `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` を外す | 画像・動画の読み取りが「設定されていません」になり、AI を呼ばない |

## 4. 分離した試し公開（preview）— 状態：用意済み・実行は BLOCKED（依頼主の設定が必要）
- 2026/12/02：`.github/workflows/preview.yml` を作った。**手で「Run workflow」を押したときだけ**動く。本番と違う D1（PREVIEW_D1_DATABASE_ID）・-preview で終わる Worker と Pages の名前でないと、最初の段で止まる（この環境で3通りの悪い設定を流して、止まることを確かめた）。cron・R2・AI の切りかえは付けない。本番の合言葉・AI のキーは渡さない（tests/deploy-order.mjs）。
- 目的：本番の D1・R2・Worker・Pages に触れずに、監査ブランチの動作を確かめる。
- 必要なもの（この環境からは作れない）：①試し用の D1（別の database_id）②試し用の Worker（例 pokechan-tap-preview）③Pages のプレビュー（ブランチ別）④試し用の Firebase 承認済みドメイン ⑤試し用の `ORIGIN_OK`（ALLOWED_ORIGINS）。
- 作るまでの間：テストは Node の SQLite（tests/d1mock.mjs）と Playwright で本番に触れずに実行している。D1 の本物の同時実行・本物の通知・本物の AI は未確認。
- 注意：試し用の Worker に本番の Secrets（ADMIN_TOKEN・APP_TOKEN・AI のキー）をコピーしない。AI は止めた（`EXT_AI_*_USER=1` など）ままにする。

## 5. 依頼主の設定がそろうまで「未達」のもの
- 管理者の2段階認証（G06）：Firebase（Identity Platform）の設定と `ADMIN_UIDS`。
- 全員の1日の AI の合計上限（G05）：予算に合わせた値。
- 試し公開（G10）：上の4。
- iPhone / Android の実機確認：docs/audit/iphone-acceptance.md。

## 6. 依頼主にお願いする設定（最小限・順番どおり）
| # | どこで | 何を | 目的・確かめ方 |
|---|---|---|---|
| 1 | Firebase（コンソール → Authentication → 設定 → 多要素認証。Identity Platform へのアップグレードが要る） | SMS か認証アプリの2段階認証を有効にし、管理者のアカウントで登録 | 管理者のログインに2段階認証の印が付く |
| 2 | Cloudflare → Workers → pokechan-tap → 設定 → 変数 | `ADMIN_UIDS`＝管理者の Firebase の uid（カンマ区切り） | 管理画面にログインして入れること |
| 3 | 同じ | `MEDIA_SIGN_KEY`＝32文字以上のでたらめな文字（Secrets・管理用の合言葉と別のもの） | 非公開アカウントの画像の札の鍵を、管理用の合言葉から切りはなす |
| 4 | 同じ | 1〜3 を確かめてから `ADMIN_REQUIRE_PERSONAL=1`、そのあと共有の `ADMIN_TOKEN` を消す | 共有の合言葉では入れなくなる。**ゲート（管理者）はここまで済むまで「合格」にしない** |
| 5 | 同じ | AI を使うなら：Gemini・Anthropic の利用条件（13〜17歳の利用者がいうるサービスでの利用・データの扱い）を確かめたあとで `EXT_AI_CONTRACT_OK=1` と、使う機能の `EXT_AI_OPP` / `EXT_AI_REPLAY` / `EXT_AI_OPERATOR`、予算から決めた `EXT_AI_DAY_CALLS`・`EXT_AI_MONTH_CALLS` | 未設定のあいだは AI に送らない（手で入れる方法は使える） |
| 6 | GitHub → Settings → Variables | 試し公開をするなら `PREVIEW_D1_DATABASE_ID`（新しく作った別の D1）・`PREVIEW_WORKER_NAME`（例 pokechan-tap-preview）・`PREVIEW_PAGES_PROJECT`（例 pokechan-hub-preview） | 本番に触れずに試せる |

### 管理者のログインの取り消しと期限（G06）
- `ADMIN_UIDS` から外すと、次のアクセスからすぐ入れない（テスト済み）。
- Firebase でログインを取り消しても、すでに出たログインの印（ID トークン）は最大1時間有効のまま（Firebase の作り）。このため、**書きかえる操作（停止・非表示など）は直近5分以内にログインしたときだけ**通す。見るだけなら最大1時間。急ぐときは `ADMIN_UIDS` から外す。
- 期限切れのログインでは入れない・設定で2段階認証を外せない・個人のログイン必須で `ADMIN_UIDS` が空ならだれも入れない（閉じたまま）・12文字未満の合言葉は使えない（tests/authz.mjs）。
