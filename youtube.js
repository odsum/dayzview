// youtube.js — the room's YouTube playback and queue: state from the site's `youtube` frames, plus the sidebar section.
// Frame shapes seen so far: play {id,title,duration,time,queueid}, stop, playlist {tracks|playlist}. add/remove are
// handled defensively because their exact shape isn't confirmed (see README).
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { el, clamp } = ctx;

  const MAX_QUEUE = 200;
  const DEFAULT_VOLUME = 20;
  const VOLUME_KEY = 'dayzview.youtube.sessionVolume';
  const state = ctx.youtube = { current: null, queue: [], startedAt: 0, loaded: false };
  let dirty = true, requestPending = false, requestExpiry = 0, requestSocket = null;
  let hasPlaybackFrame = false;
  const text = (v) => String(v ?? '').trim();
  const watchUrl = (id) => `https://youtube.com/watch?v=${encodeURIComponent(id)}`;
  const videoId = value => /^[A-Za-z0-9_-]{11}$/.test(text(value)) ? text(value) : '';
  const clock = (s) => {
    s = Math.max(0, Math.round(Number(s) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
  };
  const trackObject = (t = {}) => {
    if (!t || typeof t !== 'object') return {};
    return [t.track, t.item, t.video, t.entry, t.queueItem, t.trackInfo]
      .find(v => v && typeof v === 'object') || t;
  };
  const toTrack = (t = {}) => {
    t = t && typeof t === 'object' ? t : {};
    const source = trackObject(t);
    const thumbnail = text(t.thumbnail || source.thumbnail);
    const fromThumb = thumbnail.match(/(?:^https?:\/\/(?:i|img)\.ytimg\.com|^https?:\/\/img\.youtube\.com)\/vi(?:_webp)?\/([A-Za-z0-9_-]{11})\//i)?.[1];
    const id = [t.videoId, t.video_id, t.videoid, source.videoId, source.video_id, source.videoid, source.id, t.id, fromThumb].map(videoId).find(Boolean) || '';
    const actor = t.addedBy || source.addedBy || t.user || source.user || t.actor || source.actor;
    const handle = t.handle ?? source.handle ?? actor?.handle;
    return {
      id, thumbnail: /^https:\/\/(?:i\.ytimg\.com|img\.youtube\.com)\//i.test(thumbnail) ? thumbnail : '', queueid: text(t.queueid ?? t.queueId ?? source.queueid ?? source.queueId),
      title: text(t.title || t.name || source.title || source.name),
      duration: Number(t.duration ?? source.duration) || 0,
      requester: text(t.username || source.username || t.nick || source.nick || (typeof actor === 'string' ? actor : actor?.username || actor?.nick || actor?.name)
        || (handle != null ? ctx.users?.get(String(handle))?.nick || ctx.users?.get(String(handle))?.username : '')),
    };
  };
  const valid = t => !!(t.id || t.queueid || t.title);
  const same = (a,b) => !!a && !!b && (a.queueid && b.queueid ? a.queueid === b.queueid :
    a.id && b.id ? a.id === b.id : !a.queueid && !b.queueid && !!a.title && a.title === b.title);
  const merge = (old, next) => Object.assign({}, old || {}, Object.fromEntries(Object.entries(next).filter(([,v]) => !!v)));
  const tracksOf = (m) => {
    const keys = ['tracks', 'playlist', 'items', 'queue', 'list'];
    for (const obj of [m, m.data, m.payload, m.room, m.youtube, m.playlist, m.data?.playlist]) {
      if (!obj || typeof obj !== 'object') continue;
      for (const key of keys) if (Array.isArray(obj[key])) return obj[key];
    }
    return null;
  };
  // Playlist is a native modal-opening command, NOT a background sync API.
  // A single explicit refresh click is the only way we request it.
  const clearRequest = () => {
    ctx.clear(requestExpiry); requestPending = false; requestSocket = null; dirty = true;
  };
  const requestPlaylist = () => {
    const ws = ctx.roomSocket;
    if (ctx.nativeView || ws?.readyState !== 1 || (requestPending && requestSocket === ws)) return false;
    clearRequest();
    try {
      requestPending = true; requestSocket = ws; dirty = true;
      ws.send(JSON.stringify({ stumble:'youtube', type:'playlist' }));
      if(requestPending)requestExpiry = ctx.timeout(clearRequest, 5000);
      return true;
    } catch { clearRequest(); return false; }
  };
  ctx.requestYoutubePlaylist = requestPlaylist;
  ctx.subscribe('connection', () => {
    if (ctx.roomSocket?.readyState !== 1) ctx.emit('reset-youtube');
  });

  // ---- Session volume: a new tab starts at 20%, changes survive track/player changes. ----
  const volumeNumber = v => v != null && v !== '' && Number.isFinite(Number(v)) ? clamp(v) : null;
  let volume = DEFAULT_VOLUME, lastVolume = DEFAULT_VOLUME;
  try {
    const saved = JSON.parse(sessionStorage.getItem(VOLUME_KEY) || 'null');
    volume = volumeNumber(saved?.level) ?? DEFAULT_VOLUME;
    lastVolume = volumeNumber(saved?.last) || DEFAULT_VOLUME;
  } catch {}
  const nativeSlider = () => document.getElementById('youtube-volume-slider');
  let lastPlayer = null, lastApplied = null;
  const reconcileVolume = (force = false) => {
    const slider = nativeSlider();
    if (slider && Number(slider.value) !== volume) slider.value = String(volume);
    const player = window.YouTubePlayer;
    if (!player || typeof player.setVolume !== 'function') { lastPlayer = null; return; }
    try {
      const actual = player.getVolume?.();
      if (force || player !== lastPlayer || lastApplied !== volume || (typeof actual === 'number' && Math.abs(actual-volume)>0.5)) {
        player.setVolume(volume); lastPlayer = player; lastApplied = volume;
      }
    } catch { lastPlayer = null; }
  };
  const setVolume = value => {
    const level = volumeNumber(value);
    if (level == null || level === volume) return;
    volume = level;
    if (level > 0) lastVolume = level;
    try { sessionStorage.setItem(VOLUME_KEY, JSON.stringify({level:volume,last:lastVolume})); } catch {}
    reconcileVolume(true);
    ctx.emit('youtube-volume', volume);
  };
  ctx.listen(document, 'input', e => { if (e.target === nativeSlider()) setVolume(e.target.value); });
  ctx.listen(document, 'change', e => { if (e.target === nativeSlider() && Number(e.target.value) !== volume) setVolume(e.target.value); });
  ctx.youtubeVolume = { get: () => volume, set: setVolume, toggle: () => setVolume(volume === 0 ? lastVolume : 0), reconcile: reconcileVolume };
  reconcileVolume();

  // ---- State ----
  ctx.subscribe('youtube', (m) => {
    const current = state.current;
    switch (m.type) {
      case 'play': {
        const incoming = toTrack(m);
        if (!valid(incoming)) return;
        const index = state.queue.findIndex(t => same(t, incoming));
        const queued = index === -1 ? null : state.queue.splice(index,1)[0];
        const changed = !same(current, incoming);
        state.current = merge(changed ? queued : merge(current,queued || {}), incoming);
        hasPlaybackFrame = true;
        state.startedAt = Date.now() - (Number(m.time) || 0) * 1000;
        reconcileVolume(true);
        if (!m.initial && changed) ctx.emit('youtube-started', state.current);
        break;
      }
      case 'stop':
        state.current = null; hasPlaybackFrame = true; state.startedAt = 0;
        break;
      case 'playlist': {
        const raw = tracksOf(m);
        if (!raw) return;
        const tracks = raw.map(toTrack).filter(valid);
        // Native room protocol: the first playlist row is the playing track.
        // Use it to hydrate a late-mounted extension; a known stop/play frame
        // takes precedence over a possibly stale playlist.
        if (!hasPlaybackFrame) {
          const first = tracks[0] || null;
          if (!same(current,first)){
            state.current = first;
            state.startedAt = first ? Date.now() : 0;
            if(first)try { state.startedAt -= (Number(window.YouTubePlayer?.getCurrentTime?.()) || 0) * 1000; } catch {}
          }
        }
        const i = state.current ? tracks.findIndex(t => same(t,state.current)) : -1;
        if (i >= 0) state.current = merge(tracks.splice(i,1)[0], state.current);
        state.queue = tracks.slice(0,MAX_QUEUE);
        state.loaded = true;
        clearRequest();
        break;
      }
      case 'add': {
        const t = toTrack(m);
        if (valid(t)) {
          const i = state.queue.findIndex(q => same(q,t));
          if (i >= 0) state.queue[i] = merge(state.queue[i],t);
          else if (!same(current,t) && state.queue.length < MAX_QUEUE) state.queue.push(t);
        }
        if (!t.queueid) state.loaded = false;
        break;
      }
      case 'remove': {
        const gone = toTrack(m);
        if(!gone.queueid && m.id != null)gone.queueid=text(m.id);
        const before=state.queue.length;
        state.queue = state.queue.filter(t => !same(t,gone));
        if (before===state.queue.length && !same(current,gone)) state.loaded=false;
        break;
      }
      default: return;
    }
    dirty = true;
    ctx.emit('youtube-state',state);
  });
  const reset = () => {
    state.current = null; state.queue = []; state.startedAt = 0; state.loaded = false;
    hasPlaybackFrame = false; clearRequest();
    ctx.emit('youtube-state',state);
  };
  ctx.subscribe('reset',reset); ctx.subscribe('reset-youtube',reset);
  // A native server may send only a notice, not the complete queue delta.
  // Mark cached rows as needing refresh rather than guessing a queue ID or
  // automatically triggering the site's YouTube Search modal.
  ctx.subscribe('chat',m => {
    if (m.stumble === 'sysmsg' && ctx.youtubeSystemAction?.(m.text)) { state.loaded=false; dirty=true; }
  });
  ctx.youtubeAdd = (value) => {
    value = text(value);
    if (!value || ctx.roomSocket?.readyState !== 1 || ctx.selfHandle == null) return false;
    const video = value.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/))([A-Za-z0-9_-]{11})/i);
    const start = value.match(/[?&](?:t|start)=([0-9]{1,6})/i);
    try {
      ctx.roomSocket.send(JSON.stringify({ stumble: 'youtube', type: 'add', id: video ? video[1] : value, time: start ? Number(start[1]) : 0 }));
      state.loaded=false; dirty=true; return true;
    } catch { return false; }
  };

  // ---- The brand mark: one small shape, recoloured by CSS (grey while nothing plays) ----
  const NS = 'http://www.w3.org/2000/svg';
  function logo() {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 68 48');
    svg.setAttribute('class', 'yt-logo');
    svg.setAttribute('aria-hidden', 'true');
    const bg = document.createElementNS(NS, 'rect');
    bg.setAttribute('width', '68'); bg.setAttribute('height', '48'); bg.setAttribute('rx', '14');
    bg.setAttribute('class', 'yt-logo-bg');
    const tri = document.createElementNS(NS, 'path');
    tri.setAttribute('d', 'M27 14l17 10-17 10z'); tri.setAttribute('fill', '#fff');
    svg.append(bg, tri);
    return svg;
  }

  function thumb(id, cls, thumbnail) {
    const box = el('span', cls);
    if (!id && !thumbnail) return box;
    const img = el('img');
    img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onload = () => box.classList.add('has-image');
    img.onerror = () => img.remove();
    img.src = thumbnail || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
    box.append(img);
    return box;
  }

  // ---- Section (built once by sidebar.js) ----
  ctx.buildYoutube = () => {
    const rail = el('button', 'yt-rail inactive');
    rail.type = 'button'; rail.setAttribute('aria-expanded','false');
    rail.append(logo());

    // header: brand, title, volume
    const head = el('div', 'yt-head');
    const title = el('b', 'yt-title', 'YouTube');
    const muteButton = ctx.iconButton('volume-2', 'Mute YouTube', 'ibtn sm');
    const range = el('input', 'range yt-volume');
    range.type = 'range'; range.min = '0'; range.max = '100'; range.step = '1';
    range.setAttribute('aria-label', 'YouTube volume');
    const headLogo = el('span', 'yt-head-logo inactive');
    headLogo.append(logo());
    head.append(headLogo, title, range, muteButton);

    // now playing
    const now = el('a', 'yt-now');
    now.target = '_blank'; now.rel = 'noopener noreferrer';
    const nowMeta = el('span', 'yt-meta');
    const nowTitle = el('b', 'yt-now-title');
    const nowTime = el('small', 'yt-now-time');
    const nowRequester = el('small', 'yt-requester');
    const barTrack = el('span', 'yt-bar');
    const barFill = el('i');
    barTrack.append(barFill);
    nowMeta.append(nowTitle, nowRequester, nowTime, barTrack);
    // const eq = el('span', 'yt-eq');
    // eq.append(el('i'), el('i'), el('i'));
    now.append(el('span', 'yt-thumb'), nowMeta);

    // add form
    const form = el('form', 'yt-add');
    const input = el('input', 'field');
    input.type = 'text'; input.placeholder = 'Add a video — link or search'; input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Add a YouTube video');
    const addButton = ctx.iconButton('plus', 'Add to playlist', 'ibtn sm accent');
    addButton.type = 'submit';
    form.append(input, addButton);
    form.onsubmit = (e) => {
      e.preventDefault();
      if (ctx.youtubeAdd(input.value)) { input.value = ''; return; }
      form.classList.remove('nope'); void form.offsetWidth; form.classList.add('nope');   // short shake: nothing was sent
    };
    form.addEventListener('animationend', () => form.classList.remove('nope'));

    // queue
    const queueHead = el('div', 'yt-queue-head');
    const queueTitle = el('span', '', 'Up next');
    const queueCount = el('span', 'yt-count');
    const refresh = ctx.iconButton('queue','Refresh YouTube playlist','ibtn xs');
    refresh.onclick = () => requestPlaylist();
    queueHead.append(queueTitle, queueCount, refresh);
    const list = el('ol', 'yt-list');
    const empty = el('p', 'yt-empty', 'Nothing queued yet.');

    const section = el('section', 'yt reveal');
    section.append(head, now, form, queueHead, list, empty);

    // ---- Collapsed rail flyout (outside the clipped sidebar) ----
    const flyouts = el('div','yt-flyouts');
    const fly = el('div','yt-rail-popover'); fly.hidden = true;
    const volumePill = el('div','yt-volume-pill');
    const railMute = ctx.iconButton('volume-2','Mute YouTube','ibtn sm');
    const railRange = el('input','range yt-rail-volume');
    railRange.type='range'; railRange.min='0'; railRange.max='100'; railRange.step='1';
    railRange.setAttribute('aria-label','YouTube volume');
    const levelText = el('output','yt-level');
    volumePill.append(railMute,railRange,levelText);
    const quickForm = el('form','yt-add yt-quick-add'); quickForm.hidden=true;
    const quickInput = el('input','field'); quickInput.type='text'; quickInput.placeholder='YouTube link or song'; quickInput.autocomplete='off';
    quickInput.setAttribute('aria-label','Add a YouTube video');
    const quickSubmit = ctx.iconButton('plus','Add to playlist','ibtn sm accent'); quickSubmit.type='submit';
    quickForm.append(quickInput, quickSubmit);
    const permissionHint = el('small','yt-permission','Adding videos requires a room operator role.'); permissionHint.hidden=true;
    fly.append(volumePill,quickForm,permissionHint);
    const notice = el('div','yt-rail-notice'); notice.hidden=true; notice.setAttribute('role','status');
    const noticeMeta = el('div','yt-notice-meta'), noticeTitle = el('b',''), noticeBy = el('small','');
    noticeMeta.append(el('small','yt-notice-kicker','NOW PLAYING'),noticeTitle,noticeBy);
    notice.append(el('span','yt-thumb'),noticeMeta);
    flyouts.append(fly,notice);

    let expanded = false, adding = false, canAdd = false, hideTimer = 0, noticeTimer = 0, announced = null;
    const railVisible = () => !expanded && !ctx.nativeView && !document.hidden && rail.getBoundingClientRect().height > 0;
    const position = () => {
      const parent = flyouts.parentElement;
      if (!parent || !railVisible()) return;
      const bounds = parent.getBoundingClientRect(), anchor = rail.getBoundingClientRect();
      const top = Math.max(3, anchor.top - bounds.top);
      const limit = Math.max(3, bounds.height - 4);
      if (!fly.hidden) fly.style.top = `${Math.min(top,Math.max(3,limit-fly.offsetHeight))}px`;
      if (!notice.hidden) {
        const above = Math.max(3,top-notice.offsetHeight-6);
        const after = fly.hidden ? top : Math.min(top,Math.max(3,limit-fly.offsetHeight))+fly.offsetHeight+6;
        notice.style.top = `${after+notice.offsetHeight<=limit?after:fly.hidden?Math.max(3,limit-notice.offsetHeight):above}px`;
      }
    };
    const closeFly = () => {
      ctx.clear(hideTimer); adding=false; fly.hidden=true; quickForm.hidden=true; permissionHint.hidden=true;
      rail.setAttribute('aria-expanded','false'); position();
    };
    const showFly = (add = false) => {
      if (!railVisible()) return;
      ctx.clear(hideTimer);
      if(add) adding=true;
      fly.hidden=false; quickForm.hidden=!(adding && canAdd);
      permissionHint.hidden=!(adding && !canAdd);
      rail.setAttribute('aria-expanded','true');
      position();
      if(add && canAdd) quickInput.focus();
    };
    const scheduleHide = () => {
      ctx.clear(hideTimer);
      hideTimer=ctx.timeout(()=>{
        if(!adding && !rail.matches(':hover,:focus') && !fly.matches(':hover,:focus-within')) closeFly();
      },180);
    };
    rail.addEventListener('pointerenter',()=>showFly());
    rail.addEventListener('pointerleave',scheduleHide);
    rail.addEventListener('focus',()=>showFly());
    rail.addEventListener('blur',scheduleHide);
    rail.onclick=()=>{ if(adding)closeFly();else showFly(true); };
    fly.addEventListener('pointerenter',()=>ctx.clear(hideTimer));
    fly.addEventListener('pointerleave',scheduleHide);
    fly.addEventListener('focusout',scheduleHide);
    // Shadow-DOM controls must not activate the native page's Enter handlers.
    for(const node of [fly,section]) for(const event of ['keydown','keypress','keyup'])
      node.addEventListener(event,e=>{ if(e.key==='Escape' && node===fly){rail.focus();closeFly();} e.stopPropagation(); });
    ctx.listen(window,'pointerdown',e=>{
      if(fly.hidden)return;
      const path=e.composedPath();
      if(!path.includes(fly)&&!path.includes(rail))closeFly();
    },true);
    quickForm.onsubmit=e=>{
      e.preventDefault();
      if(canAdd && ctx.youtubeAdd(quickInput.value)){quickInput.value='';closeFly();}
      else {quickForm.classList.remove('nope');void quickForm.offsetWidth;quickForm.classList.add('nope');}
    };
    quickForm.addEventListener('animationend',()=>quickForm.classList.remove('nope'));
    const setAccess = allowed => {
      canAdd=!!allowed; form.hidden=!canAdd;
      for(const button of list.querySelectorAll('.yt-remove'))button.hidden=!canAdd;
      if(!fly.hidden){quickForm.hidden=!(adding&&canAdd);permissionHint.hidden=!(adding&&!canAdd);position();}
    };
    const hideNotice = () => {ctx.clear(noticeTimer);notice.hidden=true;announced=null;};
    const drawNotice = cur => {
      noticeTitle.textContent=cur.title || 'YouTube video';
      noticeBy.textContent=cur.requester ? `Queued by ${cur.requester}` : 'Room playlist';
    };
    ctx.subscribe('youtube-started',cur=>{
      if(!railVisible())return;
      hideNotice(); announced=cur;
      notice.firstChild.replaceWith(thumb(cur.id,'yt-thumb',cur.thumbnail));
      drawNotice(cur);notice.hidden=false;position();
      noticeTimer=ctx.timeout(hideNotice,7000);
    });
    ctx.subscribe('youtube-state',s=>{
      if(!s.current){hideNotice();return;}
      if(announced && same(announced,s.current)){
        if(announced.id!==s.current.id||announced.thumbnail!==s.current.thumbnail)notice.firstChild.replaceWith(thumb(s.current.id,'yt-thumb',s.current.thumbnail));
        announced=s.current;drawNotice(s.current);
      }
    });
    const setExpanded = value => {
      expanded=!!value;closeFly();hideNotice();
    };
    ctx.subscribe('nativeView',show=>{closeFly();hideNotice();if(!show)reconcileVolume(true);});
    ctx.listen(window,'resize',position);
    ctx.listen(document,'visibilitychange',()=>{if(document.hidden){closeFly();hideNotice();}else reconcileVolume(true);});

    // Both volume controls are views of a single session value.
    const syncVolume = level => {
      for(const slider of [range,railRange]) if(Number(slider.value)!==level)slider.value=String(level);
      levelText.textContent=`${level}%`;
      for(const button of [muteButton,railMute]){
        button.classList.toggle('on',level===0);
        button.setAttribute('aria-pressed',String(level===0));
        ctx.setIcon(button,level===0?'volume-x':'volume-2');
        ctx.setLabel(button,level===0?'Unmute YouTube':'Mute YouTube');
      }
    };
    range.oninput=()=>setVolume(range.value); railRange.oninput=()=>setVolume(railRange.value);
    muteButton.onclick=railMute.onclick=()=>ctx.youtubeVolume.toggle();
    ctx.subscribe('youtube-volume',syncVolume);syncVolume(volume);

    // ---- drawing ----
    const items = new Map();   // key -> <li>
    const buildItem = (t) => {
      const li = el('li', 'yt-item');
      const a = el('a', 'yt-item-link');
      if(t.id)a.href = watchUrl(t.id); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = t.title || 'YouTube video';
      const num = el('span', 'yt-num');
      const meta = el('span', 'yt-item-meta');
      meta.append(el('b', '', t.title || 'YouTube video'));
      const detail=[t.duration ? clock(t.duration) : '',t.requester].filter(Boolean).join(' · ');
      if(detail) meta.append(el('small', '', detail));
      a.append(num, thumb(t.id, 'yt-thumb sm',t.thumbnail), meta);
      li.append(a);
      if(t.queueid){
        const remove=ctx.iconButton('x','Remove from YouTube playlist','ibtn xs yt-remove');
        remove.hidden=!canAdd;
        remove.onclick=()=>{
          if(!canAdd || ctx.roomSocket?.readyState!==1 || ctx.selfHandle==null)return;
          const n=Number(t.queueid);
          const id=/^\d+$/.test(t.queueid)&&Number.isSafeInteger(n)?n:t.queueid;
          try {ctx.roomSocket.send(JSON.stringify({stumble:'youtube',type:'remove',id}));state.loaded=false;dirty=true;}catch{}
        };
        li.append(remove);
      }
      return li;
    };
    let shownId = null;
    const draw = () => {
      const cur = state.current;
      const playing = !!cur;
      rail.classList.toggle('inactive', !playing);
      headLogo.classList.toggle('inactive', !playing);
      section.classList.toggle('playing', playing);
      title.textContent = playing ? 'Now playing' : 'YouTube';
      if (playing && cur.id) now.href=watchUrl(cur.id); else now.removeAttribute('href');
      ctx.setLabel(rail, playing ? `YouTube · ${cur.title || 'Now playing'} · Add video or change volume` : 'YouTube · Add video or change volume');
      now.hidden = !playing;
      if (playing) {
        nowTitle.textContent = cur.title || 'YouTube video';
        now.title = nowTitle.textContent;
        nowRequester.textContent=cur.requester ? `Queued by ${cur.requester}` : '';
        if (shownId !== (cur.thumbnail || cur.id)) {                               // new video: new thumbnail, bar restarts
          shownId = cur.thumbnail || cur.id;
          now.firstChild.replaceWith(thumb(cur.id, 'yt-thumb',cur.thumbnail));
          // now.firstChild.append(eq);
        }
      } else shownId = null;

      const keep = new Set();
      state.queue.forEach((t, i) => {
        const key = t.queueid || `${t.id || t.title}#${i}`;
        keep.add(key);
        let li = items.get(key);
        const signature=JSON.stringify(t);
        if (!li || li.dataset.track!==signature) {if(li)li.remove();li=buildItem(t);li.dataset.track=signature;items.set(key,li);}
        li.firstChild.firstChild.textContent = String(i + 1);
        if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
      });
      for (const [key, li] of items) if (!keep.has(key)) { li.remove(); items.delete(key); }
      queueCount.textContent = state.queue.length ? String(state.queue.length) : '';
      queueHead.hidden = false; list.hidden = state.queue.length === 0;
      refresh.disabled = requestPending;
      empty.hidden = state.queue.length > 0 && state.loaded && !requestPending;
      empty.textContent = requestPending ? 'Loading playlist…' : !state.loaded ? (state.queue.length ? 'Playlist may have changed. Refresh for the latest queue.' : 'Refresh to load the playlist.') : playing ? 'Nothing queued after this.' : 'Nothing playing or queued.';
    };

    // The progress bar moves smoothly on its own between 500 ms ticks (CSS transition); the text only changes per second.
    let lastText = '';
    ctx.tickYoutube = (now_ = Date.now()) => {
      reconcileVolume();
      if (dirty) { dirty = false; draw(); }
      const cur = state.current;
      if (!cur) return;
      const elapsed = Math.max(0, (now_ - state.startedAt) / 1000);
      const label = cur.duration ? `${clock(Math.min(elapsed, cur.duration))} / ${clock(cur.duration)}` : clock(elapsed);
      if (label !== lastText) { lastText = label; nowTime.textContent = label; }
      barTrack.hidden = !cur.duration;
      if (cur.duration) barFill.style.transform = `scaleX(${clamp(elapsed / cur.duration, 0, 1).toFixed(3)})`;
    };

    draw();
    return { rail, section, addForm:form, flyouts, setExpanded, setAccess, closeFly, hideNotice };
  };

  ctx.onCleanup(() => { state.current = null; state.queue = []; delete ctx.tickYoutube; });
})();
