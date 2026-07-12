/* comparisons.js — 比較グループの表示 */
'use strict';

AITD.comparisons = (() => {
  const U = AITD.utils;
  const ST = AITD.state;

  function block(group, currentId) {
    const box = U.el('div', { class: 'comparison' });
    box.appendChild(U.el('h4', { text: '比較: ' + group.ja }));
    box.appendChild(U.el('p', { class: 'comp-axis', text: '軸: ' + group.axis }));
    const list = U.el('ul', { class: 'comp-list' });
    for (const m of group.members) {
      const t = ST.data.tagById.get(m.tagId);
      if (!t) continue;
      const li = U.el('li', { class: m.tagId === currentId ? 'current' : '' });
      const btn = U.el('button', {
        class: 'comp-name',
        type: 'button',
        text: t.ja + ' (' + t.en + ')',
        onclick: () => AITD.app.showTagFocus(t.id),
      });
      li.appendChild(btn);
      li.appendChild(U.el('span', { class: 'comp-note', text: m.note }));
      list.appendChild(li);
    }
    box.appendChild(list);
    if (group.tips) box.appendChild(U.el('p', { class: 'comp-tips', text: group.tips }));
    return box;
  }


  return { block };
})();
