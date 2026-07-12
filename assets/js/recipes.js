/* recipes.js — レシピ（衣装・ポーズ・背景）のスロット選択UI */
'use strict';

AITD.recipes = (() => {
  const U = AITD.utils;
  const ST = AITD.state;

  // { recipeId: { slotId: [tagId,...] } }
  const choices = {};
  let activeRecipeId = null;

  function ensure(recipeId) {
    if (!choices[recipeId]) choices[recipeId] = {};
    return choices[recipeId];
  }

  function pick(recipeId, slot, tagId) {
    const c = ensure(recipeId);
    const cur = c[slot.id] || [];
    if (slot.multiple) {
      if (cur.includes(tagId)) {
        c[slot.id] = cur.filter(x => x !== tagId);
      } else {
        if (slot.max && cur.length >= slot.max) {
          U.toast('このスロットは' + slot.max + '個までです');
          return;
        }
        c[slot.id] = [...cur, tagId];
      }
    } else {
      c[slot.id] = cur.includes(tagId) ? [] : [tagId];
    }
    renderPanel(recipeId);
  }

  function chosenIds(recipeId) {
    const c = ensure(recipeId);
    const out = [];
    const recipe = ST.data.recipeById.get(recipeId);
    if (!recipe) return out;
    for (const slot of recipe.slots) {
      for (const id of (c[slot.id] || [])) out.push(id);
    }
    return out;
  }

  function conflictWarnings(recipeId) {
    const recipe = ST.data.recipeById.get(recipeId);
    const idset = new Set(chosenIds(recipeId));
    const warns = [];
    for (const cf of (recipe.conflicts || [])) {
      if (cf.ids.every(id => idset.has(id))) warns.push(cf.warn);
    }
    // タグ自身のconflictsWithも見る
    for (const id of idset) {
      const t = ST.data.tagById.get(id);
      for (const c of (t?.conflictsWith || [])) {
        if (idset.has(c) && id < c) {
          const other = ST.data.tagById.get(c);
          warns.push(t.ja + ' と ' + (other ? other.ja : c) + ' は競合の可能性があります');
        }
      }
    }
    return warns;
  }

  /* ---------- 描画 ---------- */
  function renderTabs(container) {
    container.textContent = '';
    for (const r of ST.data.recipes) {
      container.appendChild(U.el('button', {
        class: 'pill' + (r.id === activeRecipeId ? ' active' : ''),
        type: 'button',
        'aria-pressed': String(r.id === activeRecipeId),
        text: r.ja,
        onclick: () => { activeRecipeId = r.id; renderTabs(container); renderPanel(r.id); },
      }));
    }
  }

  function renderPanel(recipeId) {
    const panel = document.getElementById('recipe-panel');
    if (!panel) return;
    panel.textContent = '';
    const recipe = ST.data.recipeById.get(recipeId);
    if (!recipe) return;
    const c = ensure(recipeId);

    panel.appendChild(U.el('p', { class: 'recipe-desc', text: recipe.description }));

    for (const slot of recipe.slots) {
      const box = U.el('section', { class: 'slot' });
      const title = slot.ja + (slot.required ? '（必須）' : '');
      box.appendChild(U.el('h3', { text: title }));
      const chips = U.el('div', { class: 'chips', role: 'group', 'aria-label': slot.ja });
      for (const tagId of slot.options) {
        const t = ST.data.tagById.get(tagId);
        if (!t) continue;
        const on = (c[slot.id] || []).includes(tagId);
        chips.appendChild(U.el('button', {
          class: 'chip' + (on ? ' active' : ''),
          type: 'button',
          'aria-pressed': String(on),
          text: t.ja,
          onclick: () => pick(recipeId, slot, tagId),
        }));
      }
      box.appendChild(chips);
      panel.appendChild(box);
    }

    // 競合警告
    const warns = conflictWarnings(recipeId);
    if (warns.length) {
      const wbox = U.el('div', { class: 'warn-box', role: 'alert' });
      wbox.appendChild(U.el('h4', { text: '⚠ 組み合わせ注意' }));
      for (const w of warns) wbox.appendChild(U.el('p', { text: w }));
      panel.appendChild(wbox);
    }

    // プレビューと操作
    const ids = chosenIds(recipeId);
    const preview = ids.map(id => ST.data.tagById.get(id)?.en).filter(Boolean).join(', ');
    const pv = U.el('div', { class: 'recipe-preview' });
    pv.appendChild(U.el('h4', { text: 'プレビュー' }));
    pv.appendChild(U.el('p', { class: 'preview-text', text: preview || '（まだ何も選ばれていません）' }));

    const actions = U.el('div', { class: 'recipe-actions' });
    actions.appendChild(U.el('button', {
      class: 'mini-btn', type: 'button', text: 'コピー',
      onclick: async () => {
        if (!preview) { U.toast('タグを選んでください'); return; }
        const ok = await U.copyText(preview);
        U.toast(ok ? 'コピーしました' : 'コピーに失敗しました');
      },
    }));
    actions.appendChild(U.el('button', {
      class: 'mini-btn', type: 'button', text: '選択中に追加',
      onclick: () => {
        if (!ids.length) { U.toast('タグを選んでください'); return; }
        let added = 0;
        for (const id of ids) {
          if (!ST.isSelected(id) && ST.toggleSelect(id)) added++;
        }
        U.toast(added + '個を選択に追加しました');
        AITD.app.refreshBar();
      },
    }));
    actions.appendChild(U.el('button', {
      class: 'mini-btn', type: 'button', text: 'レシピ保存',
      onclick: () => {
        if (!ids.length) { U.toast('タグを選んでください'); return; }
        const name = prompt('レシピの名前', recipe.ja + ' ' + new Date().toLocaleDateString('ja-JP'));
        if (name == null) return;
        ST.saveRecipe({
          id: 'r' + Date.now(),
          name: name || recipe.ja,
          recipeId,
          choices: JSON.parse(JSON.stringify(c)),
          createdAt: new Date().toISOString(),
        });
        U.toast('保存しました');
        renderSaved();
      },
    }));
    actions.appendChild(U.el('button', {
      class: 'mini-btn ghost', type: 'button', text: 'リセット',
      onclick: () => { choices[recipeId] = {}; renderPanel(recipeId); },
    }));
    pv.appendChild(actions);
    panel.appendChild(pv);

    renderSaved();
  }

  function renderSaved() {
    const box = document.getElementById('saved-recipes');
    if (!box) return;
    box.textContent = '';
    const list = ST.user.savedRecipes;
    if (!list.length) return;
    box.appendChild(U.el('h3', { text: '保存済みレシピ' }));
    for (const r of list) {
      const row = U.el('div', { class: 'saved-row' });
      row.appendChild(U.el('span', { class: 'saved-name', text: r.name }));
      row.appendChild(U.el('button', {
        class: 'mini-btn', type: 'button', text: '読み込む',
        onclick: () => {
          activeRecipeId = r.recipeId;
          choices[r.recipeId] = JSON.parse(JSON.stringify(r.choices));
          renderTabs(document.getElementById('recipe-tabs'));
          renderPanel(r.recipeId);
          U.toast('読み込みました');
        },
      }));
      row.appendChild(U.el('button', {
        class: 'mini-btn ghost', type: 'button', text: '削除',
        'aria-label': r.name + ' を削除',
        onclick: () => {
          if (!confirm('「' + r.name + '」を削除しますか？')) return;
          ST.deleteRecipe(r.id);
          renderSaved();
        },
      }));
      box.appendChild(row);
    }
  }

  function init() {
    if (!activeRecipeId && ST.data.recipes.length) {
      activeRecipeId = ST.data.recipes[0].id;
    }
    renderTabs(document.getElementById('recipe-tabs'));
    renderPanel(activeRecipeId);
  }

  return { init };
})();
