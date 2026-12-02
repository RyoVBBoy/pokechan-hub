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
| `EXT_AI_CONTRACT_OK=1` と、機能ごとの `EXT_AI_OPP` / `EXT_AI_REPLAY` / `EXT_AI_OPERATOR` / `EXT_AI_LEGACY`（**すべて '1' のときだけ**その機能が AI を呼ぶ。どれか欠ければ止まる） | 外部 AI の本体のスイッチ。未設定が既定（止まっている）。上限：`EXT_AI_<種類>_MAX_CALLS`・`EXT_AI_DAY_CALLS`（初期300）・`EXT_AI_MONTH_CALLS`（初期3000）・`EXT_AI_CONCURRENCY`（初期3） |
| `EXT_AI_OPP_USER` `EXT_AI_OPP_TRIES` `EXT_AI_OPP_GLOBAL`（replay も同じ形） | 選出画面・振り返りの AI の1日の上限。小さくすれば止められる。**全員の合計の初期値は大きめ**なので、予算に合わせて設定する |
| `ADMIN_UIDS` / `ADMIN_REQUIRE_PERSONAL=1` | 管理者を個人のログイン＋2段階認証にし、共有の合言葉を止める（未設定の間は共有の合言葉のまま） |
| `MEDIA_SIGN_KEY` | 非公開アカウントの画像の札の鍵（未設定なら ADMIN_TOKEN で代用。どちらも無ければ非公開の画像は見えない＝安全側） |
| `GEMINI_API_KEY` / `ANTHROPIC_API_KEY` を外す | 画像・動画の読み取りが「設定されていません」になり、AI を呼ばない |

## 4. 分離した試し公開（preview）— 状態：組み立て・隔離の確かめは手元で実行済み／本物の公開と持ち主の設定は BLOCKED（未実施）
- 2026/12/02（最終点検で作りかえ）：試し用は**組み立ての段階で別物にする**。`BUILD_TARGET=preview`（サイト）と `WORKER_TARGET=preview`（Worker）。本番の `config/public.json` の Firebase・本番の Worker のアドレスは読まず、`PREVIEW_*` の変数がそろい本番と違う名前でなければ組み立てを止める（`tools/target.mjs`）。
  - サイト：`window.PC_CONFIG` に試し用の API・Firebase・ログインの窓口だけ（AI・Apple ログインは止める）、CSP の通信先・画像・ログインの枠も試し用。`pccomm`（手で向き先を変える方法）が残っていても本番へは向かない。組み立てたあと本番の資源の文字（Worker・Firebase の窓口/apiKey/appId/projectId・Pages の名前）が残っていれば失敗。ログインの窓口（functions）の取り次ぎ先も試し用に書きかえた一式を `out/preview-pkg` に作る。
  - Worker：試し公開と組み立てで固定（変数では切りかえられない）。呼べるサイトは `ALLOWED_ORIGINS` の試し用だけ（本番のサイト・localhost は書かれていても拒否）、Firebase の利用者は試し用のプロジェクトだけ（`FIREBASE_PROJECT_ID` の変数があっても無視）、`AI_ENABLED`・`AI_B1_ENABLED`・`EXT_AI_*` は入っていても動かない、通知は送らず、毎日の処理（cron）は何もせず、外への通信は公開の集計データとログインの公開鍵の読み取り（GET）だけ許す。
- 確かめ：`node tests/preview-isolation.mjs`（run.mjs に入れた。設定の拒否・組み立て・Worker・ブラウザで本番への通信0件を確かめる）。**ブラウザの確かめは Firebase の部品を見本に置きかえたもの**で、本物の Firebase・Cloudflare への公開は未実施。
- `.github/workflows/preview.yml`：手で「Run workflow」だけ。GitHub の Environment `preview` の Variables／Secrets だけを使い、本番の Cloudflare の鍵・合言葉・AI のキーは使わない。通常の組み立てとテスト → 試し用の組み立てと隔離の確かめ → 設定ファイル（`keep_vars = false`・cron/R2/AI なし・ALLOWED_ORIGINS と FIREBASE_PROJECT_ID は試し用）→ Worker 公開 → `out/preview-pkg` を Pages に公開 → 公開した Worker の `/api/version` が `"target":"preview"` でなければ失敗。
- **持ち主の設定（未実施。この環境からは作れない）**：①試し用の Firebase プロジェクト（名前は `-preview` で終わる。Google ログイン有効化・承認済みドメインに試し用の Pages）②試し用の D1・Worker（`-preview`）・Pages ③試し用の Cloudflare の鍵（試し用の資源だけに権限を絞る）④GitHub に Environment `preview`：Variables＝`PREVIEW_API_URL` `PREVIEW_WORKER_NAME` `PREVIEW_PAGES_PROJECT` `PREVIEW_D1_DATABASE_ID` `PREVIEW_FIREBASE_API_KEY` `PREVIEW_FIREBASE_AUTH_DOMAIN` `PREVIEW_FIREBASE_PROJECT_ID` `PREVIEW_FIREBASE_APP_ID`、Secrets＝`PREVIEW_CLOUDFLARE_API_TOKEN` `PREVIEW_CLOUDFLARE_ACCOUNT_ID` ⑤試し用の Worker に `APP_TOKEN`・`ADMIN_TOKEN` を別の値で入れる（本番の値を写さない）。
- 注意：試し用の Worker に本番の Secrets・AI のキーをコピーしない。AI は（変数を入れても）組み立てで止まる。本物の D1 の同時実行・本物の通知・本物の AI・本物の Firebase のログインは未確認。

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
| 5 | 同じ | AI を使うなら：Gemini・Anthropic の利用条件（13〜17歳の利用者がいうるサービスでの利用・データの扱い）を確かめたあとで `EXT_AI_CONTRACT_OK=1` と、使う機能の `EXT_AI_OPP` / `EXT_AI_REPLAY` / `EXT_AI_OPERATOR` / `EXT_AI_LEGACY`（使う機能すべて '1'）、予算から決めた `EXT_AI_DAY_CALLS`・`EXT_AI_MONTH_CALLS` | 未設定のあいだは AI に送らない（手で入れる方法は使える） |
| 6 | GitHub → Settings → Environments → `preview` | 試し公開をするなら 上の4の Variables（`PREVIEW_D1_DATABASE_ID` `PREVIEW_WORKER_NAME` `PREVIEW_PAGES_PROJECT` `PREVIEW_API_URL` `PREVIEW_FIREBASE_*`）と Secrets（`PREVIEW_CLOUDFLARE_*`）。別の Firebase プロジェクトも先に作る | 本番に触れずに試せる |

### 管理者のログインの取り消しと期限（G06）
- `ADMIN_UIDS` から外すと、次のアクセスからすぐ入れない（テスト済み）。
- Firebase でログインを取り消しても、すでに出たログインの印（ID トークン）は最大1時間有効のまま（Firebase の作り）。このため、**書きかえる操作（停止・非表示など）は直近5分以内にログインしたときだけ**通す。見るだけなら最大1時間。急ぐときは `ADMIN_UIDS` から外す。
- 期限切れのログインでは入れない・設定で2段階認証を外せない・個人のログイン必須で `ADMIN_UIDS` が空ならだれも入れない（閉じたまま）・12文字未満の合言葉は使えない（tests/authz.mjs）。
