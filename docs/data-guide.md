# データ追加・編集ガイド

タグ・比較グループ・レシピ・曖昧語をあとから足すための手引きです。すべてただのJSONなので、テキストエディタで編集できます。

## 1. タグを追加する

`data/tags/` の該当ファイル（例: 目なら `eyes.json`）の `tags` 配列にオブジェクトを足します。

### 最小の例（quickレベル）

```json
{"id":"star-shaped-pupils","type":"tag","detailLevel":"quick","category":"eyes","subcategory":"iris-light","ja":"星型の瞳孔","en":"star-shaped pupils","summary":"瞳孔が星型。アイドル・特殊設定向け。","aliases":["星の瞳"],"searchTerms":["星","アイドル"],"relatedIds":["glowing-eyes"]}
```

### フィールド一覧

| キー | 必須 | 説明 |
|---|---|---|
| `id` | ● | 全ファイルで一意。英小文字とハイフンのみ。 |
| `type` | ● | `tag`（単語）か `phrase`（語句）。 |
| `detailLevel` | ● | `quick`（簡易）か `comparison`（比較あり）。 |
| `category` | ● | `categories.json` の `id` のどれか。 |
| `subcategory` | ○ | その `category` に定義済みのサブカテゴリ `id`。 |
| `ja` | ● | 日本語名。検索で最優先ヒット。 |
| `en` | ● | 英語タグ。コピーされる本体。**半角ASCIIのみ**にしてください（`café`→`cafe`）。 |
| `summary` | ● | 一行の説明。 |
| `aliases` | ○ | 別名（日本語）。完全一致でヒットしやすくなる。 |
| `searchTerms` | ○ | 連想語。部分一致でヒットする。 |
| `swatch` | ○ | 色チップ。`{"type":"solid|gradient|palette","values":["#RRGGBB",...]}`。 |
| `effect` / `notEffect` | ○ | 「影響する／しない要素」。comparison向け。配列。 |
| `cautions` | ○ | 注意書き。文字列。 |
| `comparisonGroups` | ○ | 所属する比較グループ `id` の配列。 |
| `relatedIds` / `recommendedWith` / `conflictsWith` | ○ | 関連・相性・競合タグの `id` 配列。 |

`comparison` レベルにするときは `effect`・`notEffect` と、少なくとも1つの `comparisonGroups` を付けると画面が充実します。

### 検索ランキングの仕組み（参考）

検索語は正規化（小文字化・全角半角統一・カタカナ→ひらがな）されてから、次の優先度で一致を探します。数字が小さいほど上位です。

1. 日本語名の完全一致
2. 英語タグの完全一致
3. 別名の完全一致
4. 日本語名／英語の前方一致
5. 日本語名／英語／別名の部分一致
6. `searchTerms` の一致
7. `summary` の部分一致

空白で区切ると **AND検索**（すべての語を含むものだけ）になります。ヒットさせたい言い換えは `aliases` か `searchTerms` に足すのが早いです。

## 2. 比較グループを追加する

`data/comparisons.json` の `comparisons` 配列に足し、メンバーにした各タグ側にも `comparisonGroups` でグループ `id` を書きます（両方向で参照が揃っている必要があります）。

```json
{"id":"pupil-shape-group","ja":"瞳孔の形の違い","axis":"瞳孔のかたち","members":[
  {"tagId":"slit-pupils","note":"縦長。人外・魔性。"},
  {"tagId":"star-shaped-pupils","note":"星型。アイドル・特殊設定。"}],
 "tips":"人外ならslit、キラキラ系ならstar。"}
```

比較の説明は各グループに一元管理し、タグ側には重複して書かないでください。

## 3. レシピを追加・編集する

`data/recipes/` にファイルを追加し、`data/manifest.json` の `recipeFiles` にパスを足します。スロットの `options` はすべて既存タグの `id` を指します。

```json
{"id":"lighting-recipe","ja":"光レシピ","description":"…",
 "slots":[
   {"id":"direction","ja":"光の方向","required":true,"options":["backlighting","rim-light","side-lighting"]},
   {"id":"mood","ja":"雰囲気","required":false,"multiple":true,"max":2,"options":["soft-lighting","dramatic-lighting"]}
 ],
 "conflicts":[{"ids":["backlighting","side-lighting"],"warn":"逆光と横光は方向が競合します。"}]}
```

- `required`：必須スロット。
- `multiple` / `max`：複数選択と上限。
- `conflicts`：同時選択したら警告する組み合わせ。

## 4. 曖昧語（複数候補）を追加する

「アンニュイ」のように一語で決まらない語は `data/search-aliases.json` に登録すると、検索時に候補チップが並びます。

```json
{"term":"けだるい","normalized":"けだるい","note":"に近い候補：","tagIds":["languid-expression","half-lidded-eyes","reclining"]}
```

`normalized` は `term` を正規化した文字列（ひらがな・小文字）です。

## 5. 追加後の確認

`docs/verification-guide.md` の「セルフチェック」に、参照切れや命名揺れを見つけるための簡単なスクリプトを載せています。追加のたびに一度流しておくと安全です。
