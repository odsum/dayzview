// socket.js — taps the page's own WebSocket (no second connection, same session)
// and keeps the roster up to date. Everything else is passed on with ctx.emit (chat, youtube, topic, room, roster).
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, SUI } = ctx;
  const NativeWebSocket = window.WebSocket;
  const nativeSend = NativeWebSocket.prototype.send;

  const ROLE_LEVELS = { operator: 1, moderator: 2, super: 3, owner: 4, revoke: 0 };
  const ROLE_BY_LEVEL = { 1: 'operator', 2: 'mod', 3: 'super', 4: 'owner', 5: 'admin' };
  const roleOfUser = (u) => {
    if (!u) return null;
    const level = Number(u.mod);
    if (u.mod!=null && Number.isInteger(level)) return ROLE_BY_LEVEL[level]??null;
    for (const key of ['role', 'roleName', 'rank', 'type', 'permission']) {
      const value = typeof u[key] === 'string' ? u[key].toLowerCase().trim().replace(/[_\s-]+/g, '') : '';
      if (value === 'moderator') return 'mod';
      if (['operator', 'mod', 'super', 'owner'].includes(value)) return value;
    }
    return null;
  };

  function addUser(u) {
    if (!u || u.handle == null) return;
    const h = String(u.handle);
    users.set(h, { ...users.get(h), ...u });
  }

  const PRIVATE_FRAME_TYPES = new Set([
    'privmsg', 'pm', 'pms', 'pvt', 'pvts', 'pvtmsg', 'privatemsg', 'privatemessage', 'whisper',
  ]);
  const isPrivateFrame = m => {const type=String(m.stumble||'').toLowerCase();return PRIVATE_FRAME_TYPES.has(type)||/(?:^|[_-])(pvt|pm|private|whisper)(?:$|[_-])/.test(type);};
  // Updates the roster from one parsed frame.
  function applyFrame(m) {
    if (isPrivateFrame(m)) return;
    switch (m.stumble) {
      case 'joined': {
        users.clear();
        ctx.activity.clear();
        ctx.emit('reset');
        (m.userlist || []).forEach(addUser);
        addUser(m.self);
        ctx.selfHandle = m.self?.handle != null ? String(m.self.handle) : null;
        ctx.selfRole = roleOfUser(users.get(ctx.selfHandle));
        users.forEach((_, h) => ctx.statsOf(h, true));
        ctx.roomTopic = typeof m.room?.topic === 'string' ? m.room.topic : '';
        const roomNameColor = typeof m.room?.namebackgroundcolor === 'string' ? m.room.namebackgroundcolor.trim() : '';
        const roomBackgroundColor = typeof m.room?.backgroundcolor === 'string' ? m.room.backgroundcolor.trim() : '';
        const userNameColor = typeof m.self?.namebackgroundcolor === 'string' ? m.self.namebackgroundcolor.trim() : '';
        const userBackgroundColor = typeof m.self?.backgroundcolor === 'string' ? m.self.backgroundcolor.trim() : '';
        ctx.roomAccent = roomNameColor || roomBackgroundColor || userNameColor || userBackgroundColor || '';
        ctx.roomAccentSecondary = roomBackgroundColor || userBackgroundColor || roomNameColor || userNameColor || '';
        ctx.emit('topic', ctx.roomTopic);
        // The README documents joined.room.youtube; older notes had it at the top level, so accept both.
        const playing = m.youtube?.id ? m.youtube : m.room?.youtube;
        if (playing?.id) {
          const started=Date.parse(playing.started);
          const elapsed=Number.isFinite(started)?Math.max(0,(Date.now()-started)/1000):0;
          ctx.emit('youtube', { ...playing, type:'play', time:(Number(playing.time)||0)+elapsed, initial:true });
        }
        const queue = [m.room?.playlist,playing?.playlist,m.playlist,playing?.tracks,m.room?.youtube?.tracks,m.tracks].find(Array.isArray);
        if (Array.isArray(queue)) ctx.emit('youtube', { type: 'playlist', tracks: queue });
        break;
      }
      case 'join': {
        const handle = m.handle == null ? null : String(m.handle);
        const isNew = handle != null && !users.has(handle);
        addUser(m);
        if (handle != null) {ctx.statsOf(handle,true);ctx.pm?.peerJoin(handle);}
        if (isNew) ctx.emit('room', 'join', ctx.nameOf(handle), handle);
        break;
      }
      case 'nick':
        addUser({ handle: m.handle, nick: m.nick });
        break;
      case 'role': {
        if (m.handle == null) return;
        const type = typeof m.type === 'string' ? m.type.toLowerCase() : '';
        addUser({ handle: m.handle, role: type === 'revoke' ? null : type, mod: ROLE_LEVELS[type] ?? 0 });
        if (ctx.selfHandle != null && String(m.handle) === ctx.selfHandle) {
          ctx.selfRole = type === 'moderator' ? 'mod'
            : ['operator', 'mod', 'super', 'owner'].includes(type) ? type : null;
        }
        break;
      }
      case 'quit':
        if (m.handle != null) {
          const handle = String(m.handle);
          const name = ctx.nameOf(handle);
          const former = users.get(handle);
          const existed = users.delete(handle);
          ctx.activity.delete(handle);
          ctx.pm?.peerQuit(handle);
          if (existed) ctx.emit('room', 'quit', name, handle, former);
        }
        break;
      case 'kick': case 'kicked': case 'ban': case 'banned': case 'closed': case 'close': case 'camera_closed': case 'broadcast_closed':
        ctx.emit('moderation', m);
        return;
      case 'banlist':
        ctx.emit('banlist',Array.isArray(m.users)?m.users:[]);return;
      case 'msg': case 'sysmsg':
        ctx.emit('chat', m);
        return;
      case 'youtube':
        ctx.emit('youtube', m);
        return;
      case 'room':
        if (m.type === 'topic') {
          ctx.roomTopic = typeof m.topic === 'string' ? m.topic : '';
          ctx.emit('topic', ctx.roomTopic);
        }
        return;
      default:
        return;
    }
    ctx.usersVersion++;
    ctx.emit('roster');
  }

  function objectsDiffer(a, b) {
    try { return JSON.stringify(a) !== JSON.stringify(b); }
    catch {
      return !a || !b || Object.keys(b).some((key) => a[key] !== b[key]);
    }
  }

  let rosterSyncTimer = 0;
  const nativeMapGet = (map, key) => typeof map?.get === 'function'
    ? (map.get(key) ?? map.get(String(key)))
    : (map?.[key] ?? map?.[String(key)]);
  const nativeRoleOf = (u) => {
    if (!u) return null;
    const level = Number(u.mod);
    if (Number.isInteger(level) && ROLE_BY_LEVEL[level]) return ROLE_BY_LEVEL[level];
    for (const key of ['role', 'roleName', 'rank', 'type', 'permission']) {
      const value = typeof u[key] === 'string' ? u[key].toLowerCase().trim().replace(/[_\s-]+/g, '') : '';
      if (value === 'moderator') return 'mod';
      if (['operator', 'mod', 'super', 'owner'].includes(value)) return value;
    }
    return null;
  };
  function syncNativeRoster() {
    let changed = false;
    const site = window.StumbleChat;
    const nativeTopic = document.querySelector('.topic')?.textContent?.trim()
      || (typeof site?.Room?.topic === 'string' ? site.Room.topic.trim() : '');
    if (nativeTopic && nativeTopic !== ctx.roomTopic) {
      ctx.roomTopic = nativeTopic;
      ctx.emit('topic', ctx.roomTopic);
    }
    const nativeUsers = site?.Userlist?.User;
    if (nativeUsers && typeof nativeUsers.forEach === 'function') {
      nativeUsers.forEach((user, handle) => {
        if (handle == null || user == null) return;
        const h = String(handle);
        const before = users.get(h);
        const next = { ...(before || {}), ...user, handle: h };
        if (objectsDiffer(before, next)) changed = true;
        users.set(h, next);
      });
    }
    if (site?.Self?.handle != null) {
      const h = String(site.Self.handle);
      const nativeSelf = nativeMapGet(site?.Userlist?.User, h);
      const selfRole = nativeRoleOf({ ...(nativeSelf || {}), ...site.Self });
      if (ctx.selfHandle !== h) { ctx.selfHandle = h; changed = true; }
      if (ctx.selfRole !== selfRole) { ctx.selfRole = selfRole; changed = true; }
      const before = users.get(h);
      const next = { ...(before || {}), ...site.Self, handle: h };
      if (objectsDiffer(before, next)) changed = true;
      users.set(h, next);
    } else if (ctx.selfHandle == null) {
      ctx.selfRole = null;
    }

    document.querySelectorAll('#userlist li.bar[user-id], .bar[user-id]').forEach((bar) => {
      const h = bar.getAttribute('user-id');
      if (h == null) return;
      const nick = bar.querySelector('.nickname')?.textContent?.trim();
      const username = bar.querySelector('.username')?.textContent?.trim();
      const before = users.get(h);
      const next = { ...(before || {}), handle: h };
      if (nick) next.nick = nick;
      if (username && username !== 'guest') next.username = username;
      if (objectsDiffer(before, next)) changed = true;
      users.set(h, next);
    });

    if (changed) {
      users.forEach((_, h) => ctx.statsOf(h, true));
      ctx.usersVersion++;
      if (typeof ctx.updateOrder === 'function') ctx.updateOrder(Date.now());
      ctx.emit('roster');
    }
  }

  function scheduleNativeRosterSync() {
    clearTimeout(rosterSyncTimer);
    rosterSyncTimer = setTimeout(syncNativeRoster, 50);
  }

  // Observe the roster itself rather than every mutation in the entire room document.
  // If the list is mounted late, use a short-lived discovery observer and then detach it.
  syncNativeRoster();
  let rosterObserver = null;
  let discoveryObserver = null;
  const watchRoster = (list) => {
    if (!list || rosterObserver) return;
    rosterObserver = new MutationObserver(scheduleNativeRosterSync);
    rosterObserver.observe(list, { childList: true, subtree: true, characterData: true });
    discoveryObserver?.disconnect();
    discoveryObserver = null;
    scheduleNativeRosterSync();
  };
  const rosterList = document.querySelector('#userlist');
  if (rosterList) watchRoster(rosterList);
  else {
    discoveryObserver = new MutationObserver(() => {
      const list = document.querySelector('#userlist');
      if (list) watchRoster(list);
    });
    discoveryObserver.observe(document.documentElement || document, { childList: true, subtree: true });
  }

  const pendingCameraCloses=new Map();
  WebSocket.prototype.send = function (data) {
    if (typeof data === 'string') {
      try {
        const o = JSON.parse(data);
        if (o && typeof o.stumble === 'string') ctx.outSeen[o.stumble] = Object.keys(o);
        if(this===ctx.roomSocket&&o?.stumble==='close'&&o.handle!=null){
          for(const [h,t] of pendingCameraCloses)if(Date.now()-t>8000)pendingCameraCloses.delete(h);
          pendingCameraCloses.set(String(o.handle),Date.now());
        }
      } catch {}
    }
    return nativeSend.call(this, data);
  };

  const observedSockets = new WeakSet();
  function observeSocket(ws) {
    if (!ws || observedSockets.has(ws)) return;
    observedSockets.add(ws);
    SUI.url = String(ws.url || '').replace(/[?#].*$/, '');
    ctx.socket = ws;
    ws.addEventListener('message', (e) => {
      if (ctx.destroyed) return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (!m || typeof m.stumble !== 'string') return;
      ctx.socket = ws;
      if(m.stumble==='joined'){pendingCameraCloses.clear();ctx.roomSocket=ws;}
      ctx.seen[m.stumble] = Object.keys(m);
      // Private traffic is inbox-only in all layouts. Never retain its body in
      // diagnostic history or send it through the public/game event bus.
      if(isPrivateFrame(m)){
        if(ws===ctx.roomSocket&&ctx.selfHandle!=null)ctx.pm?.receive(m);
        return;
      }
      // Ignore YouTube traffic from unrelated sockets once the room is known.
      if (m.stumble === 'youtube' && ctx.roomSocket && ws !== ctx.roomSocket) return;
      // In the supplied room.js, a playlist response does nothing except
      // Modal.Create(7, tracks). DAYZVIEW renders those tracks itself. Prevent
      // that *one* native handler from opening a search modal in custom view.
      // Native-view requests pass normally; an outstanding custom request
      // can still complete while a different native dialog is being shown.
      if(ws===ctx.roomSocket && ctx.youtube && (!ctx.nativeView || ctx.isCustomYoutubeRequest?.(ws)) &&
        m.stumble==='youtube' && m.type==='playlist') e.stopImmediatePropagation?.();
      if(m.stumble==='banlist'){
        if(ws===ctx.roomSocket){if(!ctx.nativeView)e.stopImmediatePropagation?.();applyFrame(m);}
        return;
      }
      SUI.frames.push(m);
      if (SUI.frames.length > 300) SUI.frames.shift();
      ctx.listeners.forEach((fn) => { try { fn(m); } catch {} });
      if(ws===ctx.roomSocket&&['quit','unsubscribe','producers','publish','subscribe','join','joined'].includes(m.stumble))ctx.emit('broadcast',m);
      if(ws===ctx.roomSocket&&m.stumble==='unsubscribe'&&m.handle!=null){
        const h=String(m.handle),at=pendingCameraCloses.get(h);pendingCameraCloses.delete(h);
        if(at!=null&&Date.now()-at<=8000)ctx.emit('moderation',{stumble:'close',targetHandle:h,actorHandle:ctx.selfHandle});
      }
      applyFrame(m);
      if(m.stumble==='joined')ctx.emit('connection');
    }, { capture:true }); // also precede a previously registered native onmessage
    ws.addEventListener('close', () => { if(ctx.destroyed)return; if (ctx.socket === ws) ctx.socket = null; if(ctx.roomSocket===ws){ctx.roomSocket=null;ctx.emit('connection');} });
  }

  window.WebSocket = new Proxy(NativeWebSocket, {
    construct(Target, args, NewTarget) {
      const ws = Reflect.construct(Target, args, NewTarget);
      observeSocket(ws);
      return ws;
    },
  });

  // The native app exposes its active socket after onopen.
  if(!ctx.roomSocket&&[0,1].includes(window.wss?.readyState))ctx.roomSocket=window.wss;
  observeSocket(ctx.roomSocket);
  ctx.listen?.(window,'dzv-room-session',()=>{
    const live=window.DZVRoomSession?.snapshot?.();
    if(!live||live.socket===ctx.roomSocket)return;
    ctx.roomSocket=live.socket;observeSocket(live.socket);
    users.clear();ctx.activity.clear();ctx.emit('reset');
    for(const [,user] of live.users)addUser(user);
    ctx.selfHandle=live.selfHandle;ctx.selfRole=roleOfUser(users.get(ctx.selfHandle));
    users.forEach((_,h)=>ctx.statsOf(h,true));
    ctx.usersVersion++;ctx.emit('roster');ctx.emit('connection');
  });

  ctx.onCleanup(() => {
    clearTimeout(rosterSyncTimer);
    rosterObserver?.disconnect();
    discoveryObserver?.disconnect();
    WebSocket.prototype.send = nativeSend;
    window.WebSocket = NativeWebSocket;
  });
})();
