// core.js — shared state, helpers and lifecycle. Loaded first.
// Everything the extension starts (timers, listeners, observers, audio) is registered here
// so SUI.destroy() can stop it all, and so a reloaded extension never leaves a second copy running.
(() => {
  'use strict';
  window.SUI?.destroy?.();

  const timers = new Set();
  const cleanups = [];
  const listeners = new Set();
  const live=window.DZVRoomSession?.snapshot?.();
  const old=window.__SUI_PRESERVED?.roomPath===location.pathname&&window.__SUI_PRESERVED?.socket?.readyState===1?window.__SUI_PRESERVED:null;
  const preserved=live?{...(old?.socket===live.socket?old:{}),...live}:old;
  const preservedUsers = Array.isArray(preserved?.users)
    ? preserved.users.filter((entry) => Array.isArray(entry) && entry[0] != null)
    : [];

  const ctx = window.__SUI_CTX = {
    users: new Map(preservedUsers),     // handle -> {handle, username, nick, mod, avatar, ...}
    activity: new Map(Array.isArray(preserved?.activity) ? preserved.activity : []),  // handle -> {msgs, speakSec, camSec, joinedAt}
    cams: new Map(),      // source <video> -> camera record (see cams.js)
    cameraVotes: new Map(), // handle -> session-local vote points
    order: [],            // handles, best first. Changes slowly on purpose (see updateOrder)
    usersVersion: 0,      // bumped whenever the roster changes; invalidates cached camera owners
    hideSelf: false,
    seen: {}, outSeen: {},// message type -> field names (shape only, for diagnostics)
    roomPath:location.pathname,
    roomSocket:preserved?.roomPath===location.pathname&&preserved.socket?.readyState===1?preserved.socket:null,
    socket:null, ui: null, roomTopic: '', roomAccent: '', roomAccentSecondary: '',
    selfHandle: preserved?.selfHandle ?? null,
    selfRole: preserved?.selfRole ?? null,
    destroyed: false, timers,
    F: () => window.__SUI_FILTERS || {},
  };

  // ---- Events between modules: ctx.subscribe('chat', fn) / ctx.emit('chat', frame) ----
  // Types: roster, chat, room, youtube, topic, people. Many modules may listen; a failing one never blocks the rest.
  const bus = new Map();
  ctx.subscribe = (type, fn) => {
    let set = bus.get(type);
    if (!set) bus.set(type, set = new Set());
    set.add(fn);
    return () => set.delete(fn);
  };
  ctx.emit = (type, ...args) => {
    bus.get(type)?.forEach((fn) => { try { fn(...args); } catch (e) { console.error('[dayzview]', type, e); } });
  };

  // localStorage can throw (blocked storage, private windows); every read and write goes through here.
  ctx.store = {
    get(key, fallback = null) { try { const v = localStorage.getItem(key); return v == null ? fallback : v; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(key, String(value)); } catch {} },
    remove(key) { try { localStorage.removeItem(key); } catch {} },
    json(key, fallback = {}) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  };
  ctx.clamp = (v, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Number(v)));

  // ---- Lifecycle helpers ----
  ctx.interval = (fn, ms) => { const id = setInterval(fn, ms); timers.add(id); return id; };
  ctx.timeout = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  ctx.clear = (id) => { clearTimeout(id); clearInterval(id); timers.delete(id); };
  ctx.onCleanup = (fn) => { cleanups.push(fn); };
  ctx.listen = (target, type, fn, opts) => {
    target.addEventListener(type, fn, opts);
    ctx.onCleanup(() => target.removeEventListener(type, fn, opts));
  };

  // Popup is the only settings editor. The isolated bridge mirrors its prefix
  // for both player and operator custom layouts.
  ctx.listen(window,'message',e=>{if(e.source===window&&e.origin===location.origin&&e.data?.dayzview==='prefix'&&typeof e.data.value==='string'&&/^[!?$#%~^.:;@+_-]{1,3}$/.test(e.data.value))ctx.F().gamePrefix=e.data.value;});

  // Cache the same exact names until the isolated extension bridge sends fresh
  // settings (including the empty list when every name is removed).
  ctx.F().ignoredChatNicks=window.DZVCommandText.ignoreNames(ctx.store.json('dayzview.ignoredChatNicks',[]));
  ctx.chatNameIgnored=(handle,nick)=>{const member=ctx.users.get(String(handle));return window.DZVCommandText.ignored(ctx.F().ignoredChatNicks??[],nick,member?.nick,member?.username);};
  ctx.listen(window,'message',e=>{
    if(e.source!==window||e.origin!==location.origin||e.data?.dayzview!=='bot-settings')return;
    const names=window.DZVCommandText.ignoreNames(e.data.value?.ignoreNicks);
    ctx.F().ignoredChatNicks=names;ctx.store.set('dayzview.ignoredChatNicks',JSON.stringify(names));ctx.emit('ignore-list');
  });
  window.postMessage({dayzview:'bot-settings-request'},location.origin);

  // ---- DOM helpers ----
  ctx.el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text; // textContent: chat text is never run as HTML
    return n;
  };
  // Every item gets a stable, queryable ID (data-id) and, when it belongs to someone, data-user.
  ctx.node = (tag, cls, id, userId, text) => {
    const n = ctx.el(tag, cls, text);
    n.dataset.id = id;
    if (userId != null) n.dataset.user = userId;
    return n;
  };

  // ---- People ----
  ctx.nameOf = (h) => {
    const u = ctx.users.get(String(h));
    return u ? u.nick || u.username || String(h) : String(h);
  };

  ctx.statsOf = (h, create = false) => {
    h = String(h);
    let s = ctx.activity.get(h);
    if (!s && create) {
      s = { msgs: 0, speakSec: 0, camSec: 0, joinedAt: Date.now() };
      ctx.activity.set(h, s);
    }
    return s;
  };

  ctx.scoreOf = (h, now = Date.now()) => {
    const s = ctx.activity.get(String(h));
    const rank = ctx.F().rank;
    const votes = ctx.cameraVotes.get(String(h)) || 0;
    if (!s || typeof rank !== 'function') return votes;
    const ignored=ctx.chatNameIgnored(h,ctx.nameOf(h));
    const score = rank({
      minutes: (now - s.joinedAt) / 60000, msgs: ignored?0:s.msgs, speakSec: s.speakSec, camSec: s.camSec,
      nick: ctx.nameOf(h), handle: String(h),
    });
    return (Number.isFinite(score) ? score : 0) + votes;
  };

  const ROLE_BY_LEVEL = { 1: 'operator', 2: 'mod', 3: 'super', 4: 'owner', 5: 'admin' };
  const ROLE_WORDS = {
    admin: 'admin', administrator: 'admin', owner: 'owner', roomowner: 'owner', creator: 'owner',
    super: 'super', superuser: 'super', superadmin: 'super',
    mod: 'mod', moderator: 'mod',
    operator: 'operator', op: 'operator',
  };
  const roleWord = (value) => typeof value === 'string'
    ? ROLE_WORDS[value.toLowerCase().trim().replace(/[_\s-]+/g, '')] ?? null : null;
  const roleFromRank = (value) => {
    if (typeof value === 'object' && value) {
      for (const k of ['name', 'title', 'role', 'rank', 'type', 'label']) {
        const found = roleWord(value[k]);
        if (found) return found;
      }
      return null;
    }
    return roleWord(value);
  };
  const ROLE_FLAGS = [
    ['owner', ['isOwner', 'owner']], ['super', ['isSuper', 'isSuperuser', 'super']],
    ['mod', ['isModerator', 'isMod', 'mod']], ['operator', ['isOperator', 'operator']],
  ];
  // Best-effort: the live site's exact role fields are unconfirmed, so several shapes are accepted.
  ctx.roleOf = (handle) => {
    const u = handle == null ? null : ctx.users.get(String(handle));
    if (!u) return null;
    const level = Number(u.mod);
    if (Number.isInteger(level) && ROLE_BY_LEVEL[level]) return ROLE_BY_LEVEL[level];
    for (const k of ['role', 'roleName', 'userRole', 'permission', 'badge', 'type', 'status', 'level']) {
      const found = roleWord(u[k]);
      if (found) return found;
    }
    for (const k of ['rank', 'rankId', 'roleId', 'permissionId']) {
      const found = roleFromRank(u[k]);
      if (found) return found;
    }
    for (const [role, keys] of ROLE_FLAGS) if (keys.some((k) => u[k] === true)) return role;
    if (Array.isArray(u.roles) || Array.isArray(u.badges)) {
      const labels = [...(u.roles || []), ...(u.badges || [])].map(roleWord);
      for (const role of ['owner', 'super', 'mod', 'operator']) if (labels.includes(role)) return role;
    }
    return null;
  };
  ctx.roleRank = (role) => {
    const normalized = typeof role === 'string'
      ? ROLE_WORDS[role.toLowerCase().trim().replace(/[_\s-]+/g, '')] ?? null
      : null;
    return { operator: 1, mod: 2, super: 3, owner: 4, admin: 5 }[normalized] ?? 0;
  };
  ctx.canModerateRoles = (actorRole, targetRole) =>
    ctx.roleRank(actorRole) >= 2 &&
    ctx.roleRank(actorRole) > ctx.roleRank(targetRole);
  ctx.canModerateUser = (handle) => {
    if (handle == null || (!ctx.users.has(String(handle)) && !ctx.native?.member?.(handle))) return false;
    const selfHandle = ctx.native?.selfHandle?.() ?? ctx.selfHandle;
    if (selfHandle != null && String(handle) === String(selfHandle)) return false;
    const actorRole = ctx.selfRole || ctx.roleOf(String(selfHandle)) || ctx.native?.roleOf?.(String(selfHandle));
    const targetRole = ctx.roleOf(handle) || ctx.native?.roleOf?.(handle);
    return ctx.canModerateRoles(actorRole, targetRole);
  };

  // ---- Public API (console / other scripts) ----
  const SUI = window.SUI = {
    url: null,
    frames: [],
    on: (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    // Returns true when the frame went out, false when the socket is not open.
    send(obj) {
      if (ctx.socket?.readyState !== 1) return false;
      ctx.socket.send(JSON.stringify(obj));
      return true;
    },
    // Structure only: field names, tags and class names. Never chat text or names.
    diagnostics() {
      const describe = (x) => `${x.tagName.toLowerCase()}${x.id ? '#' + x.id.replace(/\d+/g, 'N') : ''}` +
        `${[...x.classList].map((c) => '.' + c).join('')}[${[...x.attributes].map((a) => a.name).join(' ')}]`;
      const videos = [...document.querySelectorAll('video')].map((v) => {
        const chain = [];
        for (let p = v; p && p !== document.body; p = p.parentElement) chain.push(describe(p));
        return chain.join(' < ');
      });
      const roleKeys = ['role', 'roleName', 'rank', 'rankId', 'roleId', 'userRole', 'permission', 'permissionId',
        'badge', 'type', 'status', 'level', 'mod', 'isOwner', 'isSuper', 'isModerator', 'isMod', 'isOperator', 'roles', 'badges'];
      const roleData = [...ctx.users.entries()].map(([handle, user]) => ({
        handle, fields: Object.fromEntries(roleKeys.filter((k) => user[k] != null).map((k) => [k, user[k]])),
      }));
      return { socket: SUI.url, incoming: ctx.seen, outgoing: ctx.outSeen, videos, roleData };
    },
    // Stops every timer, listener, observer and audio node and puts the page back as it was.
    destroy() {
      if (ctx.destroyed) return;
      ctx.destroyed = true;
      window.__SUI_PRESERVED = {
        roomPath: ctx.roomPath,
        socket: ctx.roomSocket?.readyState===1?ctx.roomSocket:null,
        users: [...ctx.users.entries()],
        activity: [...ctx.activity.entries()],
        selfHandle: ctx.selfHandle,
        selfRole: ctx.selfRole,
      };
      for (const fn of cleanups.splice(0).reverse()) { try { fn(); } catch {} }
      timers.forEach((id) => { clearTimeout(id); clearInterval(id); });
      timers.clear();
      listeners.clear();
      for (const v of [ctx.users, ctx.activity, ctx.cams, ctx.cameraVotes, bus]) v.clear();
      ctx.order.length = 0;
      SUI.frames.length = 0;
      ctx.ui = ctx.socket = ctx.roomSocket = null;
      delete window.SUI;
      delete window.__SUI_CTX;
    },
  };
  ctx.SUI = SUI;
  ctx.listeners = listeners;
})();
