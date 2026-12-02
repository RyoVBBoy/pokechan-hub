# 製品監査の記録（パーティ診断・戦術エンジン以外）

- ブランチ：`claude/game-kids-product-audit-hruli0`（main `1526b51` から。前回の監査の基点と同じ＝main はその後動いていない）
- 対象外：パーティ診断・戦術エンジン（PR #24・#26・#28・#29・#31・#32 で別に進行中。触っていない）
- この記録は作業を中断しても続きから再開できるように書く。**次にやること**は最後の節。


## 0. 指示書の節ごとの状態（2026/12/02 第4段の見直し。実際のコードとテストで確かめた。「実機」は依頼主が iPhone 等で確かめたもの＝今回の変更はまだ1つもない）

| 節 | 済（コードとテストあり） | 一部（理由） | 止まっている（だれ待ち） | わざと後に |
|---|---|---|---|---|
| 1・2 対象・進め方 | PR #24〜#32 に触れていない。共通の計算の不具合は PR #32 に提案 | — | — | — |
| 3 計算・データ | 実数値の式（4万通り以上）・赤青の印・能力ポイントの決まり（F26）、取りこみの決まり（F25）、比較のグラフ（F7）、データの総点検（F46：ポケモン・メガ・ストーン・持ち物・特性・覚える技・出典の日付・英語の名前）、匹数の自動（F40） | 赤青の印がゲームの表示と同じ意味か（実機） | きのみの当たりごと（PR #32 の担当） | — |
| 4 ツール | 集計の新しさ（F20）、OCR の通信（F23）、PiP の開閉の確かめ（F8）、計算・比較・育成の共有（F51） | — | PiP の実機（iPhone Safari・ホーム画面・iPad・Android） | — |
| 5 SNS | サーバーのミュート・ブロック（F1〜F3）、投稿の二重防止・書きかけ（F24）、投稿のゲーム（F22）、画像の説明（F29）、パーティ等の写し（F33・F51）、検索のそろえ方と前の投稿への backfill（F39・F49） | 引用リポスト（投稿の引用）は作っていない | — | — |
| 6 メッセージ | 二重防止（F5・F15）、読み飛ばし（F4）、グループのブロック（F11）、検索・書きかけ・既読・送信の状態（F12〜F14）、通知の中身（F17）、リクエスト（F38・1日20人まで F48）、引用（F39） | — | 実機での通知の届き方 | E2EE（設計の検討だけ：e2ee-design-options.md） |
| 7 セキュリティ | 呼び出しの確かめ（authz 250項目）、再点検（reaudit 44項目）、npm audit 0件、退会で uid を残さない（F44、全部の表を調べる） | — | — | — |
| 8 保存と同期 | 同時の保存（udMerge・F35）、アカウントの切りかえ（F1・F16）、保存できないときの知らせ（F45）、つながり直したら同期（F47） | — | — | — |
| 9 画面・PWA・アクセシビリティ | 320px・文字200%で10画面が崩れない（F43、合否）、オフライン（F36・F37・F47：入れかえの失敗・版のずれ・新しいタブで最初から） | 拡大はオプトイン（ZOOM_OK、はじめはオフ） | iPhone での拡大・オフライン（ホーム画面から）の確かめ | 拡大を全員に（実機のあと） |
| 10 AI | 本番で止まったまま（F27）。ai 315ケース・ai-eval 230・fair-play 28/28・b1 67・受け入れ 59/59、外への送信0件（2026/12/02 に流した） | — | — | 本番で動かす（関門のあと） |
| 11 文章・情報の並び | 新しい文はすべて当サイトの言葉、出どころの書き方（F20）、英語の名前（F46） | ガイド・Tips・お知らせの文の全体の読み直しはしていない（データとの食い違いはテストで見ている） | — | — |
| 12 ほかのサービス | competitive-evidence.md（出どころつき）、当サイトの同じ作業の数（F56） | ほかのサービスを同じ条件で測っていない（この環境から使えない） | — | — |
| 13 速さ・SEO・運用 | 測り方の訂正（F30）、ポケモンのページ・図鑑の一覧の速さ（F31）、管理画面の分け（F42）、実際の利用者の速さ（F50）、SEO のテスト（F52）、公開の順番と確かめ（F53） | ダメージ計算・パーティのタブの切りかえ（4倍遅いCPUで約400・240ms。配置の計算が中心、:has が24個・CSS 360KB） | — | AI・英語の辞書の分け（呼ぶ所の見直しが先） |
| 14 テストの関門 | 新しいテスト（下の一覧）。CI は最後の SHA で確かめる（PR の説明） | — | 実機の受け入れ（iphone-acceptance.md） | — |
| 15 記録と PR | この文書・PR #33（下書きのまま） | — | — | — |
| 16 多ゲーム | 段取り1〜5（multi-game-architecture.md、テスト用の2つ目のゲームで確かめる） | 静的ページ・ランキングbot はポケモン専用 | — | — |
| 17 続けて進める | この文書 | — | — | — |

注：メッセージのエンドツーエンド暗号化（E2EE）は作らない。運営者が通報されたメッセージの本文を確かめる仕組み（F11）・外部への誘導の確かめ（dmOutside）と両立せず、
自前の暗号は作らない決まりのため。作るなら確立した方式（例：MLS）を使い、通報のときは本人が本文を渡す形にする設計が要る（依頼主の判断）。

## 状態の言葉

| 言葉 | 意味 |
|---|---|
| 確認済みの不具合 | 再現した、またはテストが前の作りで落ちることを確かめた |
| 構造の危険 | いま壊れていないが、条件しだいで壊れる作り |
| 改善 | 根拠のある使いやすさ・信頼性の改善 |
| 仮説 | 確かめていない |
| 実装・テスト済み | コードとテストあり、このブランチで合格 |
| 公開済み | main に入り本番で動いている（**このブランチの変更はまだ公開していない**） |
| 実機で確認 | iPhone 等で依頼主が確かめた（**今回の変更はどれもまだ**） |

## 1. 直したもの（このブランチ）

| # | 区分 | 重さ | 場所 | 中身 | 再現・根拠 | 直し方 | テスト |
|---|---|---|---|---|---|---|---|
| F1 | 確認済みの不具合 | P0 プライバシー | `src/js/32-timeline.js` `muted()`・`src/js/33-sync.js` `userLocalReset` | ミュート（pcmute）が端末だけで、別の人がログインしても前の人のミュートが残った（アカウントの分離が崩れる） | userLocalReset が pcmute を消していなかった | サーバーの user_rel に移し、アカウントが変わると端末の pcmute も消す。ログイン前の分は初めてのログインでその人に移す（`relMigrate`） | tests/relations.mjs ⑥ |
| F2 | 確認済みの不具合 | P1 | `twFeed` | 1ページ20件がすべてミュートの人だと「まだ投稿がありません」と出た（続きはある） | 端末で抜いたあと、空なら空の文 | サーバーで抜く（ページは必ず中身で埋まる）。端末だけのミュートでも、空のときは続きを5ページまで読む | relations ①⑥ |
| F3 | 確認済みの不足 | P0 安全 | `worker/src/social.js` | ブロックが無かった（ミュートも画面で隠すだけ。ほかの端末・検索・返信・お知らせに効かない） | — | `user_rel`（mute／block）。ブロック＝お互いに投稿・プロフィールを返さない、フォロー・返信・いいね・リポスト・メッセージをサーバーで403、お互いのフォローとお知らせを消す、人の検索・フォロー一覧から外す。ミュート＝その人の投稿・お知らせ・スマホの通知を出さない | relations ①②⑤（サーバー40項目以上） |
| F4 | 確認済みの不具合 | P0 メッセージ | `src/js/66-messages.js` の `add` | 送信の直前に相手のメッセージが届いていると、その1件が画面に出なかった（読み取りの位置 lastId を送った番号まで進めていた） | テストで再現（前の作りで「送信の直前に届いたメッセージも出る」が落ちる） | 送信の結果では lastId を進めない（重なりは data-id で消す） | relations ⑦ |
| F5 | 確認済みの不具合 | P0 メッセージ | `worker/src/dm.js` `/api/dm/send` | 返事が届かずに送り直すと二重に届く。2秒以内の送り直しは「少し時間をあけて」と断られ、届いたのか分からない | 冪等の仕組みがなかった | 1回の送信ごとの番号 `cid`（UNIQUE(uid,cid)）。同じ番号なら前の1件を返す（間隔の決まりより先に見る）。同時に2回届いても1件。画面は送れなかった文を残し、送り直しは同じ番号 | relations ④⑦（前の作りで「送り直しは同じ番号」が落ちる） |
| F6 | 確認済みの不具合 | P2 データ | `socialDeleteUser` | アカウントを消しても、ほかの人がその人の投稿に付けたブックマークが残った（投稿を消したあとに探していた） | 順番の誤り | 投稿を消す前に消す | 既存の social.mjs・relations ③ |
| F7 | 確認済みの不具合 | P0 正確さ（表示） | `src/js/12-compare.js` `radar2` | 比較のレーダーが150で切れ（HPの高いポケモンが150と同じ形）、小さい値を7%まで持ち上げていた。棒も200・700で切れた。明るい表示で白い線が見えない、凡例の色がグラフと違う（--gold と #e8b33f） | コードの読み取り＋テスト | 2匹で同じ目盛り（150か最大値を50ごとに切り上げ、右上に「目盛り 0〜N」）、値どおりの長さ、棒は255・720か最大値。色は明るさの変数、Bは破線（色だけで見分けない） | tests/compare.mjs |
| F8 | 確認済みの不具合 | P1 | `src/js/19-pip.js` `pipStart` | iPhone の方法（webkitSetPresentationMode）は失敗しても何も言わないのに、頼んだだけで「PiPで表示中です」と出た。閉じても「表示中」のまま | コードの読み取り＋テスト | enterpictureinpicture・leavepictureinpicture・webkitpresentationmodechanged で確かめてから書く。1.5秒で合図が来なければ「確かめられませんでした」 | tests/pipstate.mjs（実機は未確認） |
| F9 | 構造の危険 | P1 CI | `tests/favs.mjs` ⑤ | 決まった秒数の待ち（1.2〜1.8秒）で同期を待っていた | 過去に CI の遅い機械で落ちた（d991b62） | サーバー・画面がその状態になるまで待つ（最大15秒） | favs.mjs 79項目 |
| F10 | 構造の危険 | P2 データの出どころ | `src/index.html` の説明・`17-sources.js` | 「収録ポケモン264匹」を手で書いている（いまは正しい） | — | 図鑑のデータの匹数とずれたら落ちるテスト | compare.mjs |

