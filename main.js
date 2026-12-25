// main.js — assembles the page and runs the one scheduler. Loaded last; every other file only defines things.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { el } = ctx;

  let rosterDirty = false;
  ctx.subscribe('roster', () => { rosterDirty = true; });

  function mount() {
    if (ctx.destroyed || ctx.ui) return;

    // The original page is hidden, not deleted, so its code keeps running the WebRTC session.
    const hide = new CSSStyleSheet();
    hide.replaceSync(`
      body { visibility: hidden !important; pointer-events: none !important; }
      body video { display: none !important; }
    `);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, hide];

    const host = el('div');
    host.id = 'sui-host';
    const root = host.attachShadow({ mode: 'open' });
    const theme = new CSSStyleSheet();
    theme.replaceSync(window.__SUI_THEME);
    root.adoptedStyleSheets = [theme];

    let app;
    let camsWidthPercent = 100;
    const appInnerWidth = () => {
      if (!app) return 0;
      const style = getComputedStyle(app);
      return Math.max(0, app.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0));
    };
    ctx.applyCamsWidth = (width) => {
      if (!app) return;
      camsWidthPercent = Math.max(0, Math.min(100, Number(width)));
      app.style.setProperty('--cams-width', `${Math.round(appInnerWidth() * camsWidthPercent / 100)}px`);
      ctx.timeout(() => ctx.layoutCams?.(), 0);
    };
    const sidebar = ctx.buildSidebar();
    const media = ctx.buildMedia();
    sidebar.side.append(media.box);
    const { dock } = ctx.buildDock(host);

    const cams = el('div', 'cams');
    const log = el('div', 'log');
    const chat = el('div', 'chat');
    chat.append(log);
    app = el('div', 'app');
    ctx.applyPageBackground?.(ctx.store.get('dayzview.backgroundColor', '#0b0d12'), app);
    app.append(sidebar.side, sidebar.speakerOverlay, cams, chat, dock);
    const savedCamWidth = Number(ctx.store.get('dayzview.camWidth', 100));
    ctx.applyCamsWidth(Number.isFinite(savedCamWidth) ? Math.max(0, Math.min(100, savedCamWidth)) : 100);
    const appResizeObserver = new ResizeObserver(() => ctx.applyCamsWidth(camsWidthPercent));
    appResizeObserver.observe(app);

    // Media settings live in the native page. Show it on request, with one clear way back.
    const back = el('button', 'native-back');
    back.type = 'button';
    back.hidden = true;
    back.append(ctx.icon('arrow-left'), el('span', '', 'Back to DAYZVIEW'));
    const showNative = (show) => {
      hide.disabled = show;
      ctx.nativeView = show;
      ctx.emit('nativeView', show);
      app.classList.toggle('off', show);
      back.hidden = !show;
    };
    back.onclick = () => showNative(false);
    ctx.showNative = showNative;

    root.append(app, back);
    document.documentElement.append(host);
    ctx.ui = { cams, log, side: sidebar.side, dock, app };

    // Resizing: snap instead of animating while the window is being dragged.
    let resizeTimer = 0;
    const observer = new ResizeObserver(() => {
      cams.classList.add('resizing');
      ctx.clear(resizeTimer);
      resizeTimer = ctx.timeout(() => cams.classList.remove('resizing'), 180);
      ctx.layoutCams();
    });
    observer.observe(cams);

    ctx.onCleanup(() => {
      appResizeObserver.disconnect();
      observer.disconnect();
      host.remove();
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== hide);
      delete ctx.showNative;
    });

    ctx.flushChat();
    ctx.updateOrder();
    sidebar.renderMembers();
    sidebar.renderSpeakers();
    ctx.speakersDirty = false;
    ctx.layoutCams();

    // One low-frequency scheduler. Camera discovery and native-control mirroring are
    // deliberately throttled: they are reconciliation work, not frame-by-frame work.
    let n = 0;
    ctx.interval(() => {
      const now = Date.now();
      n++;
      ctx.sampleVoice(now);
      ctx.sweepExpiry(now);
      ctx.tickYoutube?.(now);
      if (ctx.speakersDirty) {
        ctx.speakersDirty = false;
        sidebar.renderSpeakers();
      }
      if (n % 2 === 0) { ctx.syncCams(now); media.sync(); } // 1 s
      if (rosterDirty || n % 8 === 0) {
        rosterDirty = false;
        ctx.updateOrder(now);
        sidebar.renderMembers();
        ctx.layoutCams();
      }
    }, 500);
  }

  if (document.readyState === 'loading') ctx.listen(document, 'DOMContentLoaded', mount, { once: true });
  else mount();
})();
