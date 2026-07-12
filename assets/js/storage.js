/* storage.js — localStorage抽象化。使えない環境でもメモリで動き続ける */
'use strict';

AITD.storage = (() => {
  const PREFIX = 'aitd_v1_';
  const LIMITS = { recent: 30, history: 20, recipes: 30, selection: 100 };

  let available = false;
  try {
    const k = PREFIX + '__test';
    localStorage.setItem(k, '1');
    localStorage.removeItem(k);
    available = true;
  } catch (_) { available = false; }

  const mem = new Map();

  function get(key, fallback) {
    try {
      const raw = available ? localStorage.getItem(PREFIX + key) : mem.get(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (_) { return fallback; }
  }

  function set(key, value) {
    try {
      const raw = JSON.stringify(value);
      if (available) localStorage.setItem(PREFIX + key, raw);
      else mem.set(key, raw);
      return true;
    } catch (_) { return false; }
  }

  function remove(key) {
    try {
      if (available) localStorage.removeItem(PREFIX + key);
      else mem.delete(key);
    } catch (_) { /* noop */ }
  }

  /** 配列に先頭追加して上限で切る（重複は前に出す） */
  function pushCapped(key, item, limitName) {
    const list = get(key, []);
    const filtered = list.filter(x => x !== item);
    filtered.unshift(item);
    const capped = filtered.slice(0, LIMITS[limitName] ?? 50);
    set(key, capped);
    return capped;
  }

  return { get, set, remove, pushCapped, LIMITS, isAvailable: () => available };
})();