## 1b. 第2段（2026/12/01 依頼主の決定のあと）

| # | 区分 | 重さ | 中身 | テスト |
|---|---|---|---|---|
| F11 | 依頼主の決定 | P0 安全 | グループの中のブロック：メンバーは残す。ブロックの関係にある人のメッセージは本文をサーバーが送らない（hid='mine'／'theirs'）。自分がブロックした人のものだけ「表示する」（GET /api/dm/:conv/msg/:id）と通報（…/report、管理画面の通報に本文）。自分をブロックした人のものは403。読んでいない数・一覧の最後・通知から外す。1対1・新しいグループへの誘いは断る | relations ⑧⑫（会話の番号のすりかえ・メンバーでない人・自分のメッセージの通報） |
| F12 | 改善 | P1 | メッセージの検索（言葉・送った人・日付、自分の会話だけ、ブロックの本文は出さない）→押すとそのメッセージに印をつけて開く | relations ⑨⑫ |
| F13 | 改善 | P1 | 書きかけの保存（会話ごと・人ごと・30日、アカウントを変えると消す） | relations ⑫ |
| F14 | 改善 | P1 | 既読（はじめはオフ、1対1で2人ともオンのときだけ、ブロック中は返さない）と送信の状態（送信済み／既読。分からないことは書かない） | relations ⑩⑫ |
| F15 | 確認済みの不具合 | P0 メッセージ | 返事が届かないまま読み直して送り直すと、番号が新しくなり二重に届いた → 書きかけに番号を残す | relations ⑬（前の作りで落ちる） |
| F16 | 構造の危険 | P1 | ミュートを移している途中で人が切りかわると、残りを新しい人に送るおそれ → 途中で止める | コードの確かめ |
| F17 | 改善 | P0 プライバシー | スマホの通知にメッセージの中身を出さない設定（はじめは出す）。ミュートした人からのグループへの追加も通知しない | push.mjs（復号して確かめる） |
| F18 | 依頼主の決定 | P1 アクセシビリティ | ページの拡大を元に戻せる形で（ZOOM_OK、はじめはオフ、?zoom=1／設定の文字サイズ）。**iPhone で確かめてから全員に** | zoom.mjs |
| F19 | 確認済みの不具合 | P1 | 図鑑の一覧の出典の札が幅320pxで12px はみ出していた | zoom.mjs |
| F20 | 確認済みの不具合 | P1 データの新しさ | 流行の集計：端末に覚えた一覧（24時間まで）でも取得日を「いま」と出していた／一度失敗すると読み直せなかった／前の集計に年・古さがなかった／読めたときに出どころと時刻がなかった | freshness.mjs |
| F21 | 確かめ | P0 セキュリティ | 管理用27・ログインが要る41の呼び出しを、合言葉なし・違う合言葉・ふつうのログイン・ログインなし・停止中・ほかの人のもので確かめた（不具合は見つからず） | authz.mjs 232項目 |
| F23 | 確かめ | P0 プライバシー | 画像から取り込む（OCR）：本物の Tesseract で読み取らせ、通信をすべて見た。jsdelivr の部品の GET 8件（と画面の文字の形）だけで、送る通信・画像の中身はなし | tests/ocr-network.mjs（OCR_DIR があるとき。CI では部品を落とせないので手で流す） |
| F24 | 確認済みの不具合 | P0 投稿 | 投稿も返事が届かずに送り直すと二重になった → 投稿ごとの番号 cid（読み直しのあとも同じ）。投稿欄の書きかけを端末に残す（人ごと・7日、画像は残せない）。返信も番号つき | relations ⑭⑮ |
| F25 | 確認済みの危険 | P1 データ | ほかの人の育成（上位パーティ）を写すとき、覚えない技・持てない特性が入りえた／能力ポイントが整数でなくてもよかった → cleanSet(s,no) で外す | stats.mjs |
| F26 | 確かめ | P0 正確さ | 実数値の式（全ポケモン・メガ・性格・能力ポイント0/32、4万通り以上）は整数の計算と同じ（小数の誤差なし）。赤青の印は「いまの1ポイントで2上がった／上がらなかった」と合う（**ゲームの表示と同じ意味かは実機で未確認**） | stats.mjs |
| F27 | 確かめ | P0 AI | 公開の設定（config/public.json の ai.enabled=false・auditHold=true）と Worker の AI_ENABLED・__AI_AUDIT_HOLD__ で、AI は本番で止まったまま。変えていない | 既存の tests/ai*.mjs |
| F28 | 確認済みの不具合 | P0 データ | お気に入り・戦術メモの保存（POST /api/me/favs・memo）は丸ごと置きかえで、2つの端末がほぼ同時に送ると先の変更が消えた → サーバーで1つずつ新しいほうを残す（パーティは前から409で確かめている） | authz.mjs ⑥・favs.mjs・sync.mjs |
| F29 | 改善 | P1 アクセシビリティ | 投稿の画像の説明（alt）：投稿欄のサムネイルの「説明」で書く（200字・NGワードの確かめ）、一覧・大きく見る画面の alt と読み上げの名前に。前の投稿は今までどおり。送り直しのとき画像を2回送らない（鍵を覚える） | relations ⑯⑰ |
| F22 | 多ゲームの準備 | P1 | 投稿にゲーム（notes.game、指定なし＝pokechamp、一覧にないゲームは400、?game=）。地図と段取りは `docs/audit/multi-game-architecture.md` | authz.mjs ⑤ |

### 測ったこと（記録・合否には使わない）
- 依存：`npm audit` 0件（本番の依存も 0件）
- 速さ（tests/perf-lab.mjs、スマホ幅・CPU 4倍遅く・file://）：LCP 172〜264ms（通信なしのため実際より小さい）、CLS 0、長いタスク 122〜441ms、画面の切りかえ 271〜372ms（**INP の目安200msを超える**）。JS 2583KB（gzip 865KB・brotli 620KB）。**最初の読み込みの重さが課題**（データの分割・遅れて読む）。画面の切りかえの時間の大半は、描いた画面の配置の計算（route の最後の scrY() で先に計算させている）で、図鑑の行はもう content-visibility:auto。これ以上は画面ごとの描き方の見直しが要る。実際の利用者の値（75パーセンタイル）はまだ集めていない
- 文字200%・幅320px（zoom.mjs の記録）：ツール一覧が横にはみ出す、ダメージ計算・パーティで切れる文字が数か所

