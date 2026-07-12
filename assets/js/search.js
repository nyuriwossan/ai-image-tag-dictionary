/* search.js — 正規化AND検索・7段階ランキング・曖昧語の複数候補提示 */
'use strict';

AITD.search = (() => {
  const U = AITD.utils;

  /**
   * ランク（小さいほど上位）
   * 1: 日本語名 完全一致
   * 2: 英語タグ 完全一致
   * 3: 別名(aliases) 完全一致
   * 4: 日本語名/英語 前方一致
   * 5: 日本語名/英語/別名 部分一致
   * 6: searchTerms 一致（部分含む）
   * 7: summary 部分一致
   */
  function rankToken(tag, tok) {
    const n = tag._n;
    if (n.ja === tok) return 1;
    if (n.en === tok) return 2;
    if (n.aliases.includes(tok)) return 3;
    if (n.ja.startsWith(tok) || n.en.startsWith(tok)) return 4;
    if (n.ja.includes(tok) || n.en.includes(tok) || n.aliases.some(a => a.includes(tok))) return 5;
    if (n.searchTerms.some(s => s === tok || s.includes(tok))) return 6;
    if (n.summary.includes(tok)) return 7;
    return 0; // 不一致
  }

  /**
   * クエリで検索。空白区切りAND。
   * 戻り値: { results: [{tag, rank}], aliasHits: [aliasEntry] }
   */
  function query(q) {
    const tokens = U.tokenize(q);
    if (!tokens.length) return { results: [], aliasHits: [] };

    const results = [];
    for (const tag of AITD.state.data.tags) {
      let worst = 0;
      let ok = true;
      for (const tok of tokens) {
        const r = rankToken(tag, tok);
        if (r === 0) { ok = false; break; }
        worst = Math.max(worst, r);
      }
      if (ok) results.push({ tag, rank: worst });
    }
    results.sort((a, b) =>
      a.rank - b.rank || a.tag.ja.localeCompare(b.tag.ja, 'ja'));

    // 曖昧語（アンニュイ等）: クエリ全体または各トークンがalias termに一致
    const nq = U.normalize(q);
    const aliasHits = AITD.state.data.aliases.filter(a =>
      a._n === nq || tokens.includes(a._n));

    return { results, aliasHits };
  }

  return { query };
})();
