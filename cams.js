// cams.js — adopts the site's existing video elements, detects speakers, ranks people and lays tiles out.
// Motion is kept calm on purpose: tiles are never re-parented (that restarts video), the ranking only changes
// when someone is clearly ahead, and the layout is only recomputed when its inputs actually change.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, cams, el, node } = ctx;

  const RATIO = 16 / 9;
  const SPEAK_HOLD_MS = 600;   // glow stays on this long after the last loud sample, so it doesn't flicker
  const OWNER_TTL_MS = 5000;   // how long a camera→user match is trusted before re-checking the markup
  const UNMATCHED_RETRY_MS = 2000;

  let audioContext = null, camSeq = 0, lastSync = Date.now(), lastVoice = Date.now(), layoutKey = '';
  // ---- Matching a <video> to a user (best-effort, from the markup around it) ----
  function ownerOf(source, anchor = null) {
    // Build the lookup once, then walk nodes without allocating arrays for every ancestor.
    const handlesByName = new Map();
    for (const handle of users.keys()) {
      const name = ctx.nameOf(handle);
      if (name && !handlesByName.has(name)) handlesByName.set(name, handle);
    }

    // Use the original DOM location: source itself is temporarily hosted in our shadow UI.
    for (let parent = anchor?.parentElement || source.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (parent.querySelectorAll('video').length > 1) break;

      // Check the ancestor itself, then inspect descendants once. Attribute values are
      // compared directly; only leaf text nodes are considered for display-name matches.
      const inspectElement = (element) => {
        for (const attr of element.attributes) {
          if (attr.name === 'id' || attr.name.startsWith('data-')) {
            const handle = attr.value;
            if (users.has(handle)) return handle;
          }
        }
        return null;
      };

      const ownMatch = inspectElement(parent);
      if (ownMatch != null) return ownMatch;

      const walker = document.createTreeWalker(
        parent,
        NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      );
      let current;
      while ((current = walker.nextNode())) {
        if (current.nodeType === Node.ELEMENT_NODE) {
          const handle = inspectElement(current);
          if (handle != null) return handle;
        } else if (current.parentElement?.children.length === 0) {
          const handle = handlesByName.get(current.nodeValue.trim());
          if (handle != null) return handle;
        }
      }
    }
    return null;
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
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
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
  const wake = () => { if (audioContext?.state === 'suspended') audioContext.resume().catch(() => {}); };
  ctx.listen(window, 'pointerdown', wake, true);
  ctx.listen(window, 'keydown', wake, true);

  function disposeCam(cam) {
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

  // ---- Voice activity (called every 500 ms by the scheduler) ----
  ctx.sampleVoice = (now) => {
    const dt = Math.min((now - lastVoice) / 1000, 1);
    lastVoice = now;
    const threshold = ctx.F().voiceThreshold ?? 0.02;
    for (const cam of cams.values()) {
      let loud = false;
      if (cam.analyser) {
        cam.analyser.getByteTimeDomainData(cam.levels);
        let sum = 0;
        for (const level of cam.levels) { const v = (level - 128) / 128; sum += v * v; }
        loud = Math.sqrt(sum / cam.levels.length) >= threshold;
      }
      if (loud) cam.lastLoud = now;
      const speaking = now - cam.lastLoud < SPEAK_HOLD_MS;
      if (speaking !== cam.speaking) {
        cam.speaking = speaking;
        cam.node.classList.toggle('voice-speaking', speaking);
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
  // Packs 16:9 tiles of span 1..3 into the largest grid that fits the box. Pure, so it is easy to test.
  function fitGrid(w, h, spans) {
    const cells = spans.reduce((sum, s) => sum + s * s, 0);
    const big = spans.some((s) => s > 1);
    const minDim = big ? 3 : 1;
    const maxColumns = Math.max(minDim, Math.ceil(Math.sqrt(cells * w / h / RATIO)) + 4);
    const maxRows = Math.max(minDim, Math.ceil(Math.sqrt(cells * h / w * RATIO)) + 4);
    // Keep the largest custom tile from growing beyond 1920px wide. Remote stream
    // resolution cannot be changed safely here, but display/scaling/compositing cost
    // can be bounded, especially on 4K/full-screen windows.
    const maxLargestSpan = Math.max(1, ...spans);
    const maxCellWidth = 1920 / maxLargestSpan;
    let best = null;

    for (let rows = minDim; rows <= maxRows; rows++) {
      for (let columns = minDim; columns <= maxColumns; columns++) {
        if (rows * columns < cells) continue;
        const cellWidth = Math.min(w / columns, h * RATIO / rows, maxCellWidth);
        if (cellWidth <= 0) continue;
        const taken = Array.from({ length: rows }, () => Array(columns).fill(false));
        const positions = [];
        let fits = true;
        for (const span of spans) {
          let spot = null;
          for (let row = 0; row <= rows - span && !spot; row++) {
            for (let column = 0; column <= columns - span && !spot; column++) {
              let free = true;
              for (let dy = 0; dy < span && free; dy++) {
                for (let dx = 0; dx < span; dx++) if (taken[row + dy][column + dx]) { free = false; break; }
              }
              if (free) spot = { row, column, span };
            }
          }
          if (!spot) { fits = false; break; }
          for (let dy = 0; dy < span; dy++) for (let dx = 0; dx < span; dx++) taken[spot.row + dy][spot.column + dx] = true;
          positions.push(spot);
        }
        if (!fits) continue;
        const unused = rows * columns - cells;
        const score = cellWidth * cellWidth * cells / RATIO;
        if (!best || score > best.score || (score === best.score && unused < best.unused)) {
          best = { score, unused, rows, columns, cellWidth, positions };
        }
      }
    }
    return best;
  }

  function orderedCams() {
    const pos = new Map(ctx.order.map((h, i) => [h, i]));
    const rank = (c) => (c.owner != null && pos.has(String(c.owner)) ? pos.get(String(c.owner)) : Infinity);
    const selfHandle = ctx.native.selfHandle();
    return [...cams.values()]
      .filter((c) => !(ctx.hideSelf && selfHandle != null && c.owner != null &&
        String(c.owner) === String(selfHandle)))
      .filter((c) => !(c.owner != null && ctx.hiddenUsers?.has(String(c.owner))))
      .sort((a, b) => (rank(a) - rank(b)) || (a.seq - b.seq) || 0);
  }

  // Safe to call as often as you like: it only does work when size, order or the number of tiles changed.
  ctx.layoutCams = () => {
    const ui = ctx.ui;
    if (!ui) return;
    const selfHandle = ctx.native.selfHandle();
    for (const tile of cams.values()) {
      tile.node.hidden = !!(ctx.hideSelf && selfHandle != null && tile.owner != null &&
        String(tile.owner) === String(selfHandle));
    }
    const tiles = orderedCams();
    if (!tiles.length) { layoutKey = ''; return; }

    const style = getComputedStyle(ui.cams);
    const x = parseFloat(style.paddingLeft) || 0;
    const y = parseFloat(style.paddingTop) || 0;
    const w = Math.round(ui.cams.clientWidth - x - (parseFloat(style.paddingRight) || 0));
    const h = Math.round(ui.cams.clientHeight - y - (parseFloat(style.paddingBottom) || 0));
    if (w <= 0 || h <= 0) return;

    // Sizes belong to primary layout slots, not individual cameras. orderedCams() follows
    // ctx.order (speaking, camera time and messages), so the leading users receive the larger slots.
    const spans = tiles.map((_, i) => [3, 2, 2, 2][i] || 1);

    const key = `${w}x${h}|${ctx.hideSelf ? 'hide-self|' : ''}${tiles.map((t, i) => `${t.seq}:${t.owner ?? 'unknown'}:${spans[i]}`).join(',')}`;
    if (key === layoutKey) return;
    const best = fitGrid(w, h, spans);
    if (!best) return;
    layoutKey = key;

    const cellHeight = best.cellWidth / RATIO;
    const left = x;
    const top = y + h - best.rows * cellHeight;
    const px = (v) => `${Math.round(v * 100) / 100}px`;
    ui.cams.classList.add('relayout');
    tiles.forEach((tile, i) => {
      const { row, column, span } = best.positions[i];
      const s = tile.node.style;
      const tileWidth = span * best.cellWidth;
      const tileHeight = span * cellHeight;
      s.left = px(Math.max(x, Math.min(x + w - tileWidth, left + column * best.cellWidth)));
      s.top = px(Math.max(y, Math.min(y + h - tileHeight, top + row * cellHeight)));
      s.width = px(Math.min(w, tileWidth));
      s.height = px(Math.min(h, tileHeight));
    });
    // Disable geometry transitions while applying a ranked layout. CSS transitions can otherwise
    // interpolate multiple properties from old positions and temporarily overlap/float tiles.
    void ui.cams.offsetWidth;
    requestAnimationFrame(() => ui.cams.classList.remove('relayout'));
  };

  // ---- Keeping tiles in step with the site's <video> elements (called every 1000 ms) ----
  function applyOwner(cam, source) {
    const owner = ownerOf(source, cam.anchor);
    cam.owner = owner;
    const id = owner ?? source.srcObject.id;
    cam.node.dataset.id = `cam:${id}`;
    if (owner) cam.node.dataset.user = owner; else delete cam.node.dataset.user;
    const role = owner ? ctx.roleOf(owner) : null;
    cam.node.dataset.role = role || '';
    cam.label.className = `nick${role ? ` role-${role}` : ''}`;
    const text = owner ? ctx.nameOf(owner) : 'unmatched camera';
    if (cam.name.textContent !== text) cam.name.textContent = text;
    cam.centerActions.hidden = owner == null;
    cam.hoverControls.hidden = owner == null;
    cam.muted.hidden = owner == null;

    syncActions(cam);
    syncLevel(cam);
  }

  const presence=()=>window.DZVCameraPresence;
  function syncLevel(cam){
    const own=cam.owner==null?null:ctx.users.get(String(cam.owner));
    const p=presence()?.player(ctx.gamePresence,own);
    const me=presence()?.player(ctx.gamePresence,ctx.users.get(String(ctx.selfHandle)));
    const other=cam.owner!=null&&String(cam.owner)!==String(ctx.selfHandle);
    const label=p?'LV '+p.level:'';
    cam.levelBadge.hidden=!label;
    if(cam.levelText.textContent!==label)cam.levelText.textContent=label;
    cam.health.hidden=p?.health==null;
    if(p?.health!=null){cam.healthFill.style.width=p.health+'%';cam.health.title='Health '+p.health+'%';cam.health.setAttribute('aria-label',cam.health.title);}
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

  ctx.syncCams = (now) => {
    const ui = ctx.ui;
    if (!ui) return;
    const dt = Math.min((now - lastSync) / 1000, 2);
    lastSync = now;

    const hasLiveStream = (video) => {
      const stream = video.srcObject;
      if (!stream || typeof stream.getTracks !== 'function') return false;
      if (stream.active === false) return false;
      const tracks = stream.getTracks();
      return tracks.length > 0 && tracks.some((track) => track.readyState !== 'ended');
    };

    const live = new Set();
    for (const video of document.querySelectorAll('video')) {
      if (hasLiveStream(video)) live.add(video);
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
        changed = true;
        ctx.speakersDirty = true;
      }
    }
    for (const source of live) {
      let cam = cams.get(source);
      if (!cam) {
        const box = node('div', 'cam', '');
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
        video.style.setProperty('object-fit', 'cover', 'important');
        const label = el('span', 'nick');
        const name = el('span', 'cam-name');
        const levelBadge=el('div','cam-level');levelBadge.hidden=true;
        const levelText=el('span','cam-level-text');
        const health=el('span','cam-health');health.hidden=true;health.setAttribute('role','img');
        const healthFill=el('span','cam-health-fill');health.append(healthFill);
        const levelRow=el('div','cam-level-row');levelRow.append(levelText,health);
        const location=el('span','cam-location');location.hidden=true;
        const locationText=el('span');location.append(ctx.icon('map-pin'),locationText);
        levelBadge.append(levelRow,location);
        const muted = el('span', 'cam-muted');
        muted.append(ctx.icon('volume-x'));
        muted.hidden = true;
        muted.title = 'Muted';
        label.append(name, muted);
        const hoverActions = el('div', 'cam-hover-actions');
        const muteButton = ctx.iconButton('volume-2', 'Mute user', 'ibtn glass cam-hover-mute');
        const hideButton = ctx.iconButton('eye-off', 'Hide user', 'ibtn glass cam-hover-hide');
        hoverActions.append(muteButton, hideButton);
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
        bottomControls.append(label);
        const centerActions=el('div','cam-center-actions');centerActions.hidden=true;
        const pmButton=ctx.iconButton('message','Private message','ibtn glass');
        const fightButton=ctx.iconButton('fight','Fight player','ibtn glass cam-game-action');
        const mugButton=ctx.iconButton('coin','Mug player','ibtn glass cam-game-action');
        const voteUp=ctx.iconButton('arrow-up','Upvote camera','ibtn glass cam-vote');
        const voteDown=ctx.iconButton('arrow-down','Downvote camera','ibtn glass cam-vote downvote');
        centerActions.append(pmButton,fightButton,mugButton,voteUp,voteDown);
        box.append(video, levelBadge, bottomControls, moderationActions, hoverControls, centerActions);
        ui.cams.append(box);
        cam = { node: box, video, anchor, originalStyle, label, name, levelBadge, muted, hoverControls, moderationActions, bottomControls, hoverActions, volume, volumeRange, muteButton, hideButton, closeCamera, kickUser, banUser, centerActions, pmButton,fightButton,mugButton,voteUp,voteDown,levelText,health,healthFill,location,locationText, seq: ++camSeq, owner: null, ownerAt: 0, ownerVersion: -1,
                lastLoud: 0, speaking: false, stream: null, audioTracks: -1 };
        muteButton.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (cam.owner != null) ctx.toggleUserMuted(cam.owner);
        });
        hideButton.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          if (cam.owner != null) ctx.toggleUserHidden(cam.owner);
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

      const stale = cam.ownerVersion !== ctx.usersVersion ||
        now - cam.ownerAt > (cam.owner == null ? UNMATCHED_RETRY_MS : OWNER_TTL_MS);
      if (stale) {
        const before = cam.owner;
        applyOwner(cam, source);
        cam.ownerAt = now;
        cam.ownerVersion = ctx.usersVersion;
        if (before !== cam.owner) {
          changed = true;
          ctx.speakersDirty = true;
        }
      }
      if (cam.owner != null) { const s = ctx.statsOf(cam.owner); if (s) s.camSec += dt; }
    }
    if (changed) { ctx.updateOrder(now); ctx.layoutCams(); }
  };

  // Mute / hide / volume controls follow the same state the member list shows.
  function syncActions(cam) {
    if (cam.owner == null) { cam.muted.hidden = true; cam.moderationActions.hidden = true; return; }
    const volume = ctx.userVolume(cam.owner);
    const hidden = ctx.hiddenUsers.has(String(cam.owner));
    cam.muted.hidden = volume !== 0;
    cam.hoverControls.hidden = false;
    cam.hoverActions.hidden = false;
    cam.volume.hidden = false;
    cam.volumeRange.value = String(volume);
    cam.muteButton.classList.toggle('on', volume === 0);
    ctx.setIcon(cam.muteButton, volume === 0 ? 'volume-x' : 'volume-2');
    ctx.setLabel(cam.muteButton, volume === 0 ? 'Unmute user' : 'Mute user');
    cam.hideButton.classList.toggle('on', hidden);
    const selfHandle = ctx.native.selfHandle();
    cam.moderationActions.hidden = !ctx.canModerateUser(cam.owner) || String(cam.owner) === String(selfHandle);
  }
  ctx.subscribe('people', () => { for (const cam of cams.values()) syncActions(cam); });

  ctx.onCleanup(() => {
    cams.forEach(disposeCam);
    cams.clear();
    audioContext?.close().catch(() => {});
    audioContext = null;
  });
})();