## 1c. 第3段（2026/12/02 依頼主の決定：速さ・多ゲーム・オフライン・E2EE の検討・メッセージ）

| # | 区分 | 重さ | 中身 | テスト |
|---|---|---|---|---|
| F30 | 確認済みの不具合（測り方） | P1 | 前の記録の「画面の切りかえ 271〜372ms（INP の目安超え）」は、ハッシュを変えて2フレーム待つ測り方で、INP ではなかった。Event Timing（INP と同じ測り方）では 48〜112ms（CPU 4倍遅く）で目安200ms以内。押してから描き終わったあとの最初のフレーム（画面の切りかえの時間）は別に測る | tests/perf-bench.mjs |
| F31 | 改善 | P1 速さ | 図鑑のページ：parts（図鑑の6つのタブ）で使わない解説の全文（型の例ごとの hardOf）を毎回作っていた → 使うときだけ。346匹すべてで出力が同じことを確かめた。図鑑の一覧：はじめの40匹を先に描き、残りは次の処理で（前の位置に戻るときは全部）。画面の切りかえ（中央値・9回・CPU 4倍遅く、前後とも同じ条件）：ポケモンのページ 557→352ms、図鑑の一覧 397→321ms、ほかは誤差の範囲 | perf-bench（A/D）・dex.mjs |
| F32 | 試して戻した | — | route の最後の見出しの影（scrY）を次のフレームへ遅らせる案：同じ条件で速くならなかった（C）ので戻した | perf-bench（C） |
| F33 | 多ゲームの段取り3 | P1 | ゲームのデータの添付：{game,kind,v,data} をサーバーの ATT_KINDS で確かめ、変えられない写しとして投稿・メッセージに。ポケモンは team v1。パーティの画面の「Game Kid/s で共有」→ 投稿／メッセージ。受け取った人は「パーティを見る」「自分のパーティに入れる」 | attach.mjs・relations ⑱ |
| F34 | 多ゲームの段取り2・4・5 | P1 | ゲームごとの保存（gk.<ゲーム>.<種類>・/api/me/gdata）、ゲームごとのタイムライン（ゲームが2つ以上のときだけ）、ゲームごとの表示の合計（g:ゲーム）。ポケモンは前からの保存・数え方のまま | multigame.mjs（テスト用の2つ目のゲーム） |
| F35 | 確認済みの危険 | P0 データ | お気に入り・戦術メモ・ゲームごとの保存の「読んで合わせて書く」が別々の命令で、同時の保存で片方が消えうる → 前の中身と変わっていないときだけ書く（udMerge、5回まで読み直し） | multigame.mjs（同時に6つ・2つ） |
| F36 | 改善 | P1 | オフライン：Service Worker が画面の部品だけを版ごとに保存（gk-shell-<版>）。ページは通信を先に、印つきの部品は保存を先に。API・画像・ログイン・ほかのサイトは保存しない。新しい版で古い保存を消す。オフラインの知らせ（使える道具・使えないもの）。送れなかった投稿・メッセージは「送れた」と出さない | offline.mjs（localhost） |
| F37 | 確認済みの不具合 | P1 | 作っている途中で見つけた：build が sw.js の印を最初の1つ（説明の文の中）しか入れかえず、Service Worker が動かなかった → すべて入れかえ、説明に印を書かない | offline.mjs |
| F38 | 改善 | P0 安全 | メッセージのリクエスト：1対1で、受け取る人が送る人をフォローしていない最初のメッセージはリクエストへ（非公開アカウントの許可したフォロワーは除く）。許可・削除（また届いたら戻る）・ブロック。通知に名前も中身も出さない。読んでいない数に入れない | relations ⑲・dm.mjs |
| F39 | 改善 | P1 | 返信の引用（同じ会話だけ、引用先がブロックの関係なら中身を出さない）。検索のそろえ方（全角半角・カタカナひらがな・小文字。新しいメッセージ・投稿から。前の投稿は本文の小文字で） | relations ⑲ |
| F40 | 改善 | P2 データの出どころ | 「収録ポケモン N匹」を build が RAWDATA の行の数から入れる（ページの説明）・出典の文は P.length。sitemap の lastmod をデータの日付に（トップ＝今日、ランキング＝集計を読めた日、ほか＝出典の確かめた日） | compare.mjs |
| F41 | 文書 | — | E2EE は作らない・検討：`docs/audit/e2ee-design-options.md` | — |

| F42 | 改善 | P1 速さ | 使う画面でだけ読む部品（src/js/lazy.json・06-router.js の lazyLoad）：管理画面を chunk に。最初に読む JS（brotli）635.8KB → 632.5KB（機能を足したうえで）。読めなければ「もう一度」。AI の部品はほかの画面から9か所呼ばれているので分けていない（呼ぶ所の見直しが先） | lazy.mjs |
| F43 | 確認済みの不具合 | P1 アクセシビリティ | 文字200%・幅320pxで「…」で切れていた所（計算の選ぶ欄・積み技のまとめ・パーティの枠の名前）を、文字「とても大きい」か幅360px未満のときだけ折り返す。10画面で崩れないことを合否に | zoom.mjs |
| F44 | 確認済みの不具合 | P0 プライバシー | アカウントを消しても、読み取りの回数・集計のもと・通知の記録に uid が残っていた → 消す。お問い合わせ・グループはつながりだけ外す。すべての表・列を調べて uid が残らないことをテスト | authz.mjs ⑦ |
| F45 | 確認済みの不具合 | P1 | 端末に保存できないとき黙って失敗し、お気に入りは「登録しました」と出していた → storeWarn で知らせる | storefail.mjs |

グループの既読：グループでは既読を出さない（だれが読んだかを人に見せない）。1対1だけ、2人ともオンのとき。

## 1d. 第4段（2026/12/02 依頼主の決定：リクエストを認める・グループの既読は出さない・E2EE は後・拡大はオプトイン）

| # | 区分 | 重さ | 中身 | テスト |
|---|---|---|---|---|
| F46 | 確認済みの不具合 | P2 | データの総点検：食い違いなし。英語の名前で roseliberry（ロゼルのみ）だけ無かった → 98-i18n.js で足す（02-names.js は自動で作る表なので手で直さない） | data-audit.mjs |
| F47 | 確認済みの不具合 | P0 オフライン | 再点検で見つけた：新しい版の入れかえが途中で失敗すると古い保存を消していた／新しい版のページを古い版の保存に入れていた（オフラインで開けなくなる）。つながり直したらすぐ同期 | offline.mjs（前の sw.js で3つ落ちる） |
| F48 | 確認済みの危険 | P0 安全 | 知らない人への最初のメッセージに上限がなかった → 1日20人。断ったときに空の会話を残す順だった → 直した | reaudit.mjs |
| F49 | 改善 | P1 | 前からの投稿・メッセージにも、検索用にそろえた本文を1時間に500件ずつ（cron の :47、bnorm IS NULL の行だけ） | reaudit.mjs ⑤（1050件・続き・権限・速さ） |
| F50 | 改善 | P1 | 実際の利用者の Core Web Vitals：訪問ごとの3つの段階の回数だけ（画面・人・言葉は送らない）。管理画面に75パーセンタイルの段階。プライバシーポリシーに追記 | cwv.mjs |
| F51 | 改善 | P1 | 共有の広げ：1匹の育成・計算の結果（送った時点の数と、開くといまの計算で計算し直すこと）・比較。共有の画面がプロフィールを読み終える前にログインを確かめていた不具合も直した | attach.mjs・relations ⑳ |
| F52 | 改善 | P1 SEO | gen-pages を写しに作って、題名・説明・canonical・sitemap・匹数・リンクを確かめる（GEN_ROOT・GEN_OFFLINE、本番では使わない） | seo.mjs（560ページ） |
| F53 | 確認済みの危険 | P0 運用 | 公開の順番がサイト→サーバーで、新しいサイトが前の版のサーバーにつながる間、添付・送信の番号・速さの記録を黙って落としうた → サーバー→サイト、公開のあとにサイトの版とサーバーの返事を確かめる | deploy-order.mjs |
| F54 | 測った | — | ダメージ計算の画面：はじめの配置の計算が約38ms（CPU 1倍）、1往復で style の計算が約65回（大半はタブの動きのフレーム）。:has が24個・CSS 360KB。安全に減らすには CSS の見直しが要るので今回はしない | 記録 |
| F55 | 確かめ | — | AI のテストを流した（上の表の 10） | ai*.mjs |
| F56 | 測った | — | 当サイトの同じ作業の手数（competitive-evidence.md） | 記録 |
| F57 | 文書 | — | iPhone の受け入れの手順と、本番のデータを使わない確かめの場所の作り方：iphone-acceptance.md | — |

