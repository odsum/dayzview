// icons.js — one small, consistent icon set (24px grid, 2px rounded strokes) plus the emoji → icon swap
// used by the game cards. Icons inherit `currentColor`, so theme.js colours them like text.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const NS = 'http://www.w3.org/2000/svg';

  // Path data only. A path with class "f" is filled instead of stroked.
  const ICONS = {
    mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z"/><path d="M19 11a7 7 0 0 1-14 0M12 18v3"/>',
    'mic-off': '<path d="M15 9.3V6a3 3 0 0 0-5.9-.8M9 9v3a3 3 0 0 0 4.6 2.5"/><path d="M19 11a7 7 0 0 1-1 3.6M5 11a7 7 0 0 0 11.2 5.6M12 18v3M3 3l18 18"/>',
    'volume-2': '<path d="M4 9.5v5h4l5 4v-13l-5 4H4z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
    'volume-x': '<path d="M4 9.5v5h4l5 4v-13l-5 4H4z"/><path d="M17 9.5l4.5 5M21.5 9.5l-4.5 5"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    'eye-off': '<path d="M9.9 5.7A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.3M6.4 7.4C3.9 9.2 2.5 12 2.5 12S6 18.5 12 18.5c1.5 0 2.8-.4 4-.9M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18"/>',
    ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
    message: '<path d="M20.5 12a8 8 0 0 1-11.7 7.1L3.5 20.5l1.4-4.8A8 8 0 1 1 20.5 12z"/>',
    video: '<rect x="2.5" y="6" width="13" height="12" rx="3"/><path d="M15.5 10.5l6-3.5v10l-6-3.5"/>',
    'video-off': '<path d="M15.5 14.5V9a3 3 0 0 0-3-3H8M4.2 6.2A3 3 0 0 0 2.5 9v6a3 3 0 0 0 3 3h7a3 3 0 0 0 2.7-1.7"/><path d="M15.5 10.5l6-3.5v10l-3.6-2.1M3 3l18 18"/>',
    screen: '<rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8 20h8M12 16.5V20"/>',
    folder: '<path d="M3 6.5a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    'arrow-up': '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    'arrow-left': '<path d="M19 12H5M11.5 5.5L5 12l6.5 6.5"/>',
    play: '<path class="f" d="M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/>',
    stop: '<rect class="f" x="6" y="6" width="12" height="12" rx="2.5"/>',
    queue: '<path d="M3.5 6h12M3.5 11h12M3.5 16h6"/><path class="f" d="M15.5 14.2v6.6a.6.6 0 0 0 .9.5l5.2-3.3a.6.6 0 0 0 0-1l-5.2-3.3a.6.6 0 0 0-.9.5z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v3.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 4 17.5v-9A2.5 2.5 0 0 1 6.5 6H10"/>',
    'log-in': '<path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="M10 8l4 4-4 4M14 12H4"/>',
    'log-out': '<path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10"/><path d="M16 8l4 4-4 4M20 12H10"/>',
    flame: '<path d="M12 3c.6 3.3 5.5 5.4 5.5 10.3a5.5 5.5 0 0 1-11 0c0-2.2 1-3.7 2.2-4.8.2 1.3.9 2.3 2 2.7-.5-3 .1-5.6 1.3-8.2z"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M15.8 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.4H11a1.8 1.8 0 0 0 0 3.6h2a1.8 1.8 0 0 1 0 3.6H9.4M12 7v2.4M12 16.6V19"/>',
    flask: '<path d="M9.5 3.5h5M10.5 3.5v5.2L5 18.2A2 2 0 0 0 6.7 21h10.6a2 2 0 0 0 1.7-2.8l-5.5-9.5V3.5"/><path d="M7.8 15h8.4"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    zap: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
    music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9z"/><path d="M10 21h4"/>',
    hunt: '<path d="M14 4l6 2-2 6-4-2-4 4-3-3 4-4z"/><path d="M7 14l-3 3 3 3 3-3"/>',
    rob: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/><path d="M9 9h6v6H9z"/>',
  };

  const cache = new Map();
  const build = (name) => {
    const body = ICONS[name];
    if (!body) return null;
    const doc = new DOMParser().parseFromString(
      `<svg xmlns="${NS}" viewBox="0 0 24 24" focusable="false" aria-hidden="true">${body}</svg>`, 'image/svg+xml');
    return document.importNode(doc.documentElement, true);
  };

  ctx.icon = (name, cls = '') => {
    let proto = cache.get(name);
    if (!proto) { proto = build(name) || build('x'); cache.set(name, proto); }
    const svg = proto.cloneNode(true);
    svg.setAttribute('class', cls ? `icon ${cls}` : 'icon');
    return svg;
  };
  ctx.setLabel = (button, label) => { button.title = label; button.setAttribute('aria-label', label); };
  // Swap a button's icon only when it changed, so a sync loop never rebuilds the SVG.
  ctx.setIcon = (button, name) => {
    if (button.dataset.icon === name) return;
    button.dataset.icon = name;
    const svg = ctx.icon(name);
    const old = button.querySelector(':scope > svg.icon');   // leave any label next to the icon alone
    if (old) old.replaceWith(svg); else button.prepend(svg);
  };
  ctx.iconButton = (name, label, cls = '') => {
    const b = ctx.el('button', cls);
    b.type = 'button';
    ctx.setLabel(b, label);
    ctx.setIcon(b, name);
    return b;
  };

  // The game bot writes emoji; the cards show the matching icon instead (anything unknown stays as written).
  const EMOJI = { '🪙': 'coin', '🧪': 'flask', '🔥': 'flame', '⚡': 'zap', '🌟': 'star', '🎉': 'star', '🔫': 'target' };
  const EMOJI_RE = new RegExp(`(${Object.keys(EMOJI).join('|')})\\uFE0F?`, 'gu');
  ctx.rich = (text) => {
    const out = document.createDocumentFragment();
    const s = String(text ?? '');
    let last = 0;
    for (const m of s.matchAll(EMOJI_RE)) {
      if (m.index > last) out.append(s.slice(last, m.index));
      out.append(ctx.icon(EMOJI[m[1]], 'inline'));
      last = m.index + m[0].length;
    }
    if (last < s.length) out.append(s.slice(last));
    return out;
  };

  ctx.onCleanup(() => cache.clear());
})();
