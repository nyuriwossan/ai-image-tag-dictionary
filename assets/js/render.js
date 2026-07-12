/* render.js — DOM描画。全再生成せず、リスト領域のみ入れ替える */
'use strict';

AITD.render = (() => {
  const U = AITD.utils;
  const ST = AITD.state;

  /* ---------- スウォッチ ---------- */
  function swatchEl(sw) {
    if (!sw) return null;
    const chip = U.el('span', { class: 'swatch', 'aria-hidden': 'true' });
    const vals = sw.values || [];
    if (sw.type === 'gradient' && vals.length >= 2) {
      chip.style.background = 'linear-gradient(135deg, ' + vals.join(', ') + ')';
    } else if (sw.type === 'palette' && vals.length >= 2) {
      const step = 100 / vals.length;
      const stops = vals.map((v, i) =>
        v + ' ' + (i * step) + '% ' + ((i + 1) * step) + '%').join(', ');
      chip.style.background = 'linear-gradient(90deg, ' + stops + ')';
    } else if (vals.length) {
      chip.style.background = vals[0];
    }
    return chip;
  }

  /* ---------- タグカード ---------- */
  function tagCard(tag, opts = {}) {
    const cat = ST.data.categoryById.get(tag.category);
    const card = U.el('article', {
      class: 'tag-card',
      dataset: { id: tag.id },
    });
    if (cat) card.style.setProperty('--accent', cat.accent);

    // ヘッダ行
    const head = U.el('div', { class: 'tag-head' });
    const names = U.el('button', {
      class: 'tag-names',
      type: 'button',
      'aria-expanded': 'false',
      onclick: () => toggleDetail(card, tag),
    });
    const jaRow = U.el('div', { class: 'tag-ja' });
    const sw = swatchEl(tag.swatch);
    if (sw) jaRow.appendChild(sw);
    jaRow.appendChild(U.el('span', { text: tag.ja }));
    if (tag.type === 'phrase') {
      jaRow.appendChild(U.el('span', { class: 'badge badge-phrase', text: 'フレーズ' }));
    }
    names.appendChild(jaRow);
    names.appendChild(U.el('div', { class: 'tag-en', text: tag.en }));
    head.appendChild(names);

    const actions = U.el('div', { class: 'tag-actions' });
    const favBtn = U.el('button', {
      class: 'icon-btn fav-btn' + (ST.isFavorite(tag.id) ? ' active' : ''),
      type: 'button',
      'aria-pressed': String(ST.isFavorite(tag.id)),
      'aria-label': tag.ja + ' をお気に入り',
      text: '★',
      onclick: (e) => {
        e.stopPropagation();
        const on = ST.toggleFavorite(tag.id);
        favBtn.classList.toggle('active', on);
        favBtn.setAttribute('aria-pressed', String(on));
        AITD.app.refreshBar();
      },
    });
    const selBtn = U.el('button', {
      class: 'icon-btn sel-btn' + (ST.isSelected(tag.id) ? ' active' : ''),
      type: 'button',
      'aria-pressed': String(ST.isSelected(tag.id)),
      'aria-label': tag.ja + ' を選択に追加',
      text: ST.isSelected(tag.id) ? '✓' : '＋',
      onclick: (e) => {
        e.stopPropagation();
        if (ST.toggleSelect(tag.id)) {
          const on = ST.isSelected(tag.id);
          selBtn.classList.toggle('active', on);
          selBtn.setAttribute('aria-pressed', String(on));
          selBtn.textContent = on ? '✓' : '＋';
          AITD.app.refreshBar();
        }
      },
    });
    actions.appendChild(favBtn);
    actions.appendChild(selBtn);
    head.appendChild(actions);
    card.appendChild(head);

    card.appendChild(U.el('p', { class: 'tag-summary', text: tag.summary || '' }));

    return card;
  }

  /* ---------- 詳細展開 ---------- */
  function toggleDetail(card, tag) {
    const existing = card.querySelector('.tag-detail');
    const btn = card.querySelector('.tag-names');
    if (existing) {
      existing.remove();
      btn.setAttribute('aria-expanded', 'false');
      return;
    }
    ST.touchRecent(tag.id);
    const box = U.el('div', { class: 'tag-detail' });

    // effect / notEffect
    if (tag.effect && tag.effect.length) {
      box.appendChild(kv('影響する', tag.effect.join('、')));
    }
    if (tag.notEffect && tag.notEffect.length) {
      box.appendChild(kv('影響しない', tag.notEffect.join('、')));
    }
    if (tag.cautions) box.appendChild(kv('注意', tag.cautions));

    // 比較グループ
    for (const gid of (tag.comparisonGroups || [])) {
      const g = ST.data.comparisonById.get(gid);
      if (g) box.appendChild(AITD.comparisons.block(g, tag.id));
    }

    // 関連・おすすめ・競合
    linkRow(box, '関連', tag.relatedIds);
    linkRow(box, '相性がいい', tag.recommendedWith);
    linkRow(box, '競合注意', tag.conflictsWith, true);

    // コピー
    const copyBtn = U.el('button', {
      class: 'mini-btn',
      type: 'button',
      text: 'このタグだけコピー',
      onclick: async () => {
        const ok = await U.copyText(tag.en);
        U.toast(ok ? '「' + tag.en + '」をコピーしました' : 'コピーに失敗しました');
      },
    });
    box.appendChild(U.el('div', { class: 'detail-actions' }, copyBtn));

    card.appendChild(box);
    btn.setAttribute('aria-expanded', 'true');
  }

  function kv(label, value) {
    return U.el('p', { class: 'kv' }, [
      U.el('span', { class: 'kv-label', text: label }),
      U.el('span', { text: value }),
    ]);
  }

  function linkRow(box, label, ids, danger) {
    if (!ids || !ids.length) return;
    const row = U.el('div', { class: 'link-row' + (danger ? ' danger' : '') });
    row.appendChild(U.el('span', { class: 'kv-label', text: label }));
    for (const id of ids) {
      const t = ST.data.tagById.get(id);
      if (!t) continue;
      row.appendChild(U.el('button', {
        class: 'chip-link',
        type: 'button',
        text: t.ja,
        onclick: () => AITD.app.showTagFocus(t.id),
      }));
    }
    box.appendChild(row);
  }

  /* ---------- リスト描画 ---------- */
  function renderTagList(container, tags, emptyMsg) {
    container.textContent = '';
    if (!tags.length) {
      container.appendChild(U.el('p', { class: 'empty', text: emptyMsg || '該当するタグがありません' }));
      return;
    }
    const frag = document.createDocumentFragment();
    for (const t of tags) frag.appendChild(tagCard(t));
    container.appendChild(frag);
  }

  return { tagCard, renderTagList, swatchEl, toggleDetail };
})();