**わかっている、前の版の画面との違い**：メッセージのリクエストの一覧（?kind=req）は新しい画面だけが出す。公開のあと前の版の画面を開いたままの人は、知らない人からの最初のメッセージが一覧に出ない（読み直すと新しい画面になる）。

## 2. 見たが直していないもの（理由つき）

| # | 区分 | 場所 | 内容 | 理由・次の一歩 |
|---|---|---|---|---|
| D1 | **一部済（F18）** | `src/index.html` の viewport（maximum-scale=1・user-scalable=no）、`00-start.js` の gesturestart | ズームを止めている。WCAG 2.2 の 1.4.4（文字の200%）に届かない。サイトの文字サイズは4段階（最大1.124倍） | 依頼主が2026/11/03に「ズーム禁止」と決めた。戻すと iPhone の下のメニュー・画像の拡大（twViewer）・入力欄の動きに影響し、**実機での確認が要る**。依頼主の判断待ち。案：viewport の制限を外し、文字サイズに「さらに大きく（1.5・2倍）」を足す |
| D2 | **依存（PR #32）** | `21-calc.js` のきのみの回復 | 回復を技のあとでまとめて見ている（1発ずつではない） | Showdown（sim/battle-actions.ts の当たりごとの eachEvent('Update')、2026/12/01 確認）では当たりの途中で食べる。チャンピオンズの実機は未確認。PR #32 は multihit-sitrus を断っている。共通の修正を 15-battle.js の bhits 1か所で、と PR #32 に提案（https://github.com/RyoVBBoy/pokechan-hub/pull/32#issuecomment-7321808069）。このブランチでは触らない |
| D3 | **済（F11）** | グループのメッセージ | — | — |
| D4 | 構造の危険 | メッセージの即時性 | 会話は2秒・一覧は5秒ごとの読み取り | 利用者数・費用を測ってから。いまの規模では Durable Objects に替える根拠がない（管理画面の「使用量」で見る） |
| D5 | **済（F14）** | メッセージの状態 | — | — |
| D6 | **一部済（F12・F13）** | メッセージの返信の引用・グループの既読 | 未実装 | 次の段階 |
| D7 | **済（F23）** | 画像の取り込み（OCR）の通信 | — | — |
| D9 | 確かめ（変えない） | src/static/sw.js | 通知だけを受け取り、画面のファイルをキャッシュしない（古い画面が残る危険はないが、通信がないと開けない＝オフラインの使用はできない） | オフラインに対応するかは依頼主の判断 |
| D8 | **一部済（F22）** | ゲームごとの分離 | お気に入り・履歴・パーティ・共有の鍵にゲームがない | `docs/audit/multi-game-architecture.md` の段取り2〜5 |

## 2b. ほかのサービスの声

`docs/audit/competitive-evidence.md`（出どころ・日付・限界つき。このサイトの利用者の声とは分けている）

## 3. ほかの PR との重なり

- `src/js/order.json`：#31・#32 も行を足す（88-relations.js の1行。併合はかんたん）
- `worker/src/social.js`・`src/js/32-timeline.js`・`tests/favs.mjs`：#5（安全なリンクの投稿、下書き・フラグ off）と同じファイル。中身は別の場所
- `src/js/19-pip.js`：#1・#2・#11（下書き）
- パーティ診断・戦術エンジン・ダメージ計算の共通部分（15-battle.js・21-calc.js・56-duel.js・60〜63）は触っていない

## 4. テストの結果（このブランチ）

- 新しいテスト：relations.mjs 57項目・compare.mjs 18項目・pipstate.mjs 4項目（どれも tests/run.mjs に追加）
- 前の作りで落ちることを確かめた：relations ⑦（読み飛ばし・同じ番号）
- 全体の結果は PR の説明に書く（`node tests/run.mjs --keep-going`）

## 5. 次にやること（優先順）

**実機・ほかの担当が要るもの（止めずに記録）**
- iPhone：?zoom=1 の拡大・オフライン（ホーム画面から開いて機内モード）・メッセージの検索・書きかけ・既読・リクエスト・引用・PiP の「表示中／閉じました」
- D2：PR #32 の担当の返事（共通の修正は 15-battle.js の bhits）

**このブランチで続けること**
1. 画面の切りかえがまだ200msを超える所（ダメージ計算 約400ms・パーティのタブ 約240ms・図鑑の一覧 約320ms・ポケモンのページ 約350ms、CPU 4倍遅く。INP と同じ測り方の押した時間は 48〜112ms）：計算の画面の描き方の見直し
2. 最初の読み込み（JS 632KB brotli）：AI（呼ぶ所に typeof の確かめを足してから）・英語の辞書（英語のときだけ読む形）・入れかえ案のデータ（75-mvp-data、パーティ診断と共用なので調整が要る）
3. 実際の利用者の Core Web Vitals（75パーセンタイル）：集める仕組みはまだない（アクセス解析に足すかは依頼主の判断）

## 6. 最終の統合作業（2026/12/02 開始。指示書 G01〜G10）

基点 `6f1af38`（CI 3本とも合格、PR #33 は下書き）。実際のコードで再現してから直す。**状態**：pending／implemented／tested／blocked／completed

