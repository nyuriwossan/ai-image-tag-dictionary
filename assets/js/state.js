/* state.js — データロードと状態の一元管理 */
'use strict';

AITD.state = (() => {
  const S = AITD.storage;

  const data = {
    tags: [],            // 全タグ（フラット）
    tagById: new Map(),
    categories: [],
    categoryById: new Map(),
    comparisons: [],
    comparisonById: new Map(),
    aliases: [],
    recipes: [],
    recipeById: new Map(),
    loaded: false,
    loadError: null,
  };

  // ユーザー状態
  const user = {
    favorites: S.get('favorites', []),     // tagId[]
    recent: S.get('recent', []),           // tagId[]（最近見た）
    selection: S.get('selection', []),     // tagId[]（順序が意味を持つ）
    history: S.get('history', []),         // 検索語 string[]
    savedRecipes: S.get('recipes', []),    // {id, name, recipeId, choices, createdAt}[]
    settings: S.get('settings', { copyFormat: 'en' }),
  };

  async function fetchJSON(path) {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(path + ' の読み込みに失敗しました (' + res.status + ')');
    return res.json();
  }

  async function load() {
    try {
      const manifest = await fetchJSON('data/manifest.json');

      const [cats, comps, aliases, ...rest] = await Promise.all([
        fetchJSON(manifest.categoriesFile),
        fetchJSON(manifest.comparisonsFile),
        fetchJSON(manifest.aliasesFile),
        ...manifest.tagFiles.map(fetchJSON),
        ...manifest.recipeFiles.map(fetchJSON),
      ]);

      const tagFileCount = manifest.tagFiles.length;
      const tagBundles = rest.slice(0, tagFileCount);
      const recipeBundles = rest.slice(tagFileCount);

      data.categories = cats.categories;
      data.categories.forEach(c => data.categoryById.set(c.id, c));

      for (const bundle of tagBundles) {
        for (const t of bundle.tags) {
          data.tags.push(t);
          data.tagById.set(t.id, t);
        }
      }

      data.comparisons = comps.comparisons;
      data.comparisons.forEach(g => data.comparisonById.set(g.id, g));

      data.aliases = aliases.aliases;

      data.recipes = recipeBundles;
      data.recipes.forEach(r => data.recipeById.set(r.id, r));

      // 検索用に正規化済み索引を前計算
      const N = AITD.utils.normalize;
      for (const t of data.tags) {
        t._n = {
          ja: N(t.ja),
          en: N(t.en),
          summary: N(t.summary || ''),
          aliases: (t.aliases || []).map(N),
          searchTerms: (t.searchTerms || []).map(N),
        };
      }
      for (const a of data.aliases) {
        a._n = N(a.term);
      }

      data.loaded = true;
    } catch (e) {
      data.loadError = e;
      throw e;
    }
  }

  /* --- お気に入り --- */
  function isFavorite(id) { return user.favorites.includes(id); }
  function toggleFavorite(id) {
    if (isFavorite(id)) user.favorites = user.favorites.filter(x => x !== id);
    else user.favorites.unshift(id);
    S.set('favorites', user.favorites);
    return isFavorite(id);
  }

  /* --- 選択（プロンプト構築用） --- */
  function isSelected(id) { return user.selection.includes(id); }
  function toggleSelect(id) {
    if (isSelected(id)) {
      user.selection = user.selection.filter(x => x !== id);
    } else {
      if (user.selection.length >= S.LIMITS.selection) {
        AITD.utils.toast('選択は' + S.LIMITS.selection + '個までです');
        return false;
      }
      user.selection.push(id);
    }
    S.set('selection', user.selection);
    return true;
  }
  function clearSelection() {
    user.selection = [];
    S.set('selection', user.selection);
  }
  function moveSelection(id, dir) {
    const i = user.selection.indexOf(id);
    if (i < 0) return;
    const j = i + dir;
    if (j < 0 || j >= user.selection.length) return;
    [user.selection[i], user.selection[j]] = [user.selection[j], user.selection[i]];
    S.set('selection', user.selection);
  }
  function setSelection(ids) {
    user.selection = ids.slice(0, S.LIMITS.selection);
    S.set('selection', user.selection);
  }

  /* --- 最近見た・検索履歴 --- */
  function touchRecent(id) { user.recent = S.pushCapped('recent', id, 'recent'); }
  function pushHistory(q) {
    if (!q) return;
    user.history = S.pushCapped('history', q, 'history');
  }
  function clearHistory() { user.history = []; S.set('history', user.history); }

  /* --- 保存レシピ --- */
  function saveRecipe(entry) {
    user.savedRecipes.unshift(entry);
    user.savedRecipes = user.savedRecipes.slice(0, S.LIMITS.recipes);
    S.set('recipes', user.savedRecipes);
  }
  function deleteRecipe(id) {
    user.savedRecipes = user.savedRecipes.filter(r => r.id !== id);
    S.set('recipes', user.savedRecipes);
  }

  /* --- 設定 --- */
  function setSetting(key, value) {
    user.settings[key] = value;
    S.set('settings', user.settings);
  }

  return {
    data, user, load,
    isFavorite, toggleFavorite,
    isSelected, toggleSelect, clearSelection, moveSelection, setSelection,
    touchRecent, pushHistory, clearHistory,
    saveRecipe, deleteRecipe, setSetting,
  };
})();
