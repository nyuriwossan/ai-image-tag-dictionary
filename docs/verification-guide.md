# 検証状態と免責について

## この辞典が示していること／いないこと

このアプリの説明・比較・注意書きは、**「そのタグが一般にどう受け取られ、どんな傾向で効きやすいか」** をまとめたものです。次の点にご注意ください。

- タグの効き方は、**モデル・プラットフォーム・他タグとの組み合わせ・記述順序** によって変わります。
- 特に断りのない記述は、特定モデルでの動作確認ではなく **一般的な傾向** です。
- 比較の「違い」は傾向の話で、**モデルによっては差が出ない** ことがあります。
- 品質系タグ（`masterpiece`、`best quality` など）やネガティブ定番は **慣習** であり、効果はモデル依存が大きいものです。該当タグの `cautions` に明記しています。

最終的には、実際の生成で確かめながら使うのが確実です。この辞典は「あたりをつけて、近いタグを見つけて、違いを把握する」ための地図として使ってください。

## 検証レベルの目安

タグごとに `cautions` や `verification`（品質系の一部）で補足しています。おおまかには次の3段階で捉えてください。

- **一般的**：語の意味として広く通じる記述（大半のタグ）。
- **モデル依存**：効き方がモデルで大きく変わるもの（品質系・一部の光や塗り）。`cautions` に記載。
- **要確認**：似た語との混同が起きやすいもの（例：`narrow eyes`〈形〉と `narrowed eyes`〈動作〉）。`cautions` に混同注意を記載。

## 免責

- 保存データ（お気に入り・選択・レシピ・履歴）は端末のブラウザ内にのみ保存されます。ブラウザのデータ消去や別端末では引き継がれません。
- 生成物の権利・利用規約は、利用するAI画像生成サービス側の規約に従ってください。この辞典はタグの参照を助けるだけで、生成そのものは行いません。

## セルフチェック（データ追加後の確認用）

`data/` を編集したら、リポジトリ直下で次を流すと、JSONの壊れ・参照切れ・命名揺れをまとめて確認できます。Python3 だけで動きます。

```bash
python3 - <<'PY'
import json, glob
man = json.load(open('data/manifest.json'))
tags = []
for f in man['tagFiles']:
    tags += json.load(open(f))['tags']
byid = {t['id']: t for t in tags}
cats = json.load(open(man['categoriesFile']))['categories']
subids = {(c['id'], s['id']) for c in cats for s in c.get('subcategories', [])}
catids = {c['id'] for c in cats}
comps = json.load(open(man['comparisonsFile']))['comparisons']
compids = {c['id'] for c in comps}
aliases = json.load(open(man['aliasesFile']))['aliases']
recipes = [json.load(open(f)) for f in man['recipeFiles']]

problems = 0
def report(label, items):
    global problems
    if items:
        problems += len(items)
        print(f'[NG] {label}: {items[:10]}{" …" if len(items)>10 else ""} (計{len(items)})')
    else:
        print(f'[OK] {label}')

report('重複ID', [i for i in byid if [t['id'] for t in tags].count(i) > 1])
report('必須フィールド欠け', [(t.get("id"), k) for t in tags for k in ('id','type','detailLevel','category','ja','en','summary') if not t.get(k)])
report('カテゴリ参照切れ', [t['id'] for t in tags if t['category'] not in catids])
report('サブカテゴリ参照切れ', [t['id'] for t in tags if t.get('subcategory') and (t['category'], t['subcategory']) not in subids])
report('英語タグの非ASCII/空白', [t['id'] for t in tags if t['en'] != t['en'].strip() or any(ord(c) > 126 for c in t['en'])])
report('比較グループ 未定義参照', list({g for t in tags for g in t.get('comparisonGroups', [])} - compids))
report('比較グループ 未使用', list(compids - {g for t in tags for g in t.get('comparisonGroups', [])}))
report('比較メンバー参照切れ', [(c['id'], m['tagId']) for c in comps for m in c['members'] if m['tagId'] not in byid])
report('曖昧語の参照切れ', [(a['term'], t) for a in aliases for t in a['tagIds'] if t not in byid])
report('関連/相性/競合の参照切れ', [(t['id'], k, r) for t in tags for k in ('relatedIds','recommendedWith','conflictsWith') for r in t.get(k, []) if r not in byid])
report('レシピ選択肢の参照切れ', [(r['id'], o) for r in recipes for s in r['slots'] for o in s['options'] if o not in byid])
report('スウォッチ形式', [t['id'] for t in tags if 'swatch' in t and not ('type' in t['swatch'] and 'values' in t['swatch'])])

print(f'\n収録タグ数: {len(tags)} / 比較グループ: {len(comps)} / 曖昧語: {len(aliases)} / レシピ: {len(recipes)}')
print('問題なし ✅' if problems == 0 else f'要修正: {problems}件')
PY
```

現在の収録内容ではすべて `[OK]` になります。タグを足したあとにこのチェックが通ることを確認してから公開すると安全です。