| グループ | 状態 | 中身 | 場所 | テスト |
|---|---|---|---|---|
| G01 画像・ブックマーク・通報の認可 | implemented・tested（サーバーのテスト。実機・CDN は未確認） | 非公開アカウントの投稿の画像は、本人と許可されたフォロワー（ブロックの関係なし）だけ。見る人は署名つきの札（`?t=`、30分、その人の uid に結び、HMAC。`MEDIA_SIGN_KEY` か ADMIN_TOKEN から作る）か Authorization で確かめる。札は読み出しの時点で見られる人にだけ付く。非公開の画像は `no-store`、公開の画像の共有保存は 3600→60秒。見られない投稿のブックマーク・新しい通報は 404（外す・前の通報の見直しはそのまま）。管理者の確認は別の道のまま | `worker/src/media.js`（mediaToken・mediaTokenUid・mediaGet）、`worker/src/social.js`（NOTE_COLS の pr・signed・bookmark・report）、`src/js/32-timeline.js`（MEDIA_T・mediaUrl） | authz.mjs ⑧（T01〜T06、前の作りでは落ちることを確認）、social.mjs・worker.mjs 合格 |
| G03 DM：認可・上限・送信の保存・送り直し | implemented・tested（サーバー。実機は未確認。モデレーション D は G06 と合わせて次） | ①番号で送る既存の会話の経路が `dm_from` を読んでおらず（SELECT に列がなかった）、「フォローしている人だけ」の設定が効かなかった（ソースで確認・前の作りでテストが落ちる）→ 全送信経路で同じ `dmBlock`。設定を変えたら既存の会話にも**いまの設定が効く**（許可したリクエストでも上書きしない。相手がフォローすればまた送れる）。グループはメンバーであることで決まる（前のまま）②1日20人の上限を、会話の状態（許可・断り）で数えるのをやめ、送った試みの記録 `dm_req_log`（送った人の uid＋相手と混ぜた短い印 rk。相手の uid は持たない・48時間で掃除・退会で消す）で数える。確かめと記録は1つの SQL なので同時でも20人を超えない。同じ相手への送り直しは数えなおさない。許可・断りで戻らない③保存は1つの取引（新しい会話・メンバー・メッセージ・最後のメッセージ・未読・リクエスト）。失敗したらメッセージも空の会話も残らない。④番号 cid は、認可を通したあとで、同じ会話・同じ中身のときだけ前の1件を返す。違えば 409。送り直しは会話の最後・未読・リクエストの状態を整え直す（途中で止まった古い行の回復）。cid のない古い版の画面はそのまま動く | `worker/src/dm.js`（dmInit の dm_req_log・dmFinalize・/api/dm/send）、`worker/src/social.js`（退会・掃除） | tests/dmint.mjs 71項目（T07・T11・T12・T13、前の作りでは T07・T11 が落ちる）、reaudit 44・dm 75・relations 162・push 20・authz 280 合格 |
| G06 管理者の認可・通報の証拠 | implemented・tested（サーバーのテスト＋管理画面の送り先。実機・本物の2段階認証は未確認） | 管理者の確認を1つの `adminAuth` に（community.js、画像 /m/ も同じ）。個人のログイン＝Firebase ID トークン＋`ADMIN_UIDS`＋2段階認証の印（sign_in_second_factor）＋書きこみは直近5分以内の本人確認。`ADMIN_REQUIRE_PERSONAL=1` で共有の合言葉を止める。総当たりの締め出しは合言葉だけに効く（個人の管理者は締め出されない）。操作は `admin_log`（だれが・いつ・何を、本文は残さない）。通報一覧の DM は本文を伏せ、`/api/admin/reports/evidence` で開くと記録が残る。管理画面は ID トークンも送り、「本文を開く」ボタン | worker/src/community.js・media.js・auth.js、src/js/25-admin.js | tests/authz.mjs §9（T24〜T28） |
| G02 アカウントの切りかえ・パーティの同時保存 | implemented・tested（画面のテストはにせのサーバー、サーバーは Node の SQLite。実機・D1 の同時実行は未確認） | ①ログインしている人が変わるたびに増える番号 `AUTH.gen`（`acAuthChanged` に切り出し）。`authFetch` は呼んだ時点の人で最後まで通し、途中で変わったら答えを捨てる（stale）。`teamSync` も同じで、前の人のパーティを今の人の端末・サーバーに入れず、今の人の分を読み直す。stale を「保存できませんでした」にしない ②`/api/me/teams` の保存を1つの文の比べ書き（読んだ版 `base` のときだけ入る、違えば409）に。前は読む→書くの2段で、同時に来た2つのあとの方がもう一方を消し、時刻だけ新しい古い版も通っていた。base のない前の版の端末は前の決まり | src/js/29-account.js・33-sync.js、worker/src/auth.js | tests/acctswitch.mjs（12項目、前の作りでは5件落ちる）・tests/teamsave.mjs（14項目、前の作りでは4件落ちる） |
| G09（安全面）検索欄・取り込み欄の文字 | implemented・tested（画面のテスト） | 比較・相手の検索・図鑑の検索欄と図鑑の条件の文、取り込みの確認欄（名前・特性・持ち物・技）に入れた／読み取った文字を `esc` してから HTML に入れる。前は `"><img …>` を入れると部品として読まれた（CSP でスクリプトは止まるが、見た目の改ざん・フォームの差しこみは可能だった） | src/js/12-compare.js・11-matchup.js・08-dex.js・18-import.js | tests/xssinput.mjs（8項目、前の作りでは5件落ちる） |
| G04 通知の確実さ・プライバシー | implemented・tested（サーバー。実機の通知は未確認） | ①「同じ通知は24時間に1回」の札を1つの文で取る（同時の2つがどちらも送れた）。どの端末にも届かなかった（503・通信失敗・宛先なし）ときは札を戻す（前は失敗でも24時間届かなかった）②ログアウトの前に、この端末の宛先をいまの人から外す `pushDetach`（前はログアウトしたあともその人宛ての通知＝メッセージの冒頭が端末に届き、次に使う人に見えた。4秒までしか待たず、外せなくてもログアウトは進む） | worker/src/push.js、src/js/35-push.js・29-account.js | tests/push.mjs（24項目、前の作りでは2件落ちる）・tests/acctswitch.mjs ⑤ |
| G05 外部 AI の利用上限・費用 | implemented・tested（にせの AI の返事で数えた。本物の AI・課金は呼んでいない） | 選出画面の読み取り（/api/opp-read）と対戦の振り返り（/api/replay-read）は、前は「数える→AI を呼ぶ→成功したら足す」で、同時に送ると全部が数える段を通り、1日の上限を超えて AI を呼べた（20件同時で20回呼ばれた）。いまは AI を呼ぶ前に1つの文で枠を取る `extAiReserve`：①試した回数 `ext_ai_try`（1人の1日 tries・全員の1日 global。失敗しても戻さない）②成功の枠（opp_reads / replay_reads、1人の1日 user）。AI がまったく読めなかったとき（回数に数えない決まり）は成功の枠だけ戻す。上限は env（`EXT_AI_OPP_USER|TRIES|GLOBAL`・`EXT_AI_REPLAY_…`）で変えられる。初期値：opp 100/300/20000、replay 20/60/2000（全体の初期値は大きめ。実際の予算に合わせて運営者が設定） | worker/src/replay.js（extAiReserve）・worker_src.js | tests/aiquota.mjs（11項目、前の作りでは4件落ちる）・replay・social・authz は変更なしで合格 |
| G07〜G10（G09 の PiP・比較検索の残りを含む） | pending | — | — | — |

**G01 の限界（正直に）**：すでに公開のあいだに取得・共有された画像・CDN／ブラウザの保存（最大60秒）は取り消せない。DM の画像は G03 の担当。札は30分は有効（その間にフォロワーでなくなっても使える窓）。アバターは今までどおり停止中でなければだれでも見られる（プロフィールの写真は非公開アカウントでも見える仕様。変えるかは依頼主の判断）。

**次にやること**：G06（管理者の認可・通報された DM の証拠の閲覧記録＝G03 の D 節）→ G02（アカウント切りかえの世代・パーティの同時保存・保存の成功表示）→ G06（管理者の認可）。

**G03 の限界**：Cloudflare D1 の実機での同時実行は確かめていない（テストは Node の SQLite と D1 互換の取引のまね）。20人の記録は uid ごとなので、別のアカウントを何個も作る乱用は別の対策（アカウント作成の制限）の担当。通知（push）は保存のあと別に送る（失敗してもメッセージは残る・重複しない）という前の作りのまま。

**G06 の限界・ご自身での設定（未設定の間は共有の合言葉のまま動く）**：①Firebase（Identity Platform）で2段階認証を有効にし、管理者のアカウントで登録 ②Cloudflare の変数 `ADMIN_UIDS`（管理者の uid をカンマ区切り）③動作を確かめたら `ADMIN_REQUIRE_PERSONAL=1` にして共有の `ADMIN_TOKEN` をやめる ④非公開画像の札用に `MEDIA_SIGN_KEY`（未設定なら ADMIN_TOKEN で代用、どちらも無ければ非公開画像は見えない＝安全側）。ゲート7は設定がそろうまで「一部」。

**G02 の限界**：お気に入り・戦術メモのサーバー保存は前から1つずつ `at` の新しい方を残す合わせ方（udMerge）で、今回は変えていない。アカウント削除の途中失敗（サーバーは消えたが Firebase が残る等）と画像の整合は、今回は手を入れていない（G02 の残り）。保存状態の表示は、同期の合図（pcsync）が ok のときだけ「保存済み」（前から）。

**G04 の限界**：別のタブ・トークン切れ・端末の故障でログアウトした場合は宛先を外せない（宛先は次にその端末で別の人が通知をオンにしたときに付けかわる）。通知の端末への実際の届き方（iOS・Android）は実機で未確認。

**G05 の限界**：Game Kid/s AI（/api/ai/…、B1 の OpenAI 連携）は `AI_ENABLED`・`AI_B1_ENABLED` が未設定なら動かない（既定で無効）ので今回は変えていない。管理者・cron（記事の集め直し・お知らせ）の Gemini 呼び出しは管理者の操作に限られ、枠の対象外。全員の1日の合計の初期値は予算を知らないので大きめ＝運営者が `EXT_AI_*_GLOBAL` で設定するまで、費用の上限としては緩い。Cloudflare 側の本物の D1 での同時実行は未確認（テストは Node の SQLite）。

## 7. 最終の突き合わせ（2026/12/02。実際に実行したことだけを書く）

