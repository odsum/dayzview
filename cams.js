// cams.js — adopts the site's existing video elements, detects speakers, ranks people and lays tiles out.
// Motion is kept calm on purpose: tiles are never re-parented (that restarts video), the ranking only changes
// when someone is clearly ahead, and the layout is only recomputed when its inputs actually change.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, cams, el, node } = ctx;

  const geometry = window.DZVCameraLayout;
  const { RATIO } = geometry;
  const SPEAK_HOLD_MS = 600;   // glow stays on this long after the last loud sample, so it doesn't flicker
  const OWNER_TTL_MS = 30000;   // how long a camera→user match is trusted before re-checking the markup
  const UNMATCHED_RETRY_MS = 2000;

  let audioContext = null, camSeq = 0, lastSync = Date.now(), lastVoice = Date.now(), layoutKey = '';
  let rosterVersion = -1, handlesByName = new Map(), discoveryAt = 0, candidates = [];
  let discoveryTimer=0,videoObserver=null,watchedGrid=null;
  let gridKey = '', cachedGrid = null, frame = 0;
  const hiddenCameraHandles=new Set(),hiddenButtons=new Map();
  let hiddenRail=null,hiddenList=null;
  // Video-only collapse. The room's native hide action is separate (it can
  // unsubscribe audio/video). Collapsing never calls it or touches media tracks.
  ctx.toggleCameraCollapsed=handle=>{
    const h=String(handle);
    if(hiddenCameraHandles.has(h))hiddenCameraHandles.delete(h);
    else if([...cams.values()].some(c=>String(c.owner)===h))hiddenCameraHandles.add(h);
    ctx.layoutCams?.();
  };
  ctx.cameraCollapsed=handle=>hiddenCameraHandles.has(String(handle));
  function hiddenCameras(){
    const live=new Set([...cams.values()].map(c=>String(c.owner)));
    for(const h of hiddenCameraHandles)if(!users.has(h)||!live.has(h)||ctx.hiddenUsers?.has(h))hiddenCameraHandles.delete(h);
    return [...hiddenCameraHandles];
  }
  function rankedHiddenRail(handles,availableHeight){
    if(!handles.length&&!hiddenRail)return 0;
    if(!hiddenRail){hiddenRail=el('div','fluid-avatar-rail ranked-avatar-rail');hiddenRail.setAttribute('aria-label','Minimized cameras');hiddenList=el('div','fluid-avatar-list');hiddenRail.append(hiddenList);ctx.ui.cams.append(hiddenRail);}
    const keep=new Set(handles);
    for(const [h,b] of hiddenButtons)if(!keep.has(h)){b.remove();hiddenButtons.delete(h);}
    for(const h of handles){
      const u=users.get(h),name=ctx.nameOf(h)||'Camera',key=JSON.stringify([name,u?.avatar,u?.username]);
      let b=hiddenButtons.get(h);if(!b){b=el('button','fluid-avatar-button hidden-camera-avatar');b.type='button';hiddenList.append(b);hiddenButtons.set(h,b);b.addEventListener('click',()=>{if(ctx.cameraCollapsed(h))ctx.toggleCameraCollapsed(h);});}
      if(b.dataset.avatarKey!==key){b.dataset.avatarKey=key;const mark=el('span','hidden-camera-mark');mark.append(ctx.icon('eye-off'));const voice=el('span','avatar-voice-mark');voice.append(ctx.icon('mic'));b.replaceChildren(ctx.createAvatar(name,u,'fluid-avatar'),mark,voice);ctx.setLabel(b,'Show '+name+' camera');}
      b.style.setProperty('--voice-color',ctx.native?.nameBackground?.(h)||u?.namebackgroundcolor||'');
      b.classList.toggle('speaking',!!ctx.speakers?.()?.includes(h));
    }
    hiddenRail.hidden=!handles.length;
    const height=Math.min(56,Math.max(0,availableHeight));
    if(handles.length&&hiddenRail.style.height!==height+'px')hiddenRail.style.height=height+'px';
    return handles.length?Math.min(62,Math.max(0,availableHeight)):0;
  }
  // Native StumbleChat videos carry video-id; use it before walking wrapper markup.
  function explicitOwner(element) {
    if(!element) return null;
    for(const key of ['video-id','user-id','data-user','data-handle','id']){
      const handle=element.getAttribute(key);
      if(handle!=null && users.has(handle))return handle;
    }
    return null;
  }
  function ownerOf(source, anchor = null) {
    // Native video-id is authoritative, including when its user has not joined
    // yet or has just left. Never attach another member's actions to that video.
    const nativeId=source.getAttribute('video-id');
    if(nativeId!=null)return users.has(nativeId)?nativeId:null;
    const direct = explicitOwner(source);
    if(direct!=null)return direct;
    if(rosterVersion !== ctx.usersVersion){
      rosterVersion=ctx.usersVersion;
      handlesByName=new Map();
      for(const handle of users.keys()){
        const name=ctx.nameOf(handle);
        if(name&&!handlesByName.has(name))handlesByName.set(name,handle);
      }
    }
    // Avoid examining the entire video grid or page when an unmatched camera appears.
    let parent=anchor?.parentElement || source.parentElement;
    for(let depth=0;parent&&parent!==document.body&&depth<5;depth++,parent=parent.parentElement){
      if(parent.matches('#regularvideos,#embeddedvideos,#videos,sc-videolist'))break;
      const own=explicitOwner(parent);
      if(own!=null)return own;
      if(parent.querySelectorAll('video').length>1||parent.querySelectorAll('.video-wrapper').length>1)break;
      for(const label of parent.querySelectorAll('.nickname,.nick,[data-handle],[user-id]')){
        const handle=explicitOwner(label)??handlesByName.get(label.textContent.trim());
        if(handle!=null)return handle;
      }
      // Legacy wrappers may identify owners with arbitrary data attributes or
      // leaf labels. Bound this fallback to a small subtree.
      const walker=document.createTreeWalker(parent,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
      for(let i=0,current; i<64&&(current=walker.nextNode()); i++){
        if(current.nodeType===Node.ELEMENT_NODE){
          for(const attr of current.attributes)if((attr.name==='id'||attr.name.startsWith('data-'))&&users.has(attr.value))return attr.value;
        }else if(current.parentElement?.children.length===0){
          const handle=handlesByName.get(current.nodeValue.trim());
          if(handle!=null)return handle;
        }
      }
    }
    return null;
  }
  // New metadata can arrive after insertion; periodic reconciliation remains the fallback.
  function invalidateDiscovery(){
    discoveryAt=0;
    if(discoveryTimer||ctx.destroyed||document.hidden||ctx.nativeView)return;
    discoveryTimer=ctx.timeout(()=>{discoveryTimer=0;if(!ctx.destroyed&&!document.hidden&&!ctx.nativeView)ctx.syncCams(Date.now());},80);
  }
  for(const event of ['loadedmetadata','loadeddata','canplay'])ctx.listen(document,event,e=>{
    if(e.target?.tagName==='VIDEO'&&!cams.has(e.target))invalidateDiscovery();
  },true);
  function watchGrid(){
    if(typeof MutationObserver!=='function')return;
    const grid=document.querySelector('#regularvideos');
    if(grid===watchedGrid)return;
    videoObserver?.disconnect();watchedGrid=grid;
    if(!grid)return;
    // Only native video insertions/removal of a wrapper or adoption slot matter.
    // Ignore labels, captions and our own insertion of an adoption comment.
    videoObserver=new MutationObserver(records=>{
      const containsNativeVideo=n=>n.nodeType===1&&(n.matches?.('video')||n.querySelector?.('video'));
      if(records.some(r=>[...r.addedNodes].some(containsNativeVideo)||
        [...r.removedNodes].some(n=>n.nodeType===1&&!cams.has(n)&&[...cams.values()].some(c=>n.contains?.(c.anchor)))))invalidateDiscovery();
    });
    videoObserver.observe(grid,{childList:true,subtree:true});
  }
  // Before native quit/unsubscribe processing, put the exact video back into
  // its native wrapper so room.js can locate and remove the original element.
  // Do not stop tracks or modify audio state here.
  function releaseNativeHandle(handle){
    if(handle==null)return;
    for(const [video,cam] of cams){
      if(String(cam.owner)!==String(handle)&&video.getAttribute('video-id')!==String(handle))continue;
      disposeCam(cam);
      cams.delete(video);ctx.speakersDirty=true;layoutKey='';
    }
    hiddenCameraHandles.delete(String(handle));ctx.layoutCams();invalidateDiscovery();
  }

  // ---- Audio: an analyser only, never routed to the speakers (the site's own player keeps the sound) ----
  function releaseAudio(cam) {
    try { cam.source?.disconnect(); } catch {}
    try { cam.analyser?.disconnect(); } catch {}
    cam.source = cam.analyser = cam.levels = null;
  }

  function watchAudio(cam, stream) {
    const tracks = stream ? stream.getAudioTracks().length : 0;
    if (cam.stream === stream && cam.audioTracks === tracks) return;
    cam.stream = stream;
    cam.audioTracks = tracks;
    releaseAudio(cam);
    if (!tracks) return;
    try {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      if (!document.hidden && !ctx.nativeView && audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      cam.source = audioContext.createMediaStreamSource(stream);
      cam.analyser = audioContext.createAnalyser();
      // 256 samples are sufficient for RMS voice activity and halve per-sample work.
      cam.analyser.fftSize = 256;
      cam.analyser.smoothingTimeConstant = 0.75;
      cam.source.connect(cam.analyser);
      cam.levels = new Uint8Array(cam.analyser.fftSize);
    } catch { releaseAudio(cam); }
  }

  // Browsers keep audio analysis paused until the page has had a click or key press.
  const wake = () => { if (!document.hidden && !ctx.nativeView && audioContext?.state === 'suspended') audioContext.resume().catch(() => {}); };
  ctx.listen(window, 'pointerdown', wake, true);
  ctx.listen(window, 'keydown', wake, true);

  function disposeCam(cam) {
    ctx.fluidCamera?.forget(cam);
    releaseAudio(cam);
    // The camera tile owns the original page video while DAYZVIEW is active.
    // Put it back exactly where it was when its placeholder still exists.
    if (cam.anchor?.isConnected) {
      if (cam.originalStyle == null) cam.video.removeAttribute('style');
      else cam.video.setAttribute('style', cam.originalStyle);
      cam.anchor.replaceWith(cam.video);
    } else {
      // The site removed its original video/container; release the orphaned stream.
      try { cam.video.pause(); } catch {}
      cam.video.srcObject = null;
    }
    cam.node.remove();
  }

  ctx.setCameraAnalysisActive = (active) => {
    lastVoice = Date.now();
    if (!audioContext) return;
    if (active && audioContext.state === 'suspended') audioContext.resume().catch(()=>{});
    else if (!active && audioContext.state === 'running') audioContext.suspend().catch(()=>{});
  };

  // ---- Voice activity (called every 500 ms by the scheduler) ----
  ctx.sampleVoice = (now) => {
    const dt = Math.min((now - lastVoice) / 1000, 1);
    lastVoice = now;
    const threshold = ctx.F().voiceThreshold ?? 0.02;
    for (const cam of cams.values()) {
      let loud = false;
      if (cam.analyser && (!cam.node.hidden || cam.fluidAvatar || cam.manualCollapsed)) {
        cam.analyser.getByteTimeDomainData(cam.levels);
        let sum = 0;
        for (const level of cam.levels) { const v = level - 128; sum += v * v; }
        loud = sum >= threshold * threshold * 16384 * cam.levels.length;
      }
      if (loud) cam.lastLoud = now;
      const speaking = now - cam.lastLoud < SPEAK_HOLD_MS;
      if (speaking !== cam.speaking) {
        cam.speaking = speaking;
        cam.node.classList.toggle('voice-speaking', speaking);
        ctx.fluidCamera?.speaker(cam);
        hiddenButtons.get(String(cam.owner))?.classList.toggle('speaking',speaking);
        ctx.speakersDirty = true;
      }
      if (loud && cam.owner != null) {
        const stats = ctx.statsOf(cam.owner);
        if (stats) stats.speakSec += dt;
      }
    }
  };

  // Handles of everyone currently speaking, in a stable order.
  ctx.speakers = () => {
    const handles = new Set();
    for (const cam of cams.values()) {
      if (cam.speaking && cam.owner != null) handles.add(String(cam.owner));
    }
    return [...handles].sort();
  };

  // ---- Ranking with hysteresis: someone only overtakes when they are clearly ahead ----
  ctx.updateOrder = (now = Date.now(), force = false) => {
    const present = new Set(users.keys());
    const order = ctx.order.filter((h) => present.has(h));
    const known = new Set(order);
    for (const h of present) if (!known.has(h)) order.push(h);   // newcomers start at the back

    const margin = ctx.F().rankMargin ?? 0.2;
    const score = new Map(order.map((h) => [h, ctx.scoreOf(h, now)]));
    if (force) {
      const previous = new Map(order.map((h, i) => [h, i]));
      order.sort((a, b) => score.get(b) - score.get(a) || previous.get(a) - previous.get(b));
    } else for (let pass = 0; pass < order.length; pass++) {
      let moved = false;
      for (let i = 1; i < order.length; i++) {
        if (score.get(order[i]) > score.get(order[i - 1]) * (1 + margin) + 1) {
          [order[i - 1], order[i]] = [order[i], order[i - 1]];
          moved = true;
        }
      }
      if (!moved) break;
    }
    ctx.order.splice(0, ctx.order.length, ...order);
  };

  // ---- Layout ----
  function orderedCams() {
    const pos = new Map(ctx.order.map((h, i) => [h, i]));
    const rank = (c) => (c.owner != null && pos.has(String(c.owner)) ? pos.get(String(c.owner)) : Infinity);
    const selfHandle = ctx.native.selfHandle();
    return [...cams.values()]
      .filter((c) => !(ctx.hideSelf && selfHandle != null && c.owner != null &&
        String(c.owner) === String(selfHandle)))
      .filter((c) => !(c.owner != null && (ctx.hiddenUsers?.has(String(c.owner))||hiddenCameraHandles.has(String(c.owner)))))
      .sort((a, b) => (rank(a) - rank(b)) || (a.seq - b.seq) || 0);
  }

  // Safe to call as often as you like: it only does work when size, order or the number of tiles changed.
  function layoutCams() {
    frame = 0;
    if (document.hidden || ctx.nativeView) return;
    const ui = ctx.ui;
    if (!ui) return;
    if(!ctx.pinchMode)ctx.fluidCamera?.deactivate();
    const selfHandle = ctx.native.selfHandle();
    for (const tile of cams.values()) {
      const hidden = (ctx.hideSelf && selfHandle != null && tile.owner != null &&
        String(tile.owner) === String(selfHandle)) || (tile.owner != null && ctx.hiddenUsers?.has(String(tile.owner)));
      tile.manualCollapsed=tile.owner!=null&&hiddenCameraHandles.has(String(tile.owner))&&!hidden;
      const hide=!!hidden||tile.manualCollapsed||!!(ctx.pinchMode&&tile.fluidAvatar);
      if(tile.node.hidden!==hide)tile.node.hidden=hide;
    }
    const hiddenHandles=hiddenCameras();
    const tiles = orderedCams();

    const style = getComputedStyle(ui.cams);
    const x = parseFloat(style.paddingLeft) || 0;
    const y = parseFloat(style.paddingTop) || 0;
    const w = Math.round(ui.cams.clientWidth - x - (parseFloat(style.paddingRight) || 0));
    let h = Math.round(ui.cams.clientHeight - y - (parseFloat(style.paddingBottom) || 0));
    h-=rankedHiddenRail(ctx.pinchMode?[]:hiddenHandles,h);
    if(!tiles.length&&!ctx.pinchMode){layoutKey="";return;}
    if (w <= 0 || h <= 0) {ctx.fluidCamera?.cancel();return;}
    if(ctx.pinchMode&&ctx.createFluidCams){
      layoutKey='';
      ctx.fluidCamera??=ctx.createFluidCams(ui.cams);
      ctx.fluidCamera.layout(tiles,{x,y,w,h},hiddenHandles);
      return;
    }

    // Sizes belong to primary layout slots, not individual cameras. orderedCams() follows
    // ctx.order (speaking, camera time and messages), so the leading users receive the larger slots.
    const mode = geometry.quality(ctx.cameraQuality);
    const dpr = window.devicePixelRatio || 1;
    const spans = geometry.spansFor(tiles.length, mode);
    const nextGridKey = `${w}x${h}|${mode}|${dpr}|${spans.join(',')}`;
    const key = `${x},${y}|${nextGridKey}|${tiles.map(t => t.seq).join(',')}`;
    if (key === layoutKey) return;
    if(nextGridKey!==gridKey){
      cachedGrid=geometry.fitGrid(w,h,spans,mode,dpr);
      gridKey=nextGridKey;
    }
    const best=cachedGrid;
    if(!best)return;
    layoutKey=key;
    const cellHeight=best.cellWidth/RATIO;
    const full=mode==='full'?geometry.fullRects(w,h,best):null;
    const centered=geometry.centerGrid(w,h,best);
    const left=x+centered.x,top=y+centered.y;
    tiles.forEach((tile,i)=>{
      const {row,column,span}=best.positions[i];
      const tileWidth=full?full[i].width:span*best.cellWidth;
      const tileHeight=full?full[i].height:Math.floor(span*cellHeight);
      const style=tile.node.style;
      const next={
        left:`${full?x+full[i].left:left+column*best.cellWidth}px`,
        top:`${full?y+full[i].top:Math.floor(top+row*cellHeight)}px`,
        width:`${tileWidth}px`,
        height:`${tileHeight}px`,
      };
      for(const [prop,value] of Object.entries(next))if(style[prop]!==value)style[prop]=value;
      const size=geometry.tileSize(tileWidth,tileHeight);
      if(tile.node.dataset.size!==size)tile.node.dataset.size=size;
    });
  }
  // Coalesce resize, roster, rank, and settings changes into a single layout per frame.
  ctx.layoutCams = () => { if(!frame)frame=requestAnimationFrame(layoutCams); };

  // ---- Keeping tiles in step with the site's <video> elements (reconciled every 2000 ms) ----
  function applyOwner(cam, source) {
    const owner = ownerOf(source, cam.anchor);
    if(cam.owner!==owner){cam.actionKey=null;cam.levelKey=null;}
    cam.owner = owner;
    const id = owner ?? source.srcObject.id;
    cam.node.dataset.id = `cam:${id}`;
    if (owner) cam.node.dataset.user = owner; else delete cam.node.dataset.user;
    const role = owner ? ctx.roleOf(owner) : null;
    cam.node.dataset.role = role || '';
    cam.label.className = `nick${role ? ` role-${role}` : ''}`;
    const nameBg=ctx.native?.nameBackground?.(owner)||users.get(String(owner))?.namebackgroundcolor||'';
    if(cam.nameBg!==nameBg){
      cam.nameBg=nameBg;
      cam.label.style.backgroundColor=nameBg;
      cam.node.style.setProperty('--voice-color',nameBg);
    }
    const text = owner ? ctx.nameOf(owner) : 'unmatched camera';
    if (cam.name.textContent !== text) cam.name.textContent = text;
    if(cam.label.title!==text)cam.label.title=text;
    // syncActions is the sole writer of mute/control visibility. A roster
    // refresh must not undo its cached state when the owner is unchanged.
    syncActions(cam);
    syncLevel(cam);
  }

  const presence=()=>window.DZVCameraPresence;
  function syncLevel(cam){
    const own=cam.owner==null?null:ctx.users.get(String(cam.owner));
    const p=presence()?.player(ctx.gamePresence,own);
    const me=presence()?.player(ctx.gamePresence,ctx.users.get(String(ctx.selfHandle)));
    const other=cam.owner!=null&&String(cam.owner)!==String(ctx.selfHandle);
    const stateKey=JSON.stringify([cam.owner,ctx.selfHandle,p,me,typeof ctx.play]);
    if(cam.levelKey===stateKey)return;
    cam.levelKey=stateKey;
    const label=p?'LV '+p.level:'';
    cam.levelBadge.hidden=!label;
    if(cam.levelText.textContent!==label)cam.levelText.textContent=label;
    for(const [ring,value,label] of [[cam.health,p?.health,'Health'],[cam.xp,p?.xp,'XP']]){ring.hidden=value==null;if(value!=null){ring.style.setProperty('--pct',Math.min(100,value));ring.classList.toggle('boosted',label==='Health'&&value>100);ring.title=label+' '+value+'%';ring.setAttribute('aria-label',ring.title);}}
    cam.healthValue.textContent=p?.healthValue!=null&&p?.maxHealth!=null?p.healthValue+'/'+p.maxHealth:(p?.health==null?'':p.health+'%');
    cam.xpValue.textContent=p?.experience!=null&&p?.nextLevelAt!=null?p.experience+'/'+p.nextLevelAt:(p?.xp==null?'':p.xp+'%');
    cam.location.hidden=!p?.district;
    if(cam.locationText.textContent!==(p?.district?.name??''))cam.locationText.textContent=p?.district?.name??'';
    cam.pmButton.hidden=!other;
    const gameActions=other&&!!p&&!!me&&typeof ctx.play==='function';
    const reason=presence()?.availability(me,p)??'Game not available';
    for(const [button,action] of [[cam.fightButton,'Fight'],[cam.mugButton,'Mug']]){
      const disabledReason=reason||(action==='Fight'&&((me?.health??100)<20||(p?.health??100)<20)?'Player is too hurt':'');
      button.hidden=!gameActions;button.disabled=!!disabledReason;
      ctx.setLabel(button,disabledReason||action+' '+(p?.name??'player'));
    }
  }
  ctx.subscribe('gameLevels',()=>{for(const cam of cams.values())syncLevel(cam);});
  function gameAction(cam,command){
    const p=presence()?.player(ctx.gamePresence,ctx.users.get(String(cam.owner)));
    const me=presence()?.player(ctx.gamePresence,ctx.users.get(String(ctx.selfHandle)));
    if(String(cam.owner)===String(ctx.selfHandle)||presence()?.availability(me,p)!=='')return;
    if(command==='fight'&&((me?.health??100)<20||(p?.health??100)<20))return;
    ctx.play?.(String(ctx.F().gamePrefix||'?')+command+' '+p.name);
  }

  const hasLiveStream = (video) => {
      const stream = video.srcObject;
      if (!stream || typeof stream.getTracks !== 'function') return false;
      if (stream.active === false) return false;
      const tracks = stream.getTracks();
      return tracks.length > 0 && tracks.some((track) => track.readyState !== 'ended');
  };
  ctx.reconcileInactiveCams = () => {
    for(const [source,cam] of cams){
      if(cam.anchor?.isConnected&&hasLiveStream(source))continue;
      disposeCam(cam);
      cams.delete(source);
      ctx.speakersDirty=true;
      layoutKey='';
    }
  };
  ctx.syncCams = (now) => {
    const ui = ctx.ui;
    if (!ui) return;
    const dt = Math.max(0,Math.min((now - lastSync) / 1000, 12));
    lastSync = now;
    const live = new Set();
    watchGrid();
    if(!discoveryAt || now-discoveryAt>=3000){
      candidates=[...document.querySelectorAll('video')];
      discoveryAt=now;
    }
    for(const video of candidates){
      if(video.isConnected && !cams.has(video) && hasLiveStream(video))live.add(video);
    }
    // Existing camera videos live inside DAYZVIEW's shadow root after adoption,
    // so retain them from our registry rather than cloning their MediaStreams.
    for (const [source, cam] of cams) {
      if (cam.anchor?.isConnected && hasLiveStream(source)) live.add(source);
    }
    let changed = false;
    for (const [source, cam] of cams) {
      if (!live.has(source)) {
        disposeCam(cam);
        cams.delete(source);
        // A temporarily inactive video has returned to native DOM. Re-scan
        // even if it was absent from the last cached discovery.
        discoveryAt=0;
        changed = true;
        ctx.speakersDirty = true;
      }
    }
    for (const source of live) {
      let cam = cams.get(source);
      if (!cam) {
        const box = node('div', 'cam', '');
        box.tabIndex=0;
        // Reuse the site's actual video element. A comment preserves its exact DOM slot
        // so it can be restored when the extension is disabled or the stream disappears.
        const anchor = document.createComment('dayzview-video-slot');
        source.parentNode?.insertBefore(anchor, source);
        const video = source;
        const originalStyle = video.getAttribute('style');
        // A site's inline dimensions/display rules must not constrain the custom tile.
        video.style.setProperty('display', 'block', 'important');
        video.style.setProperty('width', '100%', 'important');
        video.style.setProperty('height', '100%', 'important');
        video.style.setProperty('object-fit', 'contain', 'important');
        video.style.setProperty('object-position', '50% 50%', 'important');
        const label = el('span', 'nick');
        const name = el('span', 'cam-name');
        const levelBadge=el('div','cam-level');levelBadge.hidden=true;
        const levelText=el('span','cam-level-text');
        const makeRing=(cls,ic)=>{
          const ring=el('span',cls);ring.hidden=true;ring.setAttribute('role','img');
          const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
          svg.setAttribute('class','cam-ring');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
          for(const part of ['track','progress']){
            const c=document.createElementNS(ns,'circle');c.setAttribute('class','ring-'+part);c.setAttribute('cx','12');c.setAttribute('cy','12');c.setAttribute('r','10');c.setAttribute('pathLength','100');
            if(part==='progress'){c.setAttribute('transform','rotate(-90 12 12)');c.setAttribute('stroke-dasharray','100 100');}
            svg.append(c);
          }
          ring.append(svg,ctx.icon(ic));return ring;
        };
        const health=makeRing('cam-health','heart'),xp=makeRing('cam-xp','star');
        const healthValue=el('span','cam-stat-value'),xpValue=el('span','cam-stat-value');
        const healthRow=el('div','cam-stat-row'),xpRow=el('div','cam-stat-row');healthRow.append(health,healthValue);xpRow.append(xp,xpValue);
        const levelRow=el('div','cam-level-row');levelRow.append(healthRow,xpRow);
        const location=el('span','cam-location');location.hidden=true;
        const locationText=el('span');location.append(ctx.icon('map-pin'),locationText);
        levelBadge.append(levelText,levelRow);
        const muted = el('span', 'cam-muted');
        muted.append(ctx.icon('volume-x'));
        muted.hidden = true;
        muted.title = 'Muted';
        label.append(name, muted);
        const hoverActions = el('div', 'cam-hover-actions');
        const muteButton = ctx.iconButton('volume-2', 'Mute user', 'ibtn glass cam-hover-mute');
        const hideButton = ctx.iconButton('eye-off', 'Minimize camera (keep audio)', 'ibtn glass cam-hover-hide');
        hoverActions.append(muteButton);
        hoverActions.hidden = true;
        const volume = el('label', 'cam-hover-volume');
        volume.title = 'User volume';
        const volumeRange = el('input', 'range cam-hover-volume-range');
        volumeRange.type = 'range';
        volumeRange.min = '0';
        volumeRange.max = '100';
        volumeRange.step = '1';
        volumeRange.setAttribute('aria-label', 'User volume');
        volume.append(volumeRange);
        const hoverControls = el('div', 'cam-hover-controls');
        hoverControls.append(volume, hoverActions);
        hoverControls.hidden = true;
        const moderationActions = el('div', 'cam-moderation-actions');
        const closeCamera = ctx.iconButton('video-off', 'Close camera', 'ibtn glass cam-moderation');
        const kickUser = ctx.iconButton('log-out', 'Kick user', 'ibtn glass cam-moderation');
        const banUser = ctx.iconButton('ban', 'Ban user', 'ibtn glass cam-moderation');
        moderationActions.append(closeCamera, kickUser, banUser);
        moderationActions.hidden = true;
        const bottomControls = el('div', 'cam-bottom-controls');
        bottomControls.append(location,label);
        const centerActions=el('div','cam-center-actions');centerActions.hidden=true;
        const pmButton=ctx.iconButton('message','Private message','ibtn glass');
        const fightButton=ctx.iconButton('fight','Fight player','ibtn glass cam-game-action');
        const mugButton=ctx.iconButton('coin','Mug player','ibtn glass cam-game-action');
        const voteUp=ctx.iconButton('arrow-up','Upvote camera','ibtn glass cam-vote');
        const voteDown=ctx.iconButton('arrow-down','Downvote camera','ibtn glass cam-vote downvote');
        const group=(label,...actions)=>{const pill=el('div','cam-action-pill');pill.setAttribute('role','group');pill.setAttribute('aria-label',label);pill.append(...actions);return pill;};
        centerActions.append(group('Room actions',pmButton,hideButton),group('Game actions',fightButton,mugButton),group('Camera votes',voteUp,voteDown));
        const tools=el('div','cam-tools');
        tools.append(centerActions,hoverControls,moderationActions);
        box.append(video,levelBadge,tools,bottomControls);
        ui.cams.append(box);
        cam = { node: box, video, anchor, originalStyle, label, name, levelBadge, muted, hoverControls, moderationActions, bottomControls, hoverActions, volume, volumeRange, muteButton, hideButton, closeCamera, kickUser, banUser, centerActions, pmButton,fightButton,mugButton,voteUp,voteDown,levelText,health,xp,healthValue,xpValue,location,locationText, seq: ++camSeq, owner: null, ownerAt: 0, ownerVersion: -1,
                lastLoud: 0, speaking: false, stream: null, audioTracks: -1 };
        muteButton.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (cam.owner != null) ctx.toggleUserMuted(cam.owner);
        });
        hideButton.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (cam.owner != null) ctx.toggleCameraCollapsed(cam.owner);
        });
        volumeRange.addEventListener('input', () => {
          if (cam.owner != null) ctx.setUserVolume(cam.owner, volumeRange.value);
        });
        volumeRange.addEventListener('pointerdown', (event) => event.stopPropagation());
        volumeRange.addEventListener('click', (event) => event.stopPropagation());
        for (const [button, action] of [[closeCamera, 'close'], [kickUser, 'kick'], [banUser, 'ban']]) {
          button.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            if (cam.owner != null) ctx.native.moderationAction(cam.owner, action);
          });
        }
        for(const [button,action] of [[pmButton,'pm'],[fightButton,'fight'],[mugButton,'mug'],[voteUp,'up'],[voteDown,'down']]){
          button.addEventListener('click',event=>{
            event.preventDefault();event.stopPropagation();
            if(cam.owner==null)return;
            if(action==='pm'){ctx.privateMessage?.(String(cam.owner));return;}
            if(action==='fight'||action==='mug'){gameAction(cam,action);return;}
            const handle=String(cam.owner);
            ctx.cameraVotes.set(handle,(ctx.cameraVotes.get(handle)||0)+(action==='up'?1:-1));
            ctx.updateOrder(Date.now(),true);ctx.layoutCams();ctx.emit('people');
          });
        }
        cams.set(source, cam);
        changed = true;
      }
      const stream = source.srcObject;
      // cam.video === source: no second <video>, no second MediaStream attachment,
      // and no extra play() call that could disturb the page's playback state.
      watchAudio(cam, stream);

      const wireId=source.getAttribute('video-id');
      const stale = wireId!==cam.ownerWireId || cam.ownerVersion !== ctx.usersVersion ||
        now - cam.ownerAt > (cam.owner == null ? UNMATCHED_RETRY_MS : OWNER_TTL_MS);
      if (stale) {
        const before = cam.owner;
        applyOwner(cam, source);
        cam.ownerAt = now;
        cam.ownerWireId=wireId;
        cam.ownerVersion = ctx.usersVersion;
        if (before !== cam.owner) {
          changed = true;
          ctx.speakersDirty = true;
        }
      } else {
        // Native controls/storage can change without a DAYZVIEW 'people'
        // event. Keep the badge current on reconciliation; cached writes
        // still avoid rebuilding icons or touching the DOM unnecessarily.
        syncActions(cam);
      }
      if (cam.owner != null) { const s = ctx.statsOf(cam.owner); if (s) s.camSec += dt; }
    }
    ctx.applyCameraVolumes?.();
    if (changed) { ctx.updateOrder(now); ctx.layoutCams(); }
  };

  // Mute / hide / volume controls follow the same state the member list shows.
  function syncActions(cam) {
    if (cam.owner == null) {
      if(cam.actionKey==='unmatched')return;
      cam.actionKey='unmatched';
      cam.muted.hidden=true;
      cam.centerActions.hidden=true;
      cam.hoverControls.hidden=true;
      cam.moderationActions.hidden=true;
      return;
    }
    const volume = ctx.userVolume(cam.owner);
    const hidden = ctx.hiddenUsers.has(String(cam.owner));
    const selfHandle = ctx.native.selfHandle();
    const canModerate=ctx.canModerateUser(cam.owner) && String(cam.owner)!==String(selfHandle);
    const key=`${cam.owner}|${volume}|${hidden}|${canModerate}`;
    if(cam.actionKey===key)return;
    cam.actionKey=key;
    cam.muted.hidden = volume !== 0;
    cam.centerActions.hidden = false;
    cam.hoverControls.hidden = false;
    cam.hoverActions.hidden = false;
    cam.volume.hidden = false;
    cam.volumeRange.value = String(volume);
    cam.muteButton.classList.toggle('on', volume === 0);
    ctx.setIcon(cam.muteButton, volume === 0 ? 'volume-x' : 'volume-2');
    ctx.setLabel(cam.muteButton, volume === 0 ? 'Unmute user' : 'Mute user');
    cam.hideButton.classList.toggle('on', ctx.cameraCollapsed(cam.owner));
    cam.moderationActions.hidden = !canModerate;
  }
  ctx.subscribe('roster',()=>{invalidateDiscovery();if(hiddenCameraHandles.size)ctx.layoutCams();});
  ctx.subscribe('broadcast',m=>{
    if(m?.stumble==='quit'||m?.stumble==='unsubscribe')releaseNativeHandle(m.handle);
    else invalidateDiscovery();
  });
  ctx.subscribe('reset',()=>{hiddenCameraHandles.clear();invalidateDiscovery();ctx.layoutCams();});
  ctx.subscribe('people', () => { for (const cam of cams.values()) {syncActions(cam);syncLevel(cam);} ctx.layoutCams(); });

  ctx.onCleanup(() => {
    if(frame)cancelAnimationFrame(frame);
    if(discoveryTimer)ctx.clear(discoveryTimer);videoObserver?.disconnect();
    cams.forEach(disposeCam);
    cams.clear();hiddenRail?.remove();hiddenButtons.clear();hiddenCameraHandles.clear();
    audioContext?.close().catch(() => {});
    audioContext = null;
  });
})();
