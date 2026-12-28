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
    host.dataset.layoutRevision = 'sidebar-rail-5px-v3';
    const root = host.attachShadow({ mode: 'open' });
    const theme = new CSSStyleSheet();
    theme.replaceSync(window.__SUI_THEME);
    root.adoptedStyleSheets = [theme];

    let app;
    ctx.cameraQuality = window.DZVCameraLayout.quality(ctx.store.get('dayzview.cameraQuality'));
    ctx.cameraInfo=ctx.store.get('dayzview.cameraInfo','true')!=='false';
    ctx.pinchMode=ctx.store.get('dayzview.pinchMode','false')==='true';
    ctx.applyPinchMode=(enabled)=>{
      ctx.pinchMode=enabled===true;
      if(!ctx.pinchMode)ctx.fluidCamera?.deactivate();
      ctx.store.set('dayzview.pinchMode',String(ctx.pinchMode));
      ctx.emit('pinchMode',ctx.pinchMode);
      ctx.layoutCams?.();
    };
    ctx.resetPinchLayout=()=>{
      if(ctx.fluidCamera)ctx.fluidCamera.reset();
      else if(window.DZVFluidLayout)ctx.store.set(window.DZVFluidLayout.storageKey(ctx.roomPath),'[]');
    };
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
      if(value==='0%')ctx.fluidCamera?.cancel();
      ctx.layoutCams?.();
    };
    const sidebar = ctx.buildSidebar();
    const media = ctx.buildMedia();
    sidebar.side.append(media.box);
    const railSlot = el('div', 'rail-slot');
    railSlot.append(sidebar.side);
    if(sidebar.flyouts)railSlot.append(sidebar.flyouts);
    const stage = el('div', 'room-stage');
    const { dock } = ctx.buildDock();

    const cams = el('div', 'cams');
    const log = el('div', 'log');
    const chat = el('div', 'chat');
    chat.append(log);
    app = el('div', 'app');
    app.dataset.cameraQuality=ctx.cameraQuality;
    app.dataset.cameraInfo=String(ctx.cameraInfo);
    ctx.applyPageBackground?.(ctx.store.get('dayzview.backgroundColor', '#0b0d12'), app);
    stage.append(sidebar.speakerOverlay, cams, chat, dock);
    app.append(railSlot, stage);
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
      if(!show){ctx.syncRoomLayout?.();refreshVisuals();}
    };
    back.onclick = () => showNative(false);
    ctx.showNative = showNative;

    root.append(app, back);
    document.documentElement.append(host);
    ctx.ui = { cams, log, side: sidebar.side, railSlot, dock, app, stage };
    // Reserve the permanent collapsed rail, not the expanded overlay.
    // Measure at mount/resize only; hovering cannot force camera re-layout.
    ctx.syncRoomLayout = () => {
      if(ctx.nativeView || ctx.destroyed)return false;
      const outer=app.getBoundingClientRect(), panel=railSlot.getBoundingClientRect();
      if(outer.width<=0 || panel.width<=0)return false;
      const left=Math.max(0,panel.right-outer.left+5);
      const value=`${left}px`;
      if(stage.style.getPropertyValue('--measured-left')===value)return false;
      stage.style.setProperty('--measured-left',value);
      ctx.layoutCams();
      return true;
    };
    ctx.syncRoomLayout();
    // Read layout bounds only when someone requests diagnostics; no polling.
    ctx.layoutDiagnostics = () => {
      const bounds = node => {
        const { left, right, width } = node.getBoundingClientRect();
        const round = value => Math.round(value * 100) / 100;
        return { left: round(left), right: round(right), width: round(width) };
      };
      const side = bounds(sidebar.side), slot = bounds(railSlot), room = bounds(stage), camera = bounds(cams);
      const expanded=sidebar.side.classList.contains('expanded');
      const cameraVisible=ctx.ui.app.dataset.camerasHidden!=='true' && camera.width>0;
      const rail=cameraVisible ? cams.querySelector?.('.fluid-avatar-rail:not([hidden])') : null;
      const avatarRail=rail ? bounds(rail) : null;
      const edge=expanded ? slot.right : Math.max(slot.right,side.right);
      const overlap=!!(room.left<edge+4.5 || cameraVisible && camera.left<edge+4.5 || avatarRail && avatarRail.left<edge+4.5);
      return {
        revision: host.dataset.layoutRevision,
        active: !ctx.nativeView && room.width > 0,
        expanded,
        gutter: Math.round((room.left - slot.right) * 100) / 100,
        sidebarGap: Math.round((room.left - side.right) * 100) / 100,
        side, railSlot:slot, room, camera, avatarRail, overlap,
      };
    };

    // Observe the permanent rail slot only (not the hover-expanded sidebar)
    // and camera area. Expansion does not resize either of these elements.
    const observer = new ResizeObserver(() => {
      ctx.syncRoomLayout();
      ctx.layoutCams();
    });
    observer.observe(railSlot);
    observer.observe(cams);
    ctx.listen(window,'resize',()=>{ctx.syncRoomLayout();ctx.layoutCams();});
    ctx.onCleanup(() => {
      observer.disconnect();
      host.remove();
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== hide);
      delete ctx.showNative;
      delete ctx.syncRoomLayout;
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
      ctx.tickYoutube?.(now);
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
          ctx.youtubeVolume?.reconcile();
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