### 7.1 このセッションでコミットした範囲（監査ブランチ）
| コミット | グループ | 中身 |
|---|---|---|
| a9228eb | G01 | 非公開アカウントの画像・ブックマーク・通報の認可 |
| 09a9146 | G03 | メッセージの認可・20人の上限・送信の1回の保存・送り直し |
| 9abd023 | G06 | 管理者の確認を1つに・通報された DM の本文の閲覧記録 |
| 3729196 | G02 | アカウント切りかえで前の人の通信結果を捨てる・パーティの保存を版つきに |
| d3b40c7 | G09（安全面） | 検索欄・取り込み欄の文字のエスケープ |
| fa866b6 | G04 | 通知の札の取りかた・ログアウトで宛先を外す |
| 9a0a0f6 | G05 | 外部 AI の利用枠を呼ぶ前に取る |
| c9f6f86 | G10 | 公開を打ち切らない・ロールバック手順・プライバシーポリシーの実態合わせ |
| 589a81b ほか | G07 | 取り込みで黙って上書きしない・一通りに決まらない能力ポイントの知らせ・育成の形の確かめ |

### 7.2 全体のテスト（`node tests/run.mjs --keep-going`、CHROMIUM 指定、この環境）
- 失敗は `relations.mjs` の1件だけだった。原因は G06 の意図した変更（通報一覧に DM 本文を出さない）に古い期待値が合っていなかったこと。期待値を「一覧は本文を伏せる／本文を開く道では読める」に直し、**単体では合格（163項目）**。直したあとの全体の再実行は、GitHub の CI（PR #33、コミット 204e0f5）で確かめた：「Pre-release regression」「Party check release verification」「Party check integration verification」の3本とも success（この環境のローカルでは全体の再実行はしていない）。その前のコミット 80e9840 の CI は、この relations の期待値で失敗していた（G06 の変更に期待値が追いついていなかったため）。
- 新しいテスト：dmint 71・teamsave 14・acctswitch 13・xssinput 8・aiquota 11・importsave 12。authz は 301（G01・G06 の節を追加）、push は 24（G04 を追加）。
- 新しいテストが前の作りで落ちることは、G01・G02（両方）・G03・G04・G05・G06・G07（取り込み）・G09（安全面）で確かめた（stash／一時的に元に戻して実行）。

### 7.3 10のゲート（正直な判定）
| ゲート | 判定 | 根拠・足りないもの |
|---|---|---|
| 1 投稿・画像・ブックマーク・通報の認可（G01） | PASS（サーバーのテスト） | tests/authz.mjs §8。CDN・共有済みの画像の取り消しは不可（限界に記載）。実機は未確認 |
| 2 アカウントの分離・保存（G02） | PARTIAL | 切りかえの通信・パーティの同時保存は PASS（acctswitch・teamsave）。お気に入り・戦術メモは前から1つずつ合わせる方式で変更なし、アカウント削除の途中失敗・画像の整合は手を入れていない |
| 3 DM（G03） | PASS（サーバーのテスト） | dmint。D1 の本物の同時実行は未確認。モデレーションの一部は G06 |
| 4 通知（G04） | PARTIAL | 札・ログアウトは PASS。実機の通知は未確認。ログアウト以外（トークン切れ等）では宛先を外せない |
| 5 外部 AI の上限・費用（G05） | PARTIAL | opp-read・replay-read は PASS（にせの AI）。全員の1日の合計は運営者が予算に合わせて設定するまで緩い。AI B1（OpenAI）は既定で無効のまま変更なし |
| 6 管理者の認証（G06） | BLOCKED（運営者の設定） | コードとテストは PASS。個人のログイン＋2段階認証は Firebase 側の設定と `ADMIN_UIDS` が要る。未設定の間は共有の合言葉のまま |
| 7 戦術・合法性・取り込み・計算（G07） | PARTIAL | 取り込みの上書き・一通りに決まらない場合・育成の形の確かめは PASS。計算の写し・手で直した値を残す作りの全面見直し・内容の訂正は未着手 |
| 8 使用率・上位構築・振り返り（G08） | NOT YET VERIFIED | 今回は変更していない（既存のテストは合格）。読んだ範囲で、振り返りの1日200件の上限は読んでから書く方式、使用率は3人以上が見たものだけ公開の決まりで、偽の記録による偏りは複数アカウントで可能（未対策） |
| 9 PiP・比較検索・安全な描画（G09） | PARTIAL | 検索欄・取り込み欄のエスケープは PASS。PiP の状態表示・比較検索の残りは未着手 |
| 10 オフライン・公開・ロールバック・試し公開・法的な正確さ（G10） | PARTIAL / BLOCKED | 公開の打ち切り防止・ロールバック手順・プライバシーポリシー（実態に合わせた）は完了。試し公開（分離した D1・Worker）は運営者の設定が要る＝BLOCKED。オフラインの保存一覧は既存の tests/offline.mjs が合格（今回は変更していない） |

### 7.4 IA-001〜IA-090 の突き合わせについて（できなかったこと）
- このリポジトリの台帳（§0〜§6）には IA の番号と原文の説明が入っていない。指示書の IA の一覧そのものはこのセッションから参照できる形で残っていないため、**番号ごとの「決定の種類」と「実装状態」の表は作れていない**（作ると説明をでっち上げることになる）。
- 代わりに、上の 7.1（コミット）・各グループの行（§6）に、直した欠陥・場所・テストを書いてある。IA の番号との対応づけは、一覧を渡してもらえれば、同じ表に追記できる。
- 「89件が全部解決した」とは言えない。上の判定のとおり、PASS は一部で、PARTIAL・BLOCKED・NOT YET VERIFIED が残っている。

### 7.5 残り（優先順）
1. 運営者の設定：管理者の2段階認証（ゲート6）・AI の全員の1日の合計（ゲート5）・試し公開（ゲート10）。
2. G07：計算の写しの保存・手で直した値を残す作り・内容の訂正。
3. G08：記録の偽装・1日の上限の同時実行。
4. G09：PiP の状態表示・比較検索の残り。
5. G02：アカウント削除の途中失敗・画像の整合。
6. 実機（iPhone・Android）：通知・オフライン・拡大・ホーム画面から開いたときの表示。

## 8. 今回の指示（2026/12/02 第2の指示書）のあとの状態と、元の指示書の追跡（実際に実行したことだけ）

### 8.1 このあとに足したコミット（629e93c のあと）
92445ce G04・1e5ccbf G02・308d50e G05・c3f8834 G10・23b34a7 G10・6d591cf G06/G10・b81d97c G01・258e12b G03・57b73f9 G03・076054a G08・10f4124 G07（戦術の文）・7fb5afe G07（合法性・画像・候補）・97b80be G07（計算の写し・手直し・命中）・9da33e6 G09（PiP・メガの比較）・7a0279d G02（振り返りの古い答え）。中身はそれぞれのコミットの説明に書いた。新しいテストは前の作りで落ちることを確かめた（G07 の計算の写しは、前の作りでは関数そのものが無いため最初で止まる）。

### 8.2 IA-001〜IA-090（元の指示書の管理グループの対応。**IA ごとの原文の説明はこのセッションにないため、すべて「原文の説明：未入手（unresolved）」**。状態はそのグループの実装の状態で、IA ごとに中身を確かめたものではない）

