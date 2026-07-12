/* utils.js — 正規化・エスケープ・小物 */
'use strict';

const AITD = window.AITD = window.AITD || {};

AITD.utils = (() => {

  /** HTMLエスケープ（テキスト挿入は原則textContentだが、テンプレート組み立て用に用意） */
  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  const HW_KANA = 'ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ';
  const FW_KANA = 'ヲァィゥェォャュョッーアイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワン';
  const DAKUTEN_MAP = { 'カ':'ガ','キ':'ギ','ク':'グ','ケ':'ゲ','コ':'ゴ','サ':'ザ','シ':'ジ','ス':'ズ','セ':'ゼ','ソ':'ゾ','タ':'ダ','チ':'ヂ','ツ':'ヅ','テ':'デ','ト':'ド','ハ':'バ','ヒ':'ビ','フ':'ブ','ヘ':'ベ','ホ':'ボ','ウ':'ヴ' };
  const HANDAKU_MAP = { 'ハ':'パ','ヒ':'ピ','フ':'プ','ヘ':'ペ','ホ':'ポ' };

  /** 半角カタカナ→全角カタカナ（濁点・半濁点合成） */
  function hwKanaToFw(s) {
    let out = '';
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      const idx = HW_KANA.indexOf(ch);
      if (idx < 0) { out += ch; continue; }
      let fw = FW_KANA[idx];
      const next = s[i + 1];
      if (next === 'ﾞ' && DAKUTEN_MAP[fw]) { fw = DAKUTEN_MAP[fw]; i++; }
      else if (next === 'ﾟ' && HANDAKU_MAP[fw]) { fw = HANDAKU_MAP[fw]; i++; }
      out += fw;
    }
    return out;
  }

  /** カタカナ→ひらがな */
  function kataToHira(s) {
    return s.replace(/[\u30A1-\u30F6]/g, ch =>
      String.fromCharCode(ch.charCodeAt(0) - 0x60));
  }

  /** 検索用正規化: 小文字化・全角英数→半角・全角スペース→半角・カナ→かな・前後trim */
  function normalize(s) {
    if (!s) return '';
    let t = String(s).toLowerCase();
    // 全角英数記号 → 半角
    t = t.replace(/[\uFF01-\uFF5E]/g, ch =>
      String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
    t = t.replace(/\u3000/g, ' ');
    t = kataToHira(t);
    // 長音・中点などの表記ゆれを軽く吸収
    t = t.replace(/[・･]/g, '');
    return t.trim();
  }

  /** 空白区切りでトークン化（連続空白対応） */
  function tokenize(s) {
    return normalize(s).split(/\s+/).filter(Boolean);
  }

  /** el(tag, attrs, children) — createElementの薄いラッパー */
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = v;
        else if (k === 'dataset') Object.assign(node.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
        else node.setAttribute(k, v);
      }
    }
    if (children) {
      for (const c of [].concat(children)) {
        if (c == null) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  /** デバウンス */
  function debounce(fn, ms) {
    let id;
    return (...args) => { clearTimeout(id); id = setTimeout(() => fn(...args), ms); };
  }

  /** クリップボードコピー（フォールバック付き） */
  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) { /* fall through */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (_) {
      return false;
    }
  }

  /** トースト表示（aria-live領域に出す） */
  let toastTimer = null;
  function toast(msg) {
    const box = document.getElementById('toast');
    if (!box) return;
    box.textContent = msg;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 2200);
  }

  return { esc, normalize, tokenize, el, debounce, copyText, toast, kataToHira };
})();
