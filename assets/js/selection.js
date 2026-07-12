/* selection.js — 選択中タグの整形とコピー */
'use strict';

AITD.selection = (() => {
  const ST = AITD.state;

  function selectedTags() {
    return ST.user.selection
      .map(id => ST.data.tagById.get(id))
      .filter(Boolean);
  }

  /** コピー形式: en / enja / bycat / recipe */
  function format(kind) {
    const tags = selectedTags();
    if (!tags.length) return '';
    switch (kind) {
      case 'enja':
        return tags.map(t => t.en + '  # ' + t.ja).join('\n');
      case 'bycat': {
        const byCat = new Map();
        for (const t of tags) {
          if (!byCat.has(t.category)) byCat.set(t.category, []);
          byCat.get(t.category).push(t.en);
        }
        const lines = [];
        for (const [cid, ens] of byCat) {
          const cat = ST.data.categoryById.get(cid);
          lines.push('# ' + (cat ? cat.ja : cid));
          lines.push(ens.join(', '));
        }
        return lines.join('\n');
      }
      case 'recipe': {
        return tags.map(t => '- ' + t.ja + ' → ' + t.en).join('\n');
      }
      case 'en':
      default:
        return tags.map(t => t.en).join(', ');
    }
  }

  async function copy(kind) {
    const text = format(kind);
    if (!text) { AITD.utils.toast('選択中のタグがありません'); return; }
    const ok = await AITD.utils.copyText(text);
    AITD.utils.toast(ok ? 'コピーしました' : 'コピーに失敗しました。長押しで選択してください');
    if (kind) ST.setSetting('copyFormat', kind);
  }

  /** 選択中タグ同士の競合検出（conflictsWith + レシピconflicts） */
  function conflicts() {
    const tags = selectedTags();
    const idset = new Set(tags.map(t => t.id));
    const warns = [];
    const seen = new Set();
    for (const t of tags) {
      for (const c of (t.conflictsWith || [])) {
        if (idset.has(c)) {
          const key = [t.id, c].sort().join('|');
          if (seen.has(key)) continue;
          seen.add(key);
          const other = ST.data.tagById.get(c);
          warns.push(t.ja + ' と ' + (other ? other.ja : c) + ' は相性が悪い可能性があります');
        }
      }
    }
    for (const r of ST.data.recipes) {
      for (const cf of (r.conflicts || [])) {
        if (cf.ids.every(id => idset.has(id))) {
          const key = cf.ids.slice().sort().join('|');
          if (seen.has(key)) continue;
          seen.add(key);
          warns.push(cf.warn);
        }
      }
    }
    return warns;
  }

  return { selectedTags, format, copy, conflicts };
})();