| IA | グループ | 決定の種類 | 実装の状態 | 根拠 |
|---|---|---|---|---|
| IA-001 | 監査の管理 | VERIFIED / NO CHANGE REQUIRED | completed | この台帳（§0〜§8） |
| IA-002 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-003 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-004 | G03・A01/A03 | FIX REQUIRED | tested | dmint・d1real（Miniflare。本番 D1 ではない）・relations |
| IA-005 | G03・A01/A03 | FIX REQUIRED | tested | dmint・d1real（Miniflare。本番 D1 ではない）・relations |
| IA-006 | G10・B09 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-007 | G01・A01 と G03・A01/A03 | FIX REQUIRED | tested | tests/authz.mjs §8（316項目） |
| IA-008 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-009 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-010 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-011 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-012 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-013 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-014 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-015 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-016 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-017 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-018 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-019 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-020 | G01・A01 | FIX REQUIRED | tested | tests/authz.mjs §8（316項目） |
| IA-021 | G01・A01 | FIX REQUIRED | tested | tests/authz.mjs §8（316項目） |
| IA-022 | G01・A01 | FIX REQUIRED | tested | tests/authz.mjs §8（316項目） |
| IA-023 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-024 | G07・B04 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-025 | G07・B04 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-026 | G07・B03 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-027 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-028 | 後回し（指示書 §17：Tips の訂正・版の履歴） | POST-RELEASE / DEFERRED | pending | 原文の説明は未入手 |
| IA-029 | G02・C03 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-030 | G01・A01 | FIX REQUIRED | tested | tests/authz.mjs §8（316項目） |
| IA-031 | G01・A01 | FIX REQUIRED | tested | tests/authz.mjs §8（316項目） |
| IA-032 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-033 | G04・A04 | FIX REQUIRED（実機の届き方は DEVICE） | tested（実機は未確認） | push.mjs 40・swpush・acctswitch |
| IA-034 | G04・A04 | FIX REQUIRED（実機の届き方は DEVICE） | tested（実機は未確認） | push.mjs 40・swpush・acctswitch |
| IA-035 | G04・A04 | FIX REQUIRED（実機の届き方は DEVICE） | tested（実機は未確認） | push.mjs 40・swpush・acctswitch |
| IA-036 | G04・A04 | FIX REQUIRED（実機の届き方は DEVICE） | tested（実機は未確認） | push.mjs 40・swpush・acctswitch |
| IA-037 | G02・A02 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-038 | G02・A02 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-039 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-040 | G07・B04 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-041 | G07・B04 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-042 | G07・B04 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-043 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-044 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-045 | G09・C02 | FIX REQUIRED | tested | pipmeasure・pip-interval・pipstate・xssinput |
| IA-046 | G03・A01/A03 と G06・A06 | FIX REQUIRED | tested | dmint・d1real（Miniflare。本番 D1 ではない）・relations |
| IA-047 | G03・A01/A03 と G06・A06 | FIX REQUIRED | tested | dmint・d1real（Miniflare。本番 D1 ではない）・relations |
| IA-048 | G04・A04 | FIX REQUIRED（実機の届き方は DEVICE） | tested（実機は未確認） | push.mjs 40・swpush・acctswitch |
| IA-049 | G07・B05 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-050 | G07・B05 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-051 | G07・B03 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-052 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-053 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-054 | G09・C01（PiP） | FIX REQUIRED ＋ DEVICE VERIFICATION REQUIRED | tested（Chromium で実測）／iPhone の実機は blocked | pipmeasure（4/6/8/10秒を両方の方式で実測・競合・読めない動画）・WebKit 303885 は NEW |
| IA-055 | G09・C01（PiP） | FIX REQUIRED ＋ DEVICE VERIFICATION REQUIRED | tested（Chromium で実測）／iPhone の実機は blocked | pipmeasure（4/6/8/10秒を両方の方式で実測・競合・読めない動画）・WebKit 303885 は NEW |
| IA-056 | G09・C01（PiP） | FIX REQUIRED ＋ DEVICE VERIFICATION REQUIRED | tested（Chromium で実測）／iPhone の実機は blocked | pipmeasure（4/6/8/10秒を両方の方式で実測・競合・読めない動画）・WebKit 303885 は NEW |
| IA-057 | G09・C02（姿ごとの戦術メモ） | POST-RELEASE / DEFERRED | pending（前のメモは変えない） | 指示書 §12 C |
| IA-058 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-059 | G02・A02 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-060 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-061 | IA-089 に統合（G08・B06） | — | — | 独立した指摘として数えない |
| IA-062 | G07・B03 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-063 | G08・B07 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-064 | G08・B07 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-065 | 後回し（指示書 §17：対戦の記録の全件の表示・書き出し） | POST-RELEASE / DEFERRED | pending | 原文の説明は未入手 |
| IA-066 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-067 | G05・A05 | DEVICE / ENVIRONMENT / CONTRACT VERIFICATION REQUIRED | implemented・tested（はじめは止める）／契約の確認は blocked | aiquota・worker・d1real |
| IA-068 | G05・A05 | DEVICE / ENVIRONMENT / CONTRACT VERIFICATION REQUIRED | implemented・tested（はじめは止める）／契約の確認は blocked | aiquota・worker・d1real |
| IA-069 | G05・A05 | DEVICE / ENVIRONMENT / CONTRACT VERIFICATION REQUIRED | implemented・tested（はじめは止める）／契約の確認は blocked | aiquota・worker・d1real |
| IA-070 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-071 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-072 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-073 | G09・C02 | FIX REQUIRED | tested | pipmeasure・pip-interval・pipstate・xssinput |
| IA-074 | G02・B01 | FIX REQUIRED | tested | acctswitch・teamsave・teamconflict・storefail・acctdel |
| IA-075 | G06・A06 | FIX REQUIRED（運営者の設定） | tested／本番の設定は blocked | authz §9 |
| IA-076 | G06・A06 | FIX REQUIRED（運営者の設定） | tested／本番の設定は blocked | authz §9 |
| IA-077 | G06・A06 | FIX REQUIRED（運営者の設定） | tested／本番の設定は blocked | authz §9 |
| IA-078 | G10・B08 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-079 | G10・B08 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-080 | G10・B08 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-081 | G10・B08 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-082 | G10・B08 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-083 | G10・B09 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-084 | G10・B09 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-085 | G10・B09 | FIX REQUIRED（試し公開は運営者の設定） | tested／試し公開は blocked | offline・deploy-order・consent・preview.yml |
| IA-086 | G07・B02 | FIX REQUIRED | tested（ゲーム内での確かめは未実施） | stratcontent・importsave・attach・calcsnap・calc-cases・calc-ref |
| IA-087 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-088 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-089 | G08・B06 | FIX REQUIRED | tested | usage・usageclient・replay・d1real |
| IA-090 | 後回し（指示書 §17：さらに進んだ多ゲームの抽象化） | POST-RELEASE / DEFERRED | pending | 原文の説明は未入手 |

### 8.3 T01〜T56

