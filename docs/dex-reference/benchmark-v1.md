# 図鑑の見本3匹 — ほかの製品との比べ（2026/12/04・見られたものだけ）

## 見られたもの（この作業環境から実際に開けた資料）
- **Linear「How we redesigned the Linear UI (part II)」**（https://linear.app/blog/how-we-redesigned-the-linear-ui）：見出し・タブ・パネルを「見た目の雑音を減らし、位置をそろえ、階層と密度を上げる」方向に調整／テーマは 98 の色の変数ではなく「土台の色・強調の色・コントラスト」の3つから作る（色の明るさをそろえるため LCH）／見出しだけ Inter Display、本文はそのまま。
  → 当サイトで使った考え方：上の帯・見出しの重複を減らす（名前は1回・空の帯をなくす）、色はタイプの2色と既存のテーマの色だけから作る（新しい色を足さない）。
- **Riot Games「Client Cleanup: Champ Select & End of Game」（2020）**（https://www.leagueoflegends.com/en-us/news/dev/client-cleanup-champ-select-end-of-game/）：「押したことが通ったか」をすぐ分かるようにしてほしいというプレイヤーの声／調査で大事でないと分かった演出は削る／使われ方を測ってから機能を減らす。
  → 当サイトで使った考え方：押したときの手ごたえ（押すと少し縮む・動きを減らす設定では出さない）、飾りを足さない、型を計算へ送るときに中身が違えば送らずに知らせる。
- **Apple Human Interface Guidelines**（前回までに読めた本文：レイアウト・文字の大きさ・色とコントラスト・押す所の大きさ 44pt）。Charts のページは今回は題名しか読めなかった。
  → 押す所 44px 以上・文字を 200% にしても崩れない・明暗どちらでも文字の明るさの比 4.5 以上をテストにしている。

## 見られなかったもの（見た前提では書いていない）
- FotMob・Sofascore の実際の画面と記事：Sofascore の記事は 403 で拒否、Pratt Institute のデザイン講評（Sofascore・FotMob）・Medium（OneFootball の選手ページの事例）・Pikalytics は、この環境から名前が引けず開けなかった。検索結果の短い要約だけは見たが、それは根拠に使っていない。
- Riot のゲーム画面・Linear のアプリの画面そのもの、Pokémon の主要サイト（Showdown・Pikalytics・Serebii・Bulbapedia）の画面。
- 実際の利用者への調査・聞き取りはしていない。

## 確かめの種類
- 自動：tests/dexdir.mjs（3匹×幅 320/390/430/1280×明暗×文字1倍・2倍。はみ出し・明るさの比・押す所・キーボードの順と隠れ・型の受けわたし）と全体のテスト。
- 画面：スクリーンショットを見て直した（見た目の判断は作り手1人）。
- 実機（iPhone）・読み上げ・人による使いやすさの確かめ：まだ。
