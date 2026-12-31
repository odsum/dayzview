// icons.js — one small, consistent icon set (24px grid, 2px rounded strokes). Icons inherit `currentColor`, so theme.js colours them like text.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const NS = 'http://www.w3.org/2000/svg';

  // Path data only. A path with class "f" is filled instead of stroked.
  const ICONS = {
    shield: '<path d="M12 3 4.5 6.5V12c0 4.2 3 7.3 7.5 9 4.5-1.7 7.5-4.8 7.5-9V6.5z"/><path d="M12 8v4m0 3h.01"/>',
    'shield-check': '<path d="M12 3 4.5 6.5V12c0 4.2 3 7.3 7.5 9 4.5-1.7 7.5-4.8 7.5-9V6.5z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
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
    fight: '<path d="m5 4 15 15m-1-15L4 19M3 3l5 1-4 4zM21 3l-5 1 4 4zM3 16l5 5M16 21l5-5"/>',
    'arrow-down': '<path d="M12 5v14m-6.5-6.5L12 19l6.5-6.5"/>',
    'arrow-up': '<path d="M12 19V5M5.5 11.5L12 5l6.5 6.5"/>',
    'arrow-left': '<path d="M19 12H5M11.5 5.5L5 12l6.5 6.5"/>',
    play: '<path class="f" d="M8 5.5v13a1 1 0 0 0 1.5.9l10.5-6.5a1 1 0 0 0 0-1.8L9.5 4.6A1 1 0 0 0 8 5.5z"/>',
    stop: '<rect class="f" x="6" y="6" width="12" height="12" rx="2.5"/>',
    queue: '<path d="M3.5 6h12M3.5 11h12M3.5 16h6"/><path class="f" d="M15.5 14.2v6.6a.6.6 0 0 0 .9.5l5.2-3.3a.6.6 0 0 0 0-1l-5.2-3.3a.6.6 0 0 0-.9.5z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    'chevron-left': '<path d="M14.5 6l-6 6 6 6"/>',
    'chevron-down': '<path d="M6 9.5l6 6 6-6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v3.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 4 17.5v-9A2.5 2.5 0 0 1 6.5 6H10"/>',
    'log-in': '<path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14"/><path d="M10 8l4 4-4 4M14 12H4"/>',
    'log-out': '<path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10"/><path d="M16 8l4 4-4 4M20 12H10"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c2 3 6 3 8 0M8.5 9h.01M15.5 9h.01"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-6 5 6"/>',
    send: '<path d="m3 3 18 9-18 9 4-9zM7 12h14"/>',
    heart: '<path d="M12 20S3 14.5 3 8.5a4.5 4.5 0 0 1 9-1 4.5 4.5 0 0 1 9 1c0 6-9 11.5-9 11.5z"/>',
    flame: '<path d="M12 3c.6 3.3 5.5 5.4 5.5 10.3a5.5 5.5 0 0 1-11 0c0-2.2 1-3.7 2.2-4.8.2 1.3.9 2.3 2 2.7-.5-3 .1-5.6 1.3-8.2z"/>',
    users: '<circle cx="9" cy="8.5" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M15.8 5.2a3.5 3.5 0 0 1 0 6.6M18.5 14.5a6.5 6.5 0 0 1 3 5.5"/>',
    coin: '<circle cx="12" cy="12" r="8.5"/><path d="M14.6 9.4H11a1.8 1.8 0 0 0 0 3.6h2a1.8 1.8 0 0 1 0 3.6H9.4M12 7v2.4M12 16.6V19"/>',
    flask: '<path d="M9.5 3.5h5M10.5 3.5v5.2L5 18.2A2 2 0 0 0 6.7 21h10.6a2 2 0 0 0 1.7-2.8l-5.5-9.5V3.5"/><path d="M7.8 15h8.4"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
    zap: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>',
    music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
    'map-pin': '<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.5"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/>',
    city: '<path d="M3 21V10h6v11M9 21V4h7v17M16 21v-8h5v8M2 21h20M12 8h1M12 12h1M12 16h1"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
    bag: '<path d="M5 8h14l1 13H4zM9 10V6.5a3 3 0 0 1 6 0V10"/>',
    bank: '<path d="M3 9.5L12 4l9 5.5zM5 10v8M10 10v8M14 10v8M19 10v8M3 20.5h18"/>',
    briefcase: '<rect x="3" y="7.5" width="18" height="12.5" rx="2"/><path d="M9 7.5V5.5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5.5v2M3 13h18"/>',
    badge: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8-7.5 9.5-4.300-1.5-7.500-4.900-7.500-9.500V6z"/><path d="M12 8.500l1.100 2.300 2.500.300-1.800 1.700.500 2.500-2.300-1.200-2.300 1.200.500-2.500-1.800-1.700 2.500-.300z"/>',
    inbox: '<path d="M3 13l3.5-8h11L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M3 13h6l1 3h4l1-3h6"/>',
    'bell-off': '<path d="M9 3.8a6 6 0 0 1 9 5.2c0 2.1.3 3.8 1 5M6 7a6 6 0 0 0 0 2c0 7-3 7-3 8h14M10 21h4M3 3l18 18"/>',
    newspaper: '<rect x="3.5" y="4" width="17" height="16" rx="2"/><path d="M7 8h10M7 12h3m4 0h3M7 16h3m4 0h3"/>',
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

  ctx.onCleanup(() => cache.clear());
})();
