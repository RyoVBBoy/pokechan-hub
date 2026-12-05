# 調べたこと（2026/12/05・図鑑の案S のための下調べ）

「見えたこと（確かな根拠）」「そこから考えたこと（推測）」「読めなかったもの」を分けて書く。
**利用者への聞き取り・アンケート・使いやすさの試験はしていない。**「使う人はこう感じる」はすべて推測。

## 1. 実際に読めた資料
| 資料 | 見えたこと（引用・要点） | 案Sでの使い方 |
|---|---|---|
| Apple HIG「Design principles」（developer.apple.com の JSON 版） | 「Make something meaningful」「Stay out of the way」「Provide clear feedback」「Design for everyone」。「Simplicity isn't minimalism」「Establish hierarchy」「Don't mistake delight for decoration」 | 飾りの枠・グラデーションを足さない。最初に「何の役のポケモンか」を一文で |
| Apple HIG「Layout」 | 「Order content by relative importance」「Align elements to make them easier to scan」「Group related items」。たたむ（disclosure）で段階的に見せる。「Be prepared for text-size changes」。端末ではなく幅（size class）で考える | 大事な順に並べる。左の線をそろえる。くわしい表はたたむ・下に置く。PC とスマホは幅で切りかえ |
| Apple HIG「Charts」 | 表や一覧のほうが図より良いことがある。伝えたいことで図の種類を選ぶ（棒＝比べる、線＝変化）。「Avoid relying solely on color」「Summarize the main message of your chart」「don't require interaction to reveal critical information」「Make every chart in your app accessible」 | 持ち物の比べは図でなく表。数字の流れ（112→224→896）は矢印の並び。図の前に結論の文 |
| Apple HIG「Charting data」 | 「Not every collection of data needs to be displayed in a chart」「Keep a chart simple, letting people choose when they want additional details」。よく知られた図を使う・図どうしの見た目をそろえる | 図を増やさない。新しい図は作らず、前の案の素早さの梯子・種族値の棒をそのまま |
| Linear「How we redesigned the Linear UI（part II）」 | 色を LCH で作り、98 の変数を「base・accent・contrast」の3つから作る。contrast の変数でアクセシビリティ。アクセントを抑えて「more neutral and timeless」。見出しは Inter Display。旗（feature flag）で少しずつ出す | 色は前の案Uの少ない変数（--du-*）をそのまま使い、案Sは部品だけ足す。アクセントは押せるものだけ。?dxdir=s の切りかえで本番に影響しない |
| Linear「Behind the latest design refresh」（2026） | 「Don't compete for attention you haven't earned」（横のメニューを暗く）。タブを小さく、アイコンを少なく小さく。「Structure should be felt not seen」（区切りを弱く）。灰色は少し暖かく、暖かすぎると「muddy」。トークンの道具・旗で新旧を比べる | 右の列から「すぐ使う」「コミュニティ」を外し、このページの目次だけに。区切りは細い線だけ。札の色は灰色で、形で区別 |
| FotMob（App Store の説明） | 選手の評価、選手のページに移籍金の推移・契約・シーズンのヒートマップ。アクセシビリティの申告：VoiceOver・Dark Interface・「色だけで区別しない」。利用者のレビューの1つに「Player traits は意味がない」（1人の意見） | 「何と比べた数字か」を書く。色だけで区別しない（強み＝丸に＋、気をつけること＝三角に！） |
| WCAG 2.2（raw.githubusercontent.com の w3c/wcag の原文） | 1.4.3 文字 4.5:1（大きい文字 3:1）、1.4.11 文字以外 3:1、1.4.4 200%、1.4.10 幅 320px で横スクロールなし、1.4.12 行間1.5 等で崩れない、2.4.7 焦点が見える、2.4.11 焦点が隠れない、2.5.8 押す所 24×24px（文の中のリンクは例外）、1.3.1 見た目の関係を作りでも、1.4.1 色だけに頼らない、2.3.3 動きを止められる | 受け入れの基準（テスト tests/dexsys.mjs） |
| Web Vitals（GoogleChrome/web-vitals のソース） | よい値：LCP 2500ms 以下・INP 200ms 以下・CLS 0.1 以下（悪い：4000ms・500ms・0.25） | CLS を測ってテストに入れた（中身が入ったあとのずれ 0.1 未満） |

## 2. いただいた画面写真（8枚）から見えたこと
| 製品 | 見えたこと | 考えたこと（推測） |
|---|---|---|
| Apple ヘルスケア（概要） | 種類の名前を色で（文字も）、大きな数字＋小さな単位、日付。 | 1つの数字には「単位・いつ」を必ずつける |
| Apple ヘルスケア（傾向） | まず「〜は〜でした」という文、その下に図。5週と21週の自分の平均と比べる。「傾向：なし」と正直に出す | 結論の文が先、図は根拠。比べる相手をはっきり。データがなければ「ない」と書く |
| FotMob（サラー） | 「攻撃的MF/ウイングと比べて」と比べる集団の名前＋ⓘ。シーズン・大会の切りかえ。数字の下にラベル | 「よく使われた20匹のうち」と比べる相手を毎回書く |
| Sofascore（ケイン） | ポジションの平均と重ねたレーダー、強み・弱みを言葉で、カテゴリの切りかえ | 強み・弱みは言葉で先に。図は比べる相手がそろうときだけ |
| Sofascore（オリセの経歴表） | 年ごとの表、評価の数字に色の下地、大会の絞り込み | 表は数字をそろえて（等幅の数字）、右にそろえる |
| Linear（横のメニュー・2枚） | 暗く小さなメニュー、数は右にそろえて薄く、選んでいる行は弱い下地、ID は薄い | まわりの部品は主役の邪魔をしない。数は右・薄く |
| Wild Rift（ウーコン） | 役割の目盛りが3段（ダメージ・耐久・補助・難しさ）、難しさを出す、技の並び | 細かい数字より「どの役か」がすぐ分かる。ただし種族値の数字を3段に丸めると嘘になるので、案Sでは役わりを言葉で書く |

## 3. 読めなかったもの（根拠にしていない）
- Sofascore の記事：403（拒否）。
- NN/g（段階的に見せる）・Riot（wildrift.leagueoflegends.com）・w3.org・web.dev：この環境から名前が引けない（DNS）。WCAG と Web Vitals は GitHub 上の原文で代わりに読んだ。NN/g と Riot は画面写真と前の作業の要約だけ。
- ネットワークの設定は変えていない。

## 4. 前の作業から引きついだ根拠
docs/dex-reference/firstprinciples-v1.md（案U）：Smogon の解説の決まり（概要→役わり→技→持ち物→苦手な相手）、月ごとの集計に「月・レートの下限・対戦数」を書く、素早さはよく見る相手と比べる。

## 5. 仮説（確かめていない）
- H1：はじめての人は「このポケモンは何をする役か」と「強み・気をつけること」を最初に知りたい（Apple ヘルスケアの「結論の文が先」と Sofascore の「強み・弱みを言葉で」から推測）。
- H2：数字の横に「どんな根拠か（事実・過去の集計・組み立てた型・条件つきの計算）」があると、古い集計を今の強さと取りちがえにくい。
- H3：役わりで並びを変えると（天気を作る役は仲間が先、積む役は積んだあとの数字が先）、1対1の数字だけで弱いと判断されにくい。
- これらは**実際の利用者で確かめていない**。確かめ方は evaluation.md の「理解度の試験の手順」。