| T | 条件 | 状態 | 根拠 |
|---|---|---|---|
| T01 | 非公開の画像は許可のない人に見せない | tested | authz §8 |
| T02 | 許可されたフォロワーは見られる | tested | authz §8 |
| T03 | フォローを外す・ブロック後は今の許可に従う | tested | authz（b81d97c） |
| T04 | 共有のキャッシュが制限した画像を配らない | tested（CDN の実物は未確認） | authz（no-store・private） |
| T05 | 見えない投稿にブックマークできない | tested | authz §8 |
| T06 | 見えない投稿を通報できない | tested | authz §8 |
| T07 | 受け取り設定の変更が既存の会話にも効く | tested | dmint |
| T08 | 読み込み中の切りかえで混ざらない | tested | acctswitch 24（パーティ・お気に入り・メモ・プロフィール・振り返り・同じ人のログインし直し） |
| T09 | 保存中の切りかえで別の人に書かない | tested | acctswitch・teamsave |
| T10 | 遅れた答え・古い送り直しが新しいログインを変えない | tested | acctswitch |
| T11 | 前のリクエストの承認で20人の上限が戻らない | tested | dmint |
| T12 | 同時に送っても上限を超えない | tested（Miniflare） | dmint・d1real |
| T13 | 途中で止まった送信と送り直しが整う | tested | dmint（db.batch の失敗を作る） |
| T14 | ログアウト・切りかえ後に前の人の通知の中身を出さない | tested（実機は未確認） | swpush・acctswitch |
| T15 | 通知を止められなかったのに成功と言わない | tested | acctswitch（pushOff 3通り） |
| T16 | 一時的な失敗の送り直しに上限がある | tested | push.mjs（Retry-After・2回まで・届いた端末に重ねない） |
| T17 | 登録し直しでほかの端末を外さない | tested | push.mjs（10台） |
| T18 | メッセージの通知ははじめ中身なし・選んだ設定は残す | tested | push.mjs・swpush |
| T19 | 同時の AI の依頼が枠を超えない | tested（にせの AI） | aiquota・d1real |
| T20 | 失敗・時間切れでも費用の数に入る | tested | aiquota |
| T21 | 予算の上限で止まる | tested | aiquota（1日・1か月） |
| T22 | 止めた機能はどの入口からも AI を呼ばない | tested | aiquota・worker（切りかえなしで0回） |
| T23 | 画像・動画の説明が実際の送り方と会社の条件に合う | partial（説明は実態に合わせた。会社の条件の確認は blocked） | consent・30-legal.js |
| T24 | 管理者のすべての入口が同じ確認 | tested | authz §9 |
| T25 | 期限切れ・取り消した管理者を断る | tested | authz §9（ADMIN_UIDS から外す・期限切れ） |
| T26 | 大事な操作は本人確認のし直しと記録 | tested | authz §9（5分以内・admin_log） |
| T27 | 通報されていない DM を管理者が見られない | tested | authz §9 |
| T28 | 通報された DM の本文を開くと記録が残る | tested | authz §9・relations |
| T29 | 保存・削除・取り込みの失敗で成功と言わず入力を残す | tested | storefail・importsave・memo |
| T30 | 止まった投稿・画像・Tips・アカウントの操作が整う | tested | acctdel・media_gone の消し直し |
| T31 | 直した戦術の文がゲームに合い、未確認を書く | partial（文は直してテスト。ゲーム内での確かめは未実施） | stratcontent |
| T32 | すべての取り込みの道で同じ合法性の確かめ | tested | attach（サーバー9件＋最終点検：性格 up=dn=0・HP の指定・補正なしの正規化〔pcNature、古い up=dn の中立も (-1,-1) に直す〕を再現してから直して確認）・importsave（取り込み・useTeam・編集）・型の例54件で違反0。attPcTeam は存在しない種・形の悪い匹・7匹以上を黙って削らず拒否（途中までの育成・古い保存データは読める） |
| T33 | 計算の手直しが更新・形式の切りかえで消えない | tested | calcsnap |
| T34 | 新しい共有で計算の条件が全部戻る・前の版は足りないと書く | tested | calcsnap（送る→サーバー→開く→同じ結果）・attach 6b（最終点検：v:2 は c・ランク・姿・出どころが全部そろわなければ拒否＝省略した v2 も拒否、正しい v2 は往復、v1 は c なしで通り「条件が足りない」の注意を残す、v1 に v2 の項目が付けば拒否） |
| T35 | 連続技の分布・命中・倒せる確率・ダメージの幅の書き方 | tested | calcsnap（命中）・calc-cases・calc-ref 1526/1526 |
| T36 | 別のパーティの画像が黙って混ざらない | tested | importsave（名前の食い違い→警告と確かめ） |
| T37 | 複数の答えがあるのに1つに決まったと見せない | tested | importsave（指示書の例・同じ性格の中の幅・候補の選び直し） |
| T38 | 形式ごとの集計・同時の重なりを1文で断る・形式の区別のない前のデータを残す | tested | usage・d1real |
| T39 | 補正なしの性格を数える | tested | usage |
| T40 | 失敗・一部の失敗を空のデータと区別・読み直し | tested | usageclient・topteams |
| T41 | 6匹にいた相手と選出を分ける | tested | replay |
| T42 | シングルとダブルを分ける | tested | replay・usage |
| T43 | 法的な説明が実装と会社の条件に合う | partial（実装には合わせた。会社の条件は blocked） | consent |
| T44 | CSS だけの更新・中断した更新でもオフラインで起動 | tested（Chromium） | offline 23 |
| T45 | Pages と Worker が期待した版を出す | partial（確かめの手順は手元で4通り実行。本物の公開では未実行。試し公開の組み立て・隔離〔本番の資源の文字0・ブラウザで本番への通信0件・Worker の入口/ログイン/AI/通知/cron/外への通信の止め〕は tests/preview-isolation.mjs で手元に確認。試し用の Firebase・Cloudflare の設定と本物の公開は持ち主の設定待ちで未実施） | deploy-order・preview-isolation・deploy.yml・preview.yml |
| T46 | 中断した公開・戻しで新しいデータを壊さない | NOT YET VERIFIED（手順書を現在の EXT_AI_* と試し公開の作りに更新。本物の試し公開で中断・戻しを流すのは持ち主の設定待ちで BLOCKED。実機の確認も未実施） | release-runbook.md |
| T47 | PiP の実際の間隔が4/6/8/10秒どおり | tested（Chromium で実測） | pipmeasure |
| T48 | VideoEncoder と録画の両方で間隔どおり | tested（Chromium で実測。録画は約1.5%短い） | pipmeasure |
| T49 | 作り直しの競合で最後の設定だけ残る | tested | pipmeasure |
| T50 | 読めない・準備できていない動画を準備完了と言わない | tested | pipmeasure・pipstate |
| T51 | iPhone の Safari・ホーム画面での対応を確かめるか正しく説明 | partial（説明と代わりの方法は出す。実機の確かめは blocked） | pipmeasure（端末の名乗りをまねる）・WebKit 303885 |
| T52 | 特別な文字で部品が変わらない | tested | xssinput 17 |
| T53 | 元の姿とメガを探して選べる | tested | xssinput（メガリザードンX・Y） |
| T54 | 端末の時計のずれで古い変更が勝たない | tested | teamconflict ③ |
| T55 | 同じアカウントの別々の保存が両方残る | tested | teamconflict ① |
| T56 | オフラインからの再接続で新しいデータを黙って上書きしない | tested | teamconflict ④ |

### 8.4 元の10のゲート（指示書 §19 のまま。§7.3 のグループごとの判定は残すが、こちらが正式）

| ゲート | 判定 | 根拠・足りないもの |
|---|---|---|
| 1 非公開の情報・DM・画像の認可 | PASS（コードとテスト） | authz・dmint・relations・d1real（Miniflare）。本番の D1・実機は未確認 |
| 2 育成・パーティ・メモの消失と混在の防止 | PASS（コードとテスト） | acctswitch・teamsave・teamconflict・storefail・acctdel |
| 3 確認された計算・戦術の情報の誤りの訂正 | PASS（確認された誤り）／ゲーム内での確かめは NOT YET VERIFIED | stratcontent・calcsnap・calc-cases。木の実のタイミングは PR #32 と調整（今回は計算の部品を変えていない） |
| 4 合法性の確かめが一貫している | PASS（コードとテスト） | pcLegal をサーバーの添付・取り込み・useTeam・編集で共通に。型の例54件で違反0 |
| 5 SNS・DM のブロック・通報・乱用対策・メッセージ | PASS（コードとテスト） | authz・relations・dmint・d1real。複数アカウントでの乱用は限界として残る |
| 6 外部 AI は契約上使えて安全に管理されている、または止めている | PASS（止めている側） | はじめは止める（EXT_AI_CONTRACT_OK ほか）。テストで本物の AI は0回。契約の確認そのものは BLOCKED |
| 7 管理者の権限と通報の証拠の保護 | BLOCKED（運営者の設定） | コードとテストは済み。本番は共有の合言葉が有効なまま＝Firebase の2段階認証・ADMIN_UIDS・ADMIN_REQUIRE_PERSONAL=1・専用の MEDIA_SIGN_KEY が要る |
| 8 スマホとパソコンの主な機能が動く | NOT YET VERIFIED（実機） | Chromium の 390px・1280px のテストは合格。iPhone・Android の実機の確かめは依頼主（iphone-acceptance.md） |
| 9 公開の失敗から安全に戻せる | NOT YET VERIFIED | 手順書・公開の確かめ（deploy-order）はある。本物の公開・戻し・試し公開は未実行（試し公開は運営者の設定で BLOCKED） |
| 10 最終のコードで既存と追加のテストが通る | PASS（9fd3584 のコード。CI の3本） | 9fd3584 で「Pre-release regression」「Party check release verification」「Party check integration verification」がすべて success（d1real 38項目＝Miniflare、pipmeasure の実測を含む）。手元の全体の実行（--keep-going）も d1real 以外は合格（手元に Miniflare がないため d1real は未実行）。このあとのコミットは台帳だけで、その SHA の CI も PR に書く |

### 8.5 まだのもの・調整すること
- 木の実を連続技の途中で使うタイミング：PR #32 の担当。今回は計算の部品（bcalc・bhits）を変えていない。
- 戦術の文のうちゲーム固有の未確認の決まり（うなぎのぼり・メガソーラー等）は画面で未確認と書いている。ゲーム内での確かめ表は未実施。
- 姿ごとの戦術メモ（IA-057）・Tips の版の履歴（IA-028）・記録の書き出し（IA-065）・多ゲームの抽象化の続き（IA-090）・E2EE・引用リポストは後回し。
- 運営者の設定：管理者の2段階認証と ADMIN_UIDS・ADMIN_REQUIRE_PERSONAL=1・専用の MEDIA_SIGN_KEY、AI の会社との契約の確認（確認までは止めたまま）、試し公開の D1・Worker・Pages（release-runbook.md の表）。
- 実機：iPhone の Safari・ホーム画面（PiP・通知・オフライン）、Android。

### 8.6 次にやること（再開用）
1. 済：9fd3584 の CI は3本とも成功。2. PR #33 の説明を今の状態にした。3. 運営者の設定・実機の確かめの結果が来たら、ゲート6〜9を見直す。
