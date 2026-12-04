# Google Search Console の登録のしかた（依頼主の作業・約15分）

**なぜ要るか**
- いまは、検索で何回表示されたか・何位か・どのページが検索に載ったかが分かりません。
- サイトの中の集計は、アプリの画面だけを数えています。検索向けのページ（図鑑・対策・ランキングなど626ページ）は数えていません。
- Search Console は Google の無料の道具です。サイトに何も足さずに、検索の数が見られます。お金はかかりません。

**どのアドレスで登録するか**
- 検索に出したいのは、公開しているアドレス（いまは `pokechan-hub.pages.dev`）です。
- 将来 `game-kids.app` に移すなら、そちらも登録します（下の「方法A」）。
- 移す前に `game-kids.app` だけを登録しても、数は出ません。

## 方法A：game-kids.app をまるごと登録する（おすすめ・DNS で確認）

1. パソコンの Chrome で https://search.google.com/search-console を開き、Google でログインします。
2. 「プロパティを追加」を押します。
3. 左の「ドメイン」を選び、`game-kids.app` と入れて「続行」を押します。
4. 「TXT レコード」の文字（`google-site-verification=…` で始まる）が出ます。「コピー」を押します。
5. 別のタブで https://dash.cloudflare.com を開き、`game-kids.app` →「DNS」→「レコード」を開きます。
6. 「レコードを追加」を押し、次のように入れて保存します。
   - タイプ：`TXT`
   - 名前：`@`
   - コンテンツ：4. でコピーした文字
7. Search Console のタブに戻り、「確認」を押します。すぐ通らないときは、10分ほど待ってからもう一度押します。

## 方法B：pokechan-hub.pages.dev を登録する（いま公開しているアドレス）

- `pages.dev` は Cloudflare のアドレスなので、DNS には書けません。「URL プレフィックス」で、ページの中の目印で確認します。

1. Search Console で「プロパティを追加」→ 右の「URL プレフィックス」に `https://pokechan-hub.pages.dev/` と入れて「続行」。
2. 「HTML タグ」を開き、`content="…"` の中の文字（英数字の部分だけ）をコピーします。
3. GitHub のリポジトリの「Settings」→「Secrets and variables」→「Actions」→「Variables」タブを開きます。
   https://github.com/RyoVBBoy/pokechan-hub/settings/variables/actions
4. 「New repository variable」で、名前 `GSC_VERIFICATION`、値に 2. の文字を入れて保存します。
   - この値は公開してよいもので、合言葉ではありません。
5. Claude に「公開して」と伝えます（次の公開で、全ページに目印が入ります）。
6. 公開が終わったら、Search Console のタブで「確認」を押します。

## 登録できたら：sitemap を送る

1. Search Console の左の「サイトマップ」を開きます。
2. 「新しいサイトマップの追加」に `sitemap.xml` と入れて「送信」を押します。
3. 数日たつと、「ページ」で検索に載ったページの数、「検索パフォーマンス」で表示回数・クリック・順位が見られます。

## 経営ダッシュボードとの関係
- Search Console の数は、ダッシュボードには自動で入りません（外と通信しない作りのため）。
- 毎週の見直し（`weekly-operations.md`）で、「検索の表示回数・クリック・平均順位」を書き写します。

## 静的ページの解析（作ってあるが、無効）
- 検索向けのページにも、ページの種類（図鑑・対策など）ごとの表示回数を数える仕組みを作りました。**いまは無効**です。
- 送るのは「ページの種類」「訪問の最初か」「検索から来たか」だけで、ポケモンの名前・クッキー・番号は送りません。「追跡しないで」の設定（GPC・Do Not Track）の端末は送りません。
- 有効にするには、プライバシーポリシーの更新のあと、次の2つが要ります（依頼主の承認が先です）。
  1. GitHub の Variables に `STATIC_ANALYTICS` = `1`
  2. Cloudflare の Worker（pokechan-tap）の変数に `STATIC_ANALYTICS_ENABLED` = `1`
- Search Console だけでも検索の数は分かるので、まずは Search Console を先にしてください。
