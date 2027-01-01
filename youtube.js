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
  let hasPlaybackFrame=false,panelActive=false,canManage=false,requestBlockedUntil=0,lastRequestAt=-Infinity,requestedSocket=null;
  let refreshTimer = 0;
  let lastMutationAt=-Infinity,mutationBlockedUntil=0;
  let youtubeStatusTimer=0,addConfirmationTimer=0,pendingAddUntil=0;
  const setYoutubeStatus=(message,clearAfter=0)=>{
    ctx.clear(youtubeStatusTimer);youtubeStatusTimer=0;
    ctx.emit('youtube-status',message);
    if(clearAfter)youtubeStatusTimer=ctx.timeout(()=>{youtubeStatusTimer=0;ctx.emit('youtube-status','');},clearAfter);
  };
  const mutationWait=()=>Math.max(0,Math.ceil((Math.max(lastMutationAt+3000,lastRequestAt+3000,requestBlockedUntil,mutationBlockedUntil)-Date.now())/1000));
  const mutationAvailable=()=>connected()&&!requestPending&&mutationWait()===0;
  const mutationReady=()=>canManage&&connected()&&!requestPending&&mutationWait()===0;
  const explainMutation=(allowRequester=false)=>!allowRequester&&!canManage?"Operator role required.":!connected()?"Room connection unavailable.":requestPending?"Wait for the playlist response.":mutationWait()>0?"Please wait "+mutationWait()+"s before another YouTube action.":"Enter a video link or search name.";
  const pendingRemovals = new Map();
  // The native room.js keeps Self in a closure. A late injection can still
  // verify the joined room via window.wss and the enabled native composer.
  const connected = () => !ctx.nativeView && ctx.roomSocket?.readyState === 1 &&
    (ctx.selfHandle != null || (window.wss === ctx.roomSocket && document.getElementById('textarea')?.disabled === false));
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
    const actor = t.addedBy || source.addedBy || t.requester || source.requester || t.user || source.user || t.actor || source.actor;
    const actorName=typeof actor==='string'?actor:text(actor?.username||actor?.nick||actor?.name);
    const ownHandle=String(ctx.selfHandle??'');
    const ownActor=actorName.toLowerCase()==='you'&&ownHandle&&ctx.users?.has(ownHandle)?[ownHandle,ctx.users.get(ownHandle)]:null;
    const actorMatches=actorName?[...(ctx.users??[])].filter(([,user])=>
      [user?.username,user?.nick].some(name=>text(name).toLowerCase()===actorName.toLowerCase())):[];
    const actorMatch=ownActor||(actorMatches.length===1?actorMatches[0]:null);
    const handle = t.handle ?? source.handle ?? actor?.handle ?? actorMatch?.[0];
    const account=text(t.username || source.username || actor?.username || (handle!=null?ctx.users?.get(String(handle))?.username:'') || actorMatch?.[1]?.username);
    return {
      requesterUsername: /^[a-z0-9_.-]{1,64}$/i.test(account)&&account.toLowerCase()!=='guest'?account.toLowerCase():'',
      requesterHandle:handle!=null?String(handle):'',

      id, thumbnail: /^https:\/\/(?:i\.ytimg\.com|img\.youtube\.com)\//i.test(thumbnail) ? thumbnail : '', queueid: text(t.queueid ?? t.queueId ?? source.queueid ?? source.queueId),
      title: text(t.title || t.name || source.title || source.name),
      duration: Number(t.duration ?? source.duration) || 0,
      requester: text(t.username || source.username || t.nick || source.nick || (typeof actor === 'string' ? actor : actor?.username || actor?.nick || actor?.name)
        || (handle != null ? ctx.users?.get(String(handle))?.nick || ctx.users?.get(String(handle))?.username : '')),
    };
  };
  const requesterIdentity=t=>{
    const username=t.requesterUsername||'';
    const handle=t.requesterHandle;
    let user=handle?ctx.users?.get(String(handle)):null;
    if(user&&username&&text(user.username).toLowerCase()!==username)user=null;
    if(!user&&username)user=[...(ctx.users?.values()??[])].find(u=>text(u.username).toLowerCase()===username);
    if(!user&&!username&&t.requester){
      const name=text(t.requester).toLowerCase(),rows=[...(ctx.users?.values()??[])];
      const account=rows.filter(u=>text(u.username).toLowerCase()===name);
      const nick=rows.filter(u=>text(u.nick).toLowerCase()===name);
      user=account.length===1?account[0]:nick.length===1?nick[0]:null;
    }
    // The native playlist carries the account username, not a game nickname.
    // A departed DJ can still have a public cached profile image.
    if(!user&&username)user={username,avatar:1};
    return user;
  };
  const requesterKey=t=>{const u=requesterIdentity(t);return JSON.stringify([t.requester,t.requesterUsername,t.requesterHandle,u?.username,u?.avatar]);};
  const renderRequester=(node,t,prefix='',suffix='')=>{
    const key=requesterKey(t)+'|'+prefix+'|'+suffix;
    if(node.dataset.requesterKey===key)return;
    node.dataset.requesterKey=key;
    const user=requesterIdentity(t);
    const avatar=t.requester&&user?ctx.createAvatar?.(t.requester,user,'yt-requester-avatar'):null;
    node.replaceChildren(...(avatar?[avatar]:[]),el('span','yt-requester-text',t.requester?prefix+t.requester+suffix:suffix.replace(/^ · /,'')));
  };
  ctx.subscribe('people',()=>{dirty=true;});
  const valid = t => !!(t.id || t.queueid || t.title);
  const same = (a,b) => !!a && !!b && (a.queueid && b.queueid ? a.queueid === b.queueid :
    a.id && b.id ? a.id === b.id : !a.queueid && !b.queueid && !!a.title && a.title === b.title);
  const matchTrack=(needle,tracks)=>{
    const exact=tracks.find(track=>same(track,needle));
    if(exact)return exact;
    if(!needle?.title)return null;
    const title=needle.title.toLowerCase();
    const compatible=tracks.filter(track=>track.title?.toLowerCase()===title&&
      !(needle.queueid&&track.queueid&&needle.queueid!==track.queueid)&&
      !(needle.id&&track.id&&needle.id!==track.id));
    return compatible.length===1?compatible[0]:null;
  };
  const merge = (old, next) => Object.assign({}, old || {}, Object.fromEntries(Object.entries(next).filter(([,v]) => !!v)));
  const tracksOf = (m) => {
    const keys = ['tracks', 'playlist', 'items', 'queue', 'list'];
    for (const obj of [m, m.data, m.payload, m.room, m.youtube, m.playlist, m.data?.playlist]) {
      if (!obj || typeof obj !== 'object') continue;
      for (const key of keys) if (Array.isArray(obj[key])) return obj[key];
    }
    return null;
  };
  // Native playlist replies open a modal. The custom socket listener consumes
  // only those replies, so refresh on user-opened panels (never on join).
  const cancelRefresh = () => {
    ctx.clear(refreshTimer); refreshTimer = 0;
  };
  const clearRequest = () => {
    ctx.clear(requestExpiry); requestPending = false; requestSocket = null; dirty = true;
  };
  const requestPlaylist = () => {
    const ws = ctx.roomSocket;
    if(!canManage||!panelActive||!connected()||document.hidden||requestPending||Date.now()<requestBlockedUntil||Date.now()-lastRequestAt<15000||Date.now()-lastMutationAt<10000||Date.now()<mutationBlockedUntil)return false;
    cancelRefresh(); clearRequest();
    try {
      requestPending=true;requestSocket=ws;requestedSocket=ws;lastRequestAt=Date.now();dirty=true;
      ws.send(JSON.stringify({ stumble:'youtube', type:'playlist' }));
      if(requestPending) requestExpiry = ctx.timeout(() => {
        // No retry loop on a missing response. The user can refresh manually.
        requestBlockedUntil=Date.now()+30000;
        clearRequest();
      }, 5000);
      return true;
    } catch { clearRequest(); return false; }
  };
  const scheduleRefresh = (delay = 550) => {
    if(!canManage||!panelActive||!connected()||document.hidden||requestedSocket===ctx.roomSocket)return;
    if (requestPending) return;
    if (refreshTimer) return;
    refreshTimer = ctx.timeout(() => {
      refreshTimer = 0;
      if (panelActive && connected() && !state.loaded) requestPlaylist();
    }, delay);
  };
  const invalidate = () => { state.loaded = false; dirty = true; };
  const clearRemoval = key => {
    ctx.clear(pendingRemovals.get(key)); pendingRemovals.delete(key); dirty = true;
  };
  const clearRemovals = () => { for (const key of pendingRemovals.keys()) clearRemoval(key); };
  const sameIdentity=(handle,account)=>{
    const self=ctx.selfHandle==null?'':String(ctx.selfHandle);
    const ownerHandle=text(handle);
    if(self&&ownerHandle)return self===ownerHandle;
    const username=text(self?ctx.users?.get(self)?.username:'').toLowerCase();
    const ownerUsername=text(account).toLowerCase();
    return !!username&&!!ownerUsername&&username===ownerUsername;
  };
  const startedBySelf = track => sameIdentity(track?.requesterHandle,track?.requesterUsername);
  const hasRequesterIdentity=track=>!!(track?.requesterHandle||track?.requesterUsername);
  const attachRequester=(action)=>{
    const actor=action?.actor,handle=text(actor?.handle),username=text(actor?.user?.username||actor?.username).toLowerCase();
    if(action?.type!=='add'||!action.title||(!handle&&!username))return false;
    const matches=[...(state.current?[state.current]:[]),...state.queue]
      .filter(track=>track.title?.toLowerCase()===action.title.toLowerCase());
    if(matches.length!==1)return false;
    const track=matches[0],knownUser=track.requesterHandle?ctx.users?.get(track.requesterHandle):null;
    if(track.requesterHandle&&handle&&track.requesterHandle!==handle)return false;
    if(track.requesterUsername&&username&&track.requesterUsername.toLowerCase()!==username)return false;
    if(track.requesterUsername&&actor?.user?.username&&track.requesterUsername.toLowerCase()!==text(actor.user.username).toLowerCase())return false;
    if(knownUser?.username&&username&&text(knownUser.username).toLowerCase()!==username)return false;
    const next={};
    if(handle)next.requesterHandle=handle;
    if(username)next.requesterUsername=username;
    const name=text(actor?.name||actor?.user?.nick||username);
    if(name)next.requester=name;
    Object.assign(track,merge(track,next));
    return true;
  };
  const confirmOwnAdd=actor=>{
    if(!pendingAddUntil||Date.now()>pendingAddUntil||!sameIdentity(actor?.handle,actor?.user?.username||actor?.username))return false;
    pendingAddUntil=0;ctx.clear(addConfirmationTimer);addConfirmationTimer=0;
    setYoutubeStatus('Added to the YouTube playlist.',4000);
    return true;
  };
  const removeTrack = (track, allowRequester=false) => {
    const key = track?.queueid;
    if (!(mutationReady()||allowRequester&&startedBySelf(track)&&mutationAvailable()) || !key || pendingRemovals.has(key)) return false;
    const number = Number(key);
    const id = /^\d+$/.test(key) && Number.isSafeInteger(number) ? number : key;
    try {
      // Use the actual queue ID, not the YouTube video ID. Only the server
      // decides whether playback stops or advances to the next track.
      lastMutationAt=Date.now();cancelRefresh();
      pendingRemovals.set(key, ctx.timeout(() => clearRemoval(key), 5000));
      ctx.roomSocket.send(JSON.stringify({ stumble:'youtube', type:'remove', id }));
      invalidate();
      return true;
    } catch { clearRemoval(key); return false; }
  };
  const youtubeNotice=(ok,message)=>ctx.showNotice?.({label:'YouTube',ok,rows:[message]});
  ctx.youtubeControl=(action,value)=>{
    if(action==='mute'){
      ctx.youtubeVolume.set(0);youtubeNotice(true,'YouTube muted on this device.');return true;
    }
    if(action==='volume'){
      const level=Number(value);
      if(!Number.isInteger(level)||level<0||level>100){youtubeNotice(false,'Volume must be a whole number from 0 to 100.');return false;}
      ctx.youtubeVolume.set(level);youtubeNotice(true,'YouTube volume set to '+level+'%.');return true;
    }
    if(action!=='next'&&action!=='stop')return false;
    const current=state.current;
    if(!current){youtubeNotice(false,'No YouTube track is playing.');return false;}
    if(!current.queueid){youtubeNotice(false,'The current track has no removable queue ID.');return false;}
    if(action==='stop'&&!hasRequesterIdentity(current)){youtubeNotice(false,'The room did not provide requester details for this track, so ownership cannot be verified.');return false;}
    if(action==='stop'&&!startedBySelf(current)){youtubeNotice(false,'You can only stop a track you started.');return false;}
    if(action==='next'&&!canManage){youtubeNotice(false,'Operator role required to skip the current track.');return false;}
    if(!mutationAvailable()){youtubeNotice(false,explainMutation(action==='stop'));return false;}
    const sent=removeTrack(current,action==='stop');
    if(!sent){youtubeNotice(false,'YouTube control is unavailable right now.');return false;}
    youtubeNotice(true,action==='next'?'Skip requested.':'Stop requested.');
    return true;
  };
  ctx.requestYoutubePlaylist = requestPlaylist;
  // A request issued in custom view can reply while a native settings
  // dialog is open. It still belongs to the custom playlist, not the modal.
  ctx.isCustomYoutubeRequest = ws => requestPending && requestSocket === ws;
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
        const queuedTrack=matchTrack(incoming,state.queue);
        const index=queuedTrack?state.queue.indexOf(queuedTrack):-1;
        const queued = index === -1 ? null : state.queue.splice(index,1)[0];
        const changed = !same(current, incoming);
        state.current = merge(changed ? queued : merge(current,queued || {}), incoming);
        confirmOwnAdd(incoming);
        hasPlaybackFrame = true;
        state.startedAt = Date.now() - (Number(m.time) || 0) * 1000;
        reconcileVolume(true);
        if (changed) {
          if (current?.queueid) clearRemoval(current.queueid);
          if (!m.initial) { invalidate(); ctx.emit('youtube-started', state.current); }
        }
        break;
      }
      case 'stop':
        state.current = null; hasPlaybackFrame = true; state.startedAt = 0;
        if (current?.queueid) clearRemoval(current.queueid);
        invalidate();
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
        let i = state.current ? tracks.findIndex(t => same(t,state.current)) : -1;
        // Older play frames may omit queueid; native first-row metadata can
        // fill it in when titles agree and there is no conflicting identity.
        const first = tracks[0];
        if (i < 0 && state.current && first &&
          !(state.current.queueid && first.queueid) && !(state.current.id && first.id) &&
          state.current.title && state.current.title === first.title) i = 0;
        if (i >= 0) state.current = merge(tracks[i], state.current);
        // Native list row zero is playing, never an upcoming item. When a
        // newer play frame is already known, discard rows before that track.
        const queueStart = Math.max(1, i + 1);
        state.queue = tracks.slice(queueStart, queueStart + MAX_QUEUE);
        for (const key of pendingRemovals.keys())
          if (state.current?.queueid !== key && !state.queue.some(t => t.queueid === key)) clearRemoval(key);
        cancelRefresh(); clearRequest();
        state.loaded=true;
        break;
      }
      case 'add': {
        const t = toTrack(m);
        if (valid(t)) {
          if(same(current,t))state.current=merge(current,t);
          else {
            const queued=matchTrack(t,state.queue),i=queued?state.queue.indexOf(queued):-1;
            if(i>=0)state.queue[i]=merge(state.queue[i],t);
            else if(!same(current,t)&&state.queue.length<MAX_QUEUE)state.queue.push(t);
          }
          confirmOwnAdd(t);
        }
        invalidate();
        break;
      }
      case 'remove': {
        const gone = toTrack(m);
        if(!gone.queueid && m.id != null)gone.queueid=text(m.id);
        state.queue = state.queue.filter(t => !same(t,gone));
        if (gone.queueid && !same(current,gone)) clearRemoval(gone.queueid);
        invalidate();
        break;
      }
      default: return;
    }
    dirty = true;
    ctx.emit('youtube-state',state);
  });
  const reset = () => {
    state.current = null; state.queue = []; state.startedAt = 0; state.loaded = false;
    hasPlaybackFrame=false;panelActive=false;requestedSocket=null;lastRequestAt=-Infinity;requestBlockedUntil=0;lastMutationAt=-Infinity;mutationBlockedUntil=0;canManage=false;
    pendingAddUntil=0;ctx.clear(addConfirmationTimer);addConfirmationTimer=0;setYoutubeStatus('');
    cancelRefresh(); clearRequest(); clearRemovals();
    ctx.emit('youtube-state',state);
  };
  ctx.subscribe('reset',reset); ctx.subscribe('reset-youtube',reset);
  // A native server may send only a notice, not the complete queue delta.
  // Invalidate the displayed snapshot without issuing a follow-up request.
  // Collapsed and native views never issue background playlist requests.
  ctx.subscribe('chat',m => {
    if(m.stumble!=='sysmsg')return;
    const action=ctx.youtubeSystemAction?.(m.text,false,m);
    if(action){
      const attributed=attachRequester(action);
      if(action.type==='add')confirmOwnAdd(action.actor);
      invalidate();
      if(attributed)ctx.emit('youtube-state',state);
    }
    if((requestPending||Date.now()-Math.max(lastMutationAt,lastRequestAt)<15000)&&/too many|rate.limit|please wait|operator|permission|not allowed|denied/i.test(String(m.text))){
      requestBlockedUntil=mutationBlockedUntil=Date.now()+60000;clearRequest();cancelRefresh();dirty=true;
      pendingAddUntil=0;ctx.clear(addConfirmationTimer);addConfirmationTimer=0;
      setYoutubeStatus('Room refused or limited a YouTube request. Wait 60s before trying again.');
      ctx.emit('youtube-state',state);
    }
  });
  ctx.youtubeAdd = (value) => {
    value = text(value);
    if (!value || value.length>250 || !mutationReady()) {setYoutubeStatus(explainMutation());return false;}
    const video = value.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|v\/|shorts\/))([A-Za-z0-9_-]{11})/i);
    const start = value.match(/[?&](?:t|start)=([0-9]{1,6})/i);
    try {
      lastMutationAt=Date.now();cancelRefresh();
      ctx.roomSocket.send(JSON.stringify({ stumble: 'youtube', type: 'add', id: video ? video[1] : value, time: start ? Number(start[1]) : 0 }));
      pendingAddUntil=Date.now()+15000;ctx.clear(addConfirmationTimer);
      addConfirmationTimer=ctx.timeout(()=>{pendingAddUntil=0;addConfirmationTimer=0;},15000);
      setYoutubeStatus('Request sent to room.',8000);
      invalidate(); return true;
    } catch { setYoutubeStatus('Unable to send the YouTube request.');return false; }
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
    now.target = '_blank'; now.rel = 'noopener noreferrer'; window.DZVChatLinks?.bindWindow?.(now);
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
    const nowWrap = el('div', 'yt-now-wrap');
    const nowClose = ctx.iconButton('x', 'Remove current video / advance playlist', 'ibtn sm yt-now-close yt-head-close');
    nowClose.hidden = true;
    nowClose.onclick = () => { if (removeTrack(state.current)) { nowClose.disabled = true; railClose.disabled=true; } };
    nowWrap.append(now);
    head.append(nowClose);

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
    refresh.onclick = () => { requestPlaylist(); };
    queueHead.append(queueTitle, queueCount, refresh);
    const list = el('ol', 'yt-list');
    const empty = el('p', 'yt-empty', 'Nothing queued yet.');

    const section = el('section', 'yt sidebar-section'); section.dataset.section='playlist';
    const status=el('small','yt-status');status.setAttribute('role','status');
    section.append(head, nowWrap, form,status,queueHead, list, empty);

    // ---- Collapsed rail flyout (outside the clipped sidebar) ----
    const flyouts = el('div','yt-flyouts');
    const fly = el('div','yt-rail-popover'); fly.hidden = true;
    const volumePill = el('div','yt-volume-pill');
    const railMute = ctx.iconButton('volume-2','Mute YouTube','ibtn sm');
    const railClose=ctx.iconButton('x','Remove current video / advance playlist','ibtn sm yt-rail-close');
    railClose.hidden=true;railClose.onclick=()=>{if(removeTrack(state.current)){railClose.disabled=true;nowClose.disabled=true;}};
    const railRange = el('input','range yt-rail-volume');
    railRange.type='range'; railRange.min='0'; railRange.max='100'; railRange.step='1';
    railRange.setAttribute('aria-label','YouTube volume');
    const levelText = el('output','yt-level');
    volumePill.append(railMute,railClose,railRange,levelText);
    const quickForm = el('form','yt-add yt-quick-add'); quickForm.hidden=true;
    const quickInput = el('input','field'); quickInput.type='text'; quickInput.placeholder='YouTube link or song'; quickInput.autocomplete='off';
    quickInput.setAttribute('aria-label','Add a YouTube video');
    const quickSubmit = ctx.iconButton('plus','Add to playlist','ibtn sm accent'); quickSubmit.type='submit';
    quickForm.append(quickInput, quickSubmit);
    const permissionHint = el('small','yt-permission','Adding videos requires a room operator role.'); permissionHint.hidden=true;
    const quickStatus=el('small','yt-status');quickStatus.setAttribute('role','status');
    const preview=el('div','yt-rail-preview'), previewTitle=el('strong','');
    preview.hidden=true;
    preview.append(el('span','yt-thumb'),previewTitle);
    fly.append(preview,volumePill,quickForm,permissionHint,quickStatus);
    ctx.subscribe('youtube-status',msg=>{status.textContent=quickStatus.textContent=msg;});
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
      if(dirty){dirty=false;draw();}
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
      const changed = canAdd !== !!allowed;
      canAdd=!!allowed; canManage=canAdd; form.hidden=!canAdd;
      nowClose.hidden=railClose.hidden=!canAdd || !state.current;
      nowWrap.classList.toggle('can-manage', canAdd && !!state.current);
      if(changed){dirty=true;if(!canAdd){panelActive=false;cancelRefresh();clearRequest();}ctx.emit('youtube-access',canAdd);}
      for(const button of list.querySelectorAll('.yt-remove'))button.hidden=!canAdd;
      if(!fly.hidden){quickForm.hidden=!(adding&&canAdd);permissionHint.hidden=!(adding&&!canAdd);position();}
    };
    const hideNotice = () => {ctx.clear(noticeTimer);notice.hidden=true;announced=null;};
    const drawNotice = cur => {
      noticeTitle.textContent=cur.title || 'YouTube video';
      renderRequester(noticeBy,cur,'Queued by ',cur.requester?'':'Room playlist');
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
    const setPlaylistActive = value => {
      panelActive=!!value && expanded && canManage;
      if (!panelActive) { cancelRefresh(); return; }
      if(!state.loaded && requestedSocket!==ctx.roomSocket) scheduleRefresh(250);
    };
    const setExpanded = value => {
      if (expanded === !!value) return;
      expanded=!!value;closeFly();hideNotice();
      if(!expanded)setPlaylistActive(false);
    };
    ctx.subscribe('nativeView',show=>{
      closeFly();hideNotice();
      if(show){panelActive=false;cancelRefresh();}else reconcileVolume(true);
    });
    ctx.listen(window,'resize',position);
    ctx.listen(document,'visibilitychange',()=>{if(document.hidden){closeFly();hideNotice();cancelRefresh();}else reconcileVolume(true);});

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
      if(t.id)a.href = watchUrl(t.id); a.target = '_blank'; a.rel = 'noopener noreferrer'; window.DZVChatLinks?.bindWindow?.(a); a.title = t.title || 'YouTube video';
      const num = el('span', 'yt-num');
      const meta = el('span', 'yt-item-meta');
      meta.append(el('b', '', t.title || 'YouTube video'));
      if(t.requester||t.duration){const detail=el('small','yt-requester');renderRequester(detail,t,'',t.duration?(t.requester?' · ':'')+clock(t.duration):'');meta.append(detail);}
      a.append(num, thumb(t.id, 'yt-thumb sm',t.thumbnail), meta);
      li.append(a);
      if(t.queueid){
        const remove=ctx.iconButton('x','Remove from YouTube playlist','ibtn xs yt-remove');
        remove.hidden=!canAdd;
        remove.onclick=()=>{ if (removeTrack(t)) remove.disabled=true; };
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
      preview.hidden=!playing;
      previewTitle.textContent=cur?.title || 'YouTube video';
      if(playing && shownId!==(cur.thumbnail || cur.id))
        preview.firstChild.replaceWith(thumb(cur.id,'yt-thumb',cur.thumbnail));
      now.hidden = !playing; nowWrap.hidden = !playing;
      nowClose.hidden = railClose.hidden = !playing || !canAdd;
      nowClose.disabled = railClose.disabled = !cur?.queueid || !mutationReady() || pendingRemovals.has(cur.queueid);
      for(const b of [nowClose,railClose])ctx.setLabel(b, cur?.queueid ? 'Remove current video / advance playlist' : 'Open the Playlist tab to identify current video');
      nowWrap.classList.toggle('can-manage', playing && canAdd);
      if (playing) {
        nowTitle.textContent = cur.title || 'YouTube video';
        now.title = nowTitle.textContent;
        renderRequester(nowRequester,cur,'Queued by ');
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
        const signature=JSON.stringify(t)+'|'+requesterKey(t);
        if (!li || li.dataset.track!==signature) {if(li)li.remove();li=buildItem(t);li.dataset.track=signature;items.set(key,li);}
        const remove = li.querySelector('.yt-remove');
        if (remove) remove.disabled = !mutationReady() || pendingRemovals.has(t.queueid);
        li.firstChild.firstChild.textContent = String(i + 1);
        if (list.children[i] !== li) list.insertBefore(li, list.children[i] || null);
      });
      for (const [key, li] of items) if (!keep.has(key)) { li.remove(); items.delete(key); }
      queueCount.textContent = state.queue.length ? String(state.queue.length) : '';
      queueHead.hidden = false; list.hidden = state.queue.length === 0;
      if(!fly.hidden)position();
      const unavailable=!canManage;
      refresh.disabled=requestPending||unavailable||Date.now()<requestBlockedUntil||Date.now()-lastRequestAt<15000;
      ctx.setLabel(refresh,unavailable?'Playlist requires operator role':requestPending?'Loading playlist':'Refresh YouTube playlist (15-second cooldown)');
      empty.hidden = state.queue.length > 0 && state.loaded && !requestPending;
      empty.textContent = requestPending ? 'Loading playlist…' : unavailable ? (state.queue.length?'Showing known tracks · full queue not shared by the room.':'Room did not provide the queue to viewers. Now playing still updates.') : !state.loaded ? (state.queue.length ? 'Playlist may have changed. Refresh for the latest queue.' : 'Refresh to load the playlist.') : playing ? 'Nothing queued after this.' : 'Nothing playing or queued.';
    };

    // The progress bar moves smoothly on its own between 500 ms ticks (CSS transition); the text only changes per second.
    let lastText = '';
    ctx.tickYoutube = (now_ = Date.now()) => {
      reconcileVolume();
      if (dirty) { dirty = false; draw(); }
      refresh.disabled=!canManage||requestPending||Date.now()<requestBlockedUntil||Date.now()-lastRequestAt<15000||Date.now()-lastMutationAt<10000||Date.now()<mutationBlockedUntil;
      addButton.disabled=quickSubmit.disabled=!mutationReady();
      nowClose.disabled=railClose.disabled=!state.current?.queueid||!mutationReady()||pendingRemovals.has(state.current.queueid);
      for(const [key,li] of items){const button=li.querySelector(".yt-remove");if(button)button.disabled=!mutationReady()||pendingRemovals.has(key);}
      const cur = state.current;
      if (!cur) return;
      const elapsed = Math.max(0, (now_ - state.startedAt) / 1000);
      const label = cur.duration ? `${clock(Math.min(elapsed, cur.duration))} / ${clock(cur.duration)}` : clock(elapsed);
      if (label !== lastText) { lastText = label; nowTime.textContent = label; }
      barTrack.hidden = !cur.duration;
      if (cur.duration) barFill.style.transform = `scaleX(${clamp(elapsed / cur.duration, 0, 1).toFixed(3)})`;
    };

    draw();
    return { rail, section, addForm:form, flyouts, setExpanded, setPlaylistActive, setAccess, canAccess:()=>canManage, closeFly, hideNotice };
  };

  ctx.onCleanup(() => { cancelRefresh(); clearRequest(); clearRemovals();ctx.clear(addConfirmationTimer);setYoutubeStatus('');state.current = null; state.queue = []; delete ctx.tickYoutube; delete ctx.isCustomYoutubeRequest; });
})();
