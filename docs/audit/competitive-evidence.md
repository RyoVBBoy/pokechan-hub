# ほかのサービスの利用者の声と、このサイトでの対応（2026/12/01 監査）

**注意**：ここに書くのは、ほかのサービスについての公開された声（ストアのレビュー・公式の要望掲示板・開発者の掲示板）です。
Game Kid/s の利用者の声ではありません。1つ2つの声を「市場全体の声」とはみなしません。どれも、このサイトで同じ問題が起きないかを確かめるきっかけとして使い、
直したかどうかは**このサイトのテスト**で決めています。

| 問題（ほかのサービス） | 出どころ（見た日 2026/12/01） | このサイトでは | 確かめ方 |
|---|---|---|---|
| ダメージ計算（Showdown）はパソコンでは使いやすいが、スマホのブラウザでは使いにくい | App Store のダメージ計算アプリの説明に引かれた利用者の声 https://apps.apple.com/app/id1554958775 ・VGC Helper の利用者の声 https://apps.apple.com/us/app/vgc-helper/id1598784937?l=en | スマホ幅を先に作っている（2026/11/07 の作り直し・tests/calcswap.mjs など）。今回は 320px ではみ出さないこと・文字200%を確かめた（tests/zoom.mjs） | 実機（iPhone）の確かめはまだ |
| アプリによってダメージの値がウェブの計算と合わない | VS SV のレビュー https://apps.apple.com/us/app/vs-sv/id1300184222 | @smogon/calc と乱数16段階を照合（tests/calc-ref.mjs・calc-cases.mjs）。ただし照合は**チャンピオンズの実機の値ではない** | 実機の値との照合は依頼主の画面の記録が必要 |
| 回線が悪いとメッセージが送れない・2回送られる | Discord の要望掲示板 https://support.discord.com/hc/ko/community/posts/26012478647063-Auto-detect-if-Discord-sends-message-to-prevent-double-sending ・discord.js の開発者の報告（時間切れのあとの送り直しで二重） https://github.com/discordjs/guide/discussions/1030 | メッセージ・投稿とも送信ごとの番号 cid（読み直しのあとも同じ番号）で二重にならない。送れなかった文は残す | tests/relations.mjs ④⑦⑬⑭⑮（前の作りで落ちることを確かめた） |

## 測っていないこと

- このサイトの利用者のスマホでの速さ（75パーセンタイル）：まだ集めていない。実験室の値だけ（tests/perf-lab.mjs）。
- 「ほかのサービスより良い」とは言えない：同じ場面で比べた測定はまだない。
