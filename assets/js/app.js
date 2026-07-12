/* app.js — 画面遷移・各ビューの制御 */
'use strict';

AITD.app = (() => {
  const U = AITD.utils;
  const ST = AITD.state;

  const VIEWS = ['search', 'category', 'recipe', 'favorites', 'selected'];
  let currentView = 'search';
  let currentCategory = null;
  let currentSub = 'all';

  /* ---------- 画面切替 ---------- */
  function show(view) {
    currentView = view;
    for (const v of VIEWS) {
      const sec = document.getElementById('view-' + v);
      const tab = document.getElementById('tab-' + v);
      const on = v === view;
      if (sec) sec.hidden = !on;
      if (tab) {
        tab.classList.toggle('active', on);
        tab.setAttribute('aria-selected', String(on));
      }
    }
    if (view === 'category') renderCategoryView();
    if (view === 'recipe') AITD.recipes.init();
    if (view === 'favorites') renderFavorites();
    if (view === 'selected') renderSelected();
    window.scrollTo({ top: 0 });
  }

  /* ---------- 検索 ---------- */
  function runSearch(q, { record = false } = {}) {
    const listEl = document.getElementById('search-results');
    const aliasEl = document.getElementById('alias-suggest');
    const statusEl = document.getElementById('search-status');
    aliasEl.textContent = '';

    if (!q.trim()) {
      renderSearchHome();
      statusEl.textContent = '';
      return;
    }

    const { results, aliasHits } = AITD.search.query(q);
    if (record && results.length) ST.pushHistory(q.trim());

    // 曖昧語の複数候補提示
    for (const a of aliasHits) {
      const box = U.el('div', { class: 'alias-box' });
      box.appendChild(U.el('p', { class: 'alias-note', text: '「' + a.term + '」' + a.note }));
      const chips = U.el('div', { class: 'chips' });
      for (const id of a.tagIds) {
        const t = ST.data.tagById.get(id);
        if (!t) continue;
        chips.appendChild(U.el('button', {
          class: 'chip', type: 'button', text: t.ja,
          onclick: () => showTagFocus(t.id),
        }));
      }
      box.appendChild(chips);
      aliasEl.appendChild(box);
    }

    AITD.render.renderTagList(
      listEl,
      results.map(r => r.tag),
      '見つかりませんでした。言い換え（例:「たれ目」「金 刺繍」）や、カテゴリからの閲覧も試してみてください。'
    );
    statusEl.textContent = results.length + '件見つかりました';
  }

  function renderSearchHome() {
    const listEl = document.getElementById('search-results');
    const aliasEl = document.getElementById('alias-suggest');
    aliasEl.textContent = '';
    listEl.textContent = '';

    // 検索履歴
    if (ST.user.history.length) {
      const h = U.el('div', { class: 'home-block' });
      const head = U.el('div', { class: 'home-head' });
      head.appendChild(U.el('h3', { text: '最近の検索' }));
      head.appendChild(U.el('button', {
        class: 'mini-btn ghost', type: 'button', text: '消去',
        onclick: () => { ST.clearHistory(); renderSearchHome(); },
      }));
      h.appendChild(head);
      const chips = U.el('div', { class: 'chips' });
      for (const q of ST.user.history) {
        chips.appendChild(U.el('button', {
          class: 'chip', type: 'button', text: q,
          onclick: () => {
            document.getElementById('search-input').value = q;
            runSearch(q, { record: false });
          },
        }));
      }
      h.appendChild(chips);
      listEl.appendChild(h);
    }

    // 最近見たタグ
    const recent = ST.user.recent.map(id => ST.data.tagById.get(id)).filter(Boolean);
    if (recent.length) {
      const h = U.el('div', { class: 'home-block' });
      h.appendChild(U.el('h3', { text: '最近見たタグ' }));
      const frag = document.createDocumentFragment();
      for (const t of recent.slice(0, 10)) frag.appendChild(AITD.render.tagCard(t));
      h.appendChild(frag);
      listEl.appendChild(h);
    }

    if (!ST.user.history.length && !recent.length) {
      listEl.appendChild(U.el('p', {
        class: 'empty',
        text: '日本語で検索できます。例:「眠そう」「金 刺繍」「アンニュイ」「ふわふわの袖」',
      }));
    }
  }

  /* ---------- タグへフォーカス（関連リンクから飛ぶ） ---------- */
  function showTagFocus(id) {
    const t = ST.data.tagById.get(id);
    if (!t) return;
    show('search');
    const input = document.getElementById('search-input');
    input.value = t.ja;
    const listEl = document.getElementById('search-results');
    document.getElementById('alias-suggest').textContent = '';
    AITD.render.renderTagList(listEl, [t]);
    // 詳細を自動展開
    const card = listEl.querySelector('.tag-card');
    if (card) AITD.render.toggleDetail(card, t);
    document.getElementById('search-status').textContent = t.ja + ' を表示しています';
  }

  /* ---------- カテゴリ ---------- */
  function renderCategoryView() {
    const catsEl = document.getElementById('category-pills');
    const subsEl = document.getElementById('subcategory-pills');
    const listEl = document.getElementById('category-results');
    catsEl.textContent = '';

    if (!currentCategory) currentCategory = ST.data.categories[0].id;

    for (const c of ST.data.categories) {
      catsEl.appendChild(U.el('button', {
        class: 'pill' + (c.id === currentCategory ? ' active' : ''),
        type: 'button',
        'aria-pressed': String(c.id === currentCategory),
        text: c.short,
        onclick: () => { currentCategory = c.id; currentSub = 'all'; renderCategoryView(); },
      }));
    }

    const cat = ST.data.categoryById.get(currentCategory);
    subsEl.textContent = '';
    const subs = [{ id: 'all', ja: 'すべて' }, ...(cat.subcategories || [])];
    for (const s of subs) {
      subsEl.appendChild(U.el('button', {
        class: 'pill small' + (s.id === currentSub ? ' active' : ''),
        type: 'button',
        'aria-pressed': String(s.id === currentSub),
        text: s.ja,
        onclick: () => { currentSub = s.id; renderCategoryView(); },
      }));
    }

    const tags = ST.data.tags.filter(t =>
      t.category === currentCategory &&
      (currentSub === 'all' || t.subcategory === currentSub));
    AITD.render.renderTagList(listEl, tags);
  }

  /* ---------- お気に入り ---------- */
  function renderFavorites() {
    const listEl = document.getElementById('favorites-list');
    const tags = ST.user.favorites.map(id => ST.data.tagById.get(id)).filter(Boolean);
    AITD.render.renderTagList(listEl, tags, 'お気に入りはまだありません。タグの★を押すとここに並びます。');
  }

  /* ---------- 選択中 ---------- */
  function renderSelected() {
    const listEl = document.getElementById('selected-list');
    const warnEl = document.getElementById('selected-warnings');
    listEl.textContent = '';
    warnEl.textContent = '';

    const tags = AITD.selection.selectedTags();
    if (!tags.length) {
      listEl.appendChild(U.el('p', { class: 'empty', text: 'タグの＋を押すとここに集まります。集めたタグはまとめてコピーできます。' }));
      return;
    }

    // 競合警告
    const warns = AITD.selection.conflicts();
    if (warns.length) {
      const wbox = U.el('div', { class: 'warn-box', role: 'alert' });
      wbox.appendChild(U.el('h4', { text: '⚠ 組み合わせ注意' }));
      for (const w of warns) wbox.appendChild(U.el('p', { text: w }));
      warnEl.appendChild(wbox);
    }

    for (const t of tags) {
      const row = U.el('div', { class: 'sel-row', dataset: { id: t.id } });
      const cat = ST.data.categoryById.get(t.category);
      if (cat) row.style.setProperty('--accent', cat.accent);

      const info = U.el('div', { class: 'sel-info' });
      info.appendChild(U.el('span', { class: 'sel-ja', text: t.ja }));
      info.appendChild(U.el('span', { class: 'sel-en', text: t.en }));
      row.appendChild(info);

      const ctl = U.el('div', { class: 'sel-ctl' });
      ctl.appendChild(U.el('button', {
        class: 'icon-btn', type: 'button', text: '↑', 'aria-label': t.ja + ' を上へ',
        onclick: () => { ST.moveSelection(t.id, -1); renderSelected(); },
      }));
      ctl.appendChild(U.el('button', {
        class: 'icon-btn', type: 'button', text: '↓', 'aria-label': t.ja + ' を下へ',
        onclick: () => { ST.moveSelection(t.id, 1); renderSelected(); },
      }));
      ctl.appendChild(U.el('button', {
        class: 'icon-btn danger', type: 'button', text: '✕', 'aria-label': t.ja + ' を外す',
        onclick: () => { ST.toggleSelect(t.id); renderSelected(); refreshBar(); },
      }));
      row.appendChild(ctl);
      listEl.appendChild(row);
    }

    // コピー形式
    const fmtBox = U.el('div', { class: 'fmt-box' });
    fmtBox.appendChild(U.el('h4', { text: 'コピー形式' }));
    const fmts = [
      ['en', '英語のみ'],
      ['enja', '日本語名付き'],
      ['bycat', 'カテゴリ別'],
      ['recipe', 'レシピ形式'],
    ];
    const chips = U.el('div', { class: 'chips' });
    for (const [k, label] of fmts) {
      chips.appendChild(U.el('button', {
        class: 'chip' + (ST.user.settings.copyFormat === k ? ' active' : ''),
        type: 'button',
        'aria-pressed': String(ST.user.settings.copyFormat === k),
        text: label,
        onclick: () => { ST.setSetting('copyFormat', k); renderSelected(); },
      }));
    }
    fmtBox.appendChild(chips);
    const pre = U.el('pre', { class: 'copy-preview', text: AITD.selection.format(ST.user.settings.copyFormat) });
    fmtBox.appendChild(pre);

    const actions = U.el('div', { class: 'recipe-actions' });
    actions.appendChild(U.el('button', {
      class: 'mini-btn', type: 'button', text: 'この形式でコピー',
      onclick: () => AITD.selection.copy(ST.user.settings.copyFormat),
    }));
    actions.appendChild(U.el('button', {
      class: 'mini-btn ghost', type: 'button', text: 'すべて外す',
      onclick: () => {
        if (!confirm('選択中のタグをすべて外しますか？')) return;
        ST.clearSelection();
        renderSelected();
        refreshBar();
      },
    }));
    fmtBox.appendChild(actions);
    listEl.appendChild(fmtBox);
  }

  /* ---------- 下部固定バー ---------- */
  function refreshBar() {
    const count = ST.user.selection.length;
    const bar = document.getElementById('selection-bar');
    document.getElementById('bar-count').textContent = count;
    bar.classList.toggle('has-items', count > 0);
    if (currentView === 'selected') renderSelected();
    if (currentView === 'favorites') renderFavorites();
  }

  /* ---------- 初期化 ---------- */
  async function init() {
    const loading = document.getElementById('loading');
    try {
      await ST.load();
    } catch (e) {
      loading.innerHTML = '';
      loading.appendChild(U.el('p', { class: 'load-error', text: 'データの読み込みに失敗しました。' }));
      loading.appendChild(U.el('p', { class: 'load-error-sub', text: 'file:// で直接開いている場合は動きません。ローカルサーバー（例: python3 -m http.server）経由か、GitHub Pagesでご利用ください。' }));
      return;
    }
    loading.remove();
    document.getElementById('app').hidden = false;

    // タブ
    for (const v of VIEWS) {
      document.getElementById('tab-' + v).addEventListener('click', () => show(v));
    }

    // 検索入力（ヘッダー固定・再描画対象外）
    const input = document.getElementById('search-input');
    const onInput = U.debounce(() => runSearch(input.value, { record: false }), 200);
    input.addEventListener('input', onInput);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runSearch(input.value, { record: true });
        input.blur();
      }
    });
    document.getElementById('search-clear').addEventListener('click', () => {
      input.value = '';
      renderSearchHome();
      input.focus();
    });

    // バーのコピー（前回形式で即コピー）
    document.getElementById('bar-copy').addEventListener('click', () =>
      AITD.selection.copy(ST.user.settings.copyFormat));
    document.getElementById('bar-open').addEventListener('click', () => show('selected'));

    if (!AITD.storage.isAvailable()) {
      U.toast('この環境では保存機能が使えません（閲覧・コピーは可能です）');
    }

    renderSearchHome();
    refreshBar();
    show('search');
  }

  return { init, show, refreshBar, showTagFocus };
})();

document.addEventListener('DOMContentLoaded', AITD.app.init);
