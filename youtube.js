// youtube.js — the room's YouTube playback and queue: state from the site's `youtube` frames, plus the sidebar section.
// Frame shapes seen so far: play {id,title,duration,time,queueid}, stop, playlist {tracks|playlist}. add/remove are
// handled defensively because their exact shape isn't confirmed (see README).
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { el, clamp } = ctx;

  const MAX_QUEUE = 200;
  const state = ctx.youtube = { current: null, queue: [], startedAt: 0 };
  let dirty = true;

  const text = (v) => String(v ?? '').trim();
  const watchUrl = (id) => `https://youtube.com/watch?v=${encodeURIComponent(id)}`;
  const clock = (s) => {
    s = Math.max(0, Math.round(Number(s) || 0));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}` : `${m}:${String(r).padStart(2, '0')}`;
  };
  const trackObject = (t = {}) => {
    if (!t || typeof t !== 'object') return {};
    return [t.track, t.item, t.video, t.entry, t.queueItem, t.trackInfo]
      .find((v) => v && typeof v === 'object' && (v.id || v.videoId || v.title || v.name)) || t;
  };
  const toTrack = (t = {}) => {
    const source = trackObject(t);
    return {
      id: text(t.id || t.videoId || source.id || source.videoId || source.video_id),
      queueid: text(t.queueid ?? t.queueId ?? source.queueid ?? source.queueId),
      title: text(t.title || t.name || source.title || source.name) || 'YouTube video',
      duration: Number(t.duration ?? source.duration) || 0,
    };
  };
  const same = (a, b) => (a.queueid && b.queueid ? a.queueid === b.queueid : !!a.id && a.id === b.id);
  const tracksOf = (m) => {
    const keys = ['tracks', 'playlist', 'items', 'queue', 'list'];
    for (const key of keys) if (Array.isArray(m[key])) return m[key];
    for (const container of [m.data, m.payload, m.room, m.youtube]) {
      if (!container || typeof container !== 'object') continue;
      for (const key of keys) if (Array.isArray(container[key])) return container[key];
      if (Array.isArray(container.tracks)) return container.tracks;
      if (container.playlist && typeof container.playlist === 'object' && Array.isArray(container.playlist.tracks)) return container.playlist.tracks;
    }
    if (m.playlist && typeof m.playlist === 'object') {
      for (const key of keys) if (Array.isArray(m.playlist[key])) return m.playlist[key];
    }
    return [];
  };

  // ---- State ----
  ctx.subscribe('youtube', (m) => {
    const current = state.current;
    switch (m.type) {
      case 'play': {
        const next = toTrack(m);
        state.current = next;
        state.startedAt = Date.now() - (Number(m.time) || 0) * 1000;
        const i = state.queue.findIndex((t) => same(t, next));
        if (i !== -1) state.queue.splice(i, 1);                 // it left the queue to play
        break;
      }
      case 'stop': state.current = null; break;
      case 'playlist':
        state.queue = tracksOf(m).map(toTrack).filter((t) => t.id && !(current && same(t, current))).slice(0, MAX_QUEUE);
        break;
      case 'add': {
        const t = toTrack(trackObject(m.track || m.item || m.video || m.entry || m.queueItem || m));
        if (t.id && !state.queue.some((q) => same(q, t)) && state.queue.length < MAX_QUEUE) state.queue.push(t);
        break;
      }
      case 'remove': {
        const gone = toTrack(m);
        state.queue = state.queue.filter((t) => !same(t, gone));
        break;
      }
      default: return;
    }
    dirty = true;
  });
  ctx.subscribe('reset', () => { state.current = null; state.queue = []; dirty = true; });

  // Adding goes through the site's own `youtube` add frame. A URL is reduced to its video id; anything else is sent as a search.
  ctx.youtubeAdd = (value) => {
    value = text(value);
    if (!value) return false;
    const video = value.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/))([A-Za-z0-9_-]{11})/i);
    const start = value.match(/[?&](?:t|start)=([0-9]{1,6})/i);
    const sent = ctx.SUI.send({ stumble: 'youtube', type: 'add', id: video ? video[1] : value, time: start ? Number(start[1]) : 0 });
    if (sent) ctx.timeout(() => ctx.SUI.send({ stumble: 'youtube', type: 'playlist' }), 900);
    return sent;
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

  function thumb(id, cls) {
    const box = el('span', cls);
    if (!id) return box;
    const img = el('img');
    img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.referrerPolicy = 'no-referrer';
    img.onload = () => box.classList.add('has-image');
    img.onerror = () => img.remove();
    img.src = `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
    box.append(img);
    return box;
  }

  // ---- Section (built once by sidebar.js) ----
  ctx.buildYoutube = () => {
    const rail = el('a', 'yt-rail inactive');
    rail.target = '_blank'; rail.rel = 'noopener noreferrer';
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
    const barTrack = el('span', 'yt-bar');
    const barFill = el('i');
    barTrack.append(barFill);
    nowMeta.append(nowTitle, nowTime, barTrack);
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
    queueHead.append(queueTitle, queueCount);
    const list = el('ol', 'yt-list');
    const empty = el('p', 'yt-empty', 'Nothing queued yet.');

    const section = el('section', 'yt reveal');
    section.append(head, now, form, queueHead, list, empty);

    // ---- volume ----
    const volumeSlider = () => document.getElementById('youtube-volume-slider');
    const savedVolume = Number(ctx.store.get('YouTubeVolume', NaN));
    range.value = String(volumeSlider()?.value || (Number.isFinite(savedVolume) ? savedVolume : 100));
    let lastVolume = Number(range.value) || 100;
    const syncMute = () => {
      const muted = Number(range.value) === 0;
      muteButton.classList.toggle('on', muted);
      ctx.setIcon(muteButton, muted ? 'volume-x' : 'volume-2');
      ctx.setLabel(muteButton, muted ? 'Unmute YouTube' : 'Mute YouTube');
    };
    const applyVolume = (value, persist = true) => {
      const level = clamp(value);
      range.value = String(level);
      if (persist) {
        if (level > 0) lastVolume = level;
        ctx.store.set('YouTubeVolume', level);
      }
      window.YouTubePlayer?.setVolume?.(level);
      const native = volumeSlider();
      if (native) {
        native.value = String(level);
        native.dispatchEvent(new Event('input', { bubbles: true }));
        native.dispatchEvent(new Event('change', { bubbles: true }));
      }
      syncMute();
    };
    range.oninput = () => applyVolume(range.value);
    muteButton.onclick = () => {
      if (Number(range.value) === 0) applyVolume(lastVolume > 0 ? lastVolume : 100);
      else { lastVolume = Number(range.value) || lastVolume || 100; applyVolume(0, false); }
    };
    syncMute();

    // ---- drawing ----
    const items = new Map();   // key -> <li>
    const buildItem = (t) => {
      const li = el('li', 'yt-item');
      const a = el('a', 'yt-item-link');
      a.href = watchUrl(t.id); a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = t.title;
      const num = el('span', 'yt-num');
      const meta = el('span', 'yt-item-meta');
      meta.append(el('b', '', t.title));
      if (t.duration) meta.append(el('small', '', clock(t.duration)));
      a.append(num, thumb(t.id, 'yt-thumb sm'), meta);
      li.append(a);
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
      for (const link of [rail, now]) {
        if (playing && cur.id) link.href = watchUrl(cur.id); else link.removeAttribute('href');
      }
      ctx.setLabel(rail, playing ? `Watch: ${cur.title}` : 'YouTube is not playing');
      now.hidden = !playing;
      if (playing) {
        nowTitle.textContent = cur.title;
        now.title = cur.title;
        if (shownId !== cur.id) {                               // new video: new thumbnail, bar restarts
          shownId = cur.id;
          now.firstChild.replaceWith(thumb(cur.id, 'yt-thumb'));
          // now.firstChild.append(eq);
        }
      } else shownId = null;

      const keep = new Set();
      state.queue.forEach((t, i) => {
        const key = t.queueid || `${t.id}#${i}`;
        keep.add(key);
        let li = items.get(key);
        if (!li) items.set(key, li = buildItem(t));
        li.firstChild.firstChild.textContent = String(i + 1);
        if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
      });
      for (const [key, li] of items) if (!keep.has(key)) { li.remove(); items.delete(key); }
      queueCount.textContent = state.queue.length ? String(state.queue.length) : '';
      queueHead.hidden = list.hidden = state.queue.length === 0;
      empty.hidden = state.queue.length > 0;
      empty.textContent = playing ? 'Nothing queued after this.' : 'Nothing playing or queued.';
    };

    // The progress bar moves smoothly on its own between 250 ms ticks (CSS transition); the text only changes per second.
    let lastText = '';
    ctx.tickYoutube = (now_ = Date.now()) => {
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
    // Do not request the queue during initial injection. If the native room is already connected,
    // joined/live frames provide state; an enable-time request can race socket readiness and may
    // be interpreted as a YouTube action when the native player is already active.
    return { rail, section, addForm: form };
  };

  ctx.onCleanup(() => { state.current = null; state.queue = []; delete ctx.tickYoutube; });
})();
