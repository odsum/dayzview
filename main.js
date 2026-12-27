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
    ctx.cameraQuality = window.DZVCameraLayout.quality(ctx.store.get('dayzview.cameraQuality'));
    ctx.cameraInfo=ctx.store.get('dayzview.cameraInfo','true')!=='false';
    ctx.applyCameraInfo=(enabled)=>{
      ctx.cameraInfo=enabled===true;
      if(app)app.dataset.cameraInfo=String(ctx.cameraInfo);
      ctx.store.set('dayzview.cameraInfo',String(ctx.cameraInfo));
      ctx.emit('cameraInfo',ctx.cameraInfo);
    };
    ctx.applyCameraQuality = (value) => {
      ctx.cameraQuality = window.DZVCameraLayout.quality(value);
      if(app)app.dataset.cameraQuality=ctx.cameraQuality;
      ctx.layoutCams?.();
    };
    ctx.applyCamsWidth = (width) => {
      if(!app)return;
      const n=Number(width);
      const value=`${Number.isFinite(n)?Math.max(0,Math.min(100,n)):100}%`;
      if(app.style.getPropertyValue('--cams-width')!==value)app.style.setProperty('--cams-width',value);
      app.dataset.camerasHidden=String(value==='0%');
      ctx.layoutCams?.();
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
    app.dataset.cameraQuality=ctx.cameraQuality;
    app.dataset.cameraInfo=String(ctx.cameraInfo);
    ctx.applyPageBackground?.(ctx.store.get('dayzview.backgroundColor', '#0b0d12'), app);
    app.append(sidebar.side, sidebar.speakerOverlay, cams, chat, dock);
    const savedCamWidth = Number(ctx.store.get('dayzview.camWidth', 100));
    ctx.applyCamsWidth(Number.isFinite(savedCamWidth) ? Math.max(0, Math.min(100, savedCamWidth)) : 100);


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
      ctx.setCameraAnalysisActive?.(!show&&!document.hidden);
      if(!show)refreshVisuals();
    };
    back.onclick = () => showNative(false);
    ctx.showNative = showNative;

    root.append(app, back);
    document.documentElement.append(host);
    ctx.ui = { cams, log, side: sidebar.side, dock, app };

    // A single observer; no forced layout reads or per-resize timers.
    const observer = new ResizeObserver(() => ctx.layoutCams());
    observer.observe(cams);
    ctx.listen(window,'resize',()=>ctx.layoutCams());
    ctx.onCleanup(() => {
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

    // Keep live media and room/game transport untouched. Only custom visual work
    // is deferred while hidden or while the native controls are shown.
    let lastCams=0,lastRank=0,lastMedia=0,lastInactive=0;
    function refreshVisuals(){
      if(document.hidden||ctx.nativeView)return;
      const now=Date.now();
      ctx.syncCams(now);
      ctx.updateOrder(now);
      sidebar.renderMembers();
      media.sync();
      ctx.layoutCams();
      lastCams=lastRank=lastMedia=now;
      rosterDirty=false;
    }
    ctx.listen(document,'visibilitychange',()=>{
      ctx.setCameraAnalysisActive?.(!document.hidden&&!ctx.nativeView);
      if(!document.hidden){
        ctx.sweepExpiry(Date.now());
        refreshVisuals();
      }
    });
    refreshVisuals();
    ctx.interval(() => {
      const now = Date.now();
      if(document.hidden||ctx.nativeView){
        // Keep expiration and native mic-state safety working without painting
        // or scanning the camera DOM in inactive views.
        if(now-lastInactive>=5000){
          lastInactive=now;
          ctx.sweepExpiry(now);
          media.sync();
          ctx.reconcileInactiveCams?.();
        }
        return;
      }
      ctx.sampleVoice(now);
      ctx.sweepExpiry(now);
      ctx.tickYoutube?.(now);
      if (ctx.speakersDirty) {
        ctx.speakersDirty = false;
        sidebar.renderSpeakers();
      }
      if(now-lastCams>=2000){ctx.syncCams(now);lastCams=now;}
      if(now-lastMedia>=2000){media.sync();lastMedia=now;}
      if(rosterDirty||now-lastRank>=4000){
        rosterDirty=false;lastRank=now;
        ctx.updateOrder(now);
        sidebar.renderMembers();
        ctx.layoutCams();
      }
    }, 500);

  }

  if (document.readyState === 'loading') ctx.listen(document, 'DOMContentLoaded', mount, { once: true });
  else mount();
})();
