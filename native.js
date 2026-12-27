// native.js — the only file that reaches into the site's own page (window.StumbleChat and the hidden native DOM).
// Everything else asks for things here, so a change on the site means a change in one place.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, clamp, store } = ctx;

  const site = () => window.StumbleChat;
  const mapGet = (map, key) => (typeof map?.get === 'function'
    ? (map.get(key) ?? map.get(String(key)))
    : (map?.[key] ?? map?.[String(key)]));
  const setIn = (map, key, value) => {
    if (!map) return;
    if (typeof map.set === 'function') map.set(key, value); else map[key] = value;
  };
  const ROLE_WORDS = {
    owner: 'owner', roomowner: 'owner', creator: 'owner',
    super: 'super', superuser: 'super', superadmin: 'super',
    mod: 'mod', moderator: 'mod',
    operator: 'operator', op: 'operator',
  };
  const nativeRoleWord = (value) => typeof value === 'string'
    ? ROLE_WORDS[value.toLowerCase().trim().replace(/[_\s-]+/g, '')] ?? null
    : null;
  const nativeRoleOf = (handle) => {
    const member = mapGet(site()?.Userlist?.User, handle);
    if (!member) return null;
    const level = Number(member.mod);
    const levels = { 1: 'operator', 2: 'mod', 3: 'super', 4: 'owner' };
    if (Number.isInteger(level) && levels[level]) return levels[level];
    for (const key of ['role', 'roleName', 'rank', 'type', 'permission']) {
      const role = nativeRoleWord(member[key]);
      if (role) return role;
    }
    return null;
  };

  const N = ctx.native = {
    member: (handle) => mapGet(site()?.Userlist?.User, handle) || null,
    broadcast: (handle) => {
      const broadcasts = site()?.Userlist?.Broadcast;
      const direct = mapGet(broadcasts, handle);
      if (direct) return direct;
      const username = volumeUsername(handle);
      return username ? mapGet(broadcasts, username) || mapGet(broadcasts, username.toUpperCase()) : null;
    },
    selfHandle: () => site()?.Self?.handle ?? ctx.selfHandle ?? null,
    isSelf: (handle) => N.selfHandle() != null && String(N.selfHandle()) === String(handle),
    roleOf: nativeRoleOf,
    color(member, field) {
      const value = member?.[field];
      return typeof value === 'string' ? value.trim() : '';
    },

    // ---- Controls in the hidden native page ----
    control: (id) => document.getElementById(id),
    shown(id) {
      const c = document.getElementById(id);
      return !!c && !c.classList.contains('hidden');
    },
    press(id) {
      const c = document.getElementById(id);
      if (!c || c.classList.contains('hidden') || c.disabled) return false;
      c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      return true;
    },
    // Hide / ignore / private message go through the native user menu, so the site applies its own rules.
    userAction(handle, action) {
      const menu = document.querySelector('#user-menu');
      const item = menu?.querySelector(`[data-action="${action}"]`);
      if (!item) return false;
      menu.setAttribute('user-id', handle);
      item.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      return true;
    },
    moderationAction(handle, action) {
      const selfHandle = N.selfHandle();
      if (selfHandle != null && String(handle) === String(selfHandle)) return false;
      const actorRole = ctx.selfRole || ctx.roleOf?.(String(selfHandle)) || nativeRoleOf(String(selfHandle));
      const targetRole = ctx.roleOf?.(handle) || nativeRoleOf(handle);
      if (!ctx.canModerateRoles?.(actorRole, targetRole)) return false;
      const menu = document.querySelector('#user-menu');
      if (!menu) return false;
      const candidates = {
        close: ['close', 'closecam', 'close-camera', 'disconnect', 'remove'],
        kick: ['kick', 'kickuser', 'kick-user'],
        ban: ['ban', 'banuser', 'ban-user'],
      }[action] || [action];
      const items = [...menu.querySelectorAll('[data-action], [id], [class]')];
      const normalized = (value) => String(value || '').toLowerCase().replace(/[^a-z]/g, '');
      const normalizedCandidates = candidates.map(normalized);
      const item = items.find((node) => normalizedCandidates.includes(normalized(node.getAttribute('data-action')
        || node.id || node.getAttribute('name'))))
        || items.find((node) => normalizedCandidates.some((candidate) => normalized(node.textContent).includes(candidate)));
      if (!item) return false;
      menu.setAttribute('user-id', String(handle));
      item.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      return true;
    },
  };

  // ---- Per-user playback volume (the site keys it by upper-case username) ----
  const volumeUsername = (handle) => {
    const h = String(handle);
    const member = N.member(h);
    const user = users.get(h);
    for (const candidate of [member?.username, user?.username]) {
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
    return null;
  };
  const volumeKey = (handle) => (volumeUsername(handle) || String(handle)).toUpperCase();
  const isGuest = (handle) => !!(N.member(handle) || users.get(String(handle)))?.guest;

  let volumeRaw, volumeCache={};
  function savedVolumes(){
    const raw=store.get('BroadcastVolume');
    if(raw!==volumeRaw){
      volumeRaw=raw;
      try{volumeCache=JSON.parse(raw)||{};}catch{volumeCache={};}
      if(typeof volumeCache!=='object')volumeCache={};
    }
    return volumeCache;
  }
  ctx.userVolume = (handle) => {
    const settings = site()?.Chat?.Settings;
    const key = volumeKey(handle);
    const guest = isGuest(handle);
    const liveMap = guest ? settings?.TempBroadcastVolume : settings?.BroadcastVolume;
    const fallbackKey = String(handle).toUpperCase();
    let live = mapGet(liveMap, key);
    if (live == null && key !== fallbackKey) {
      live = mapGet(liveMap, fallbackKey);
      if (live != null) setIn(liveMap, key, live);
    }
    if (live != null) return clamp(live);
    if (!guest) {
      const volumes=savedVolumes();
      const saved=volumes[key];
      if(saved!=null)return clamp(saved);
      if (key !== fallbackKey) {
        const fallbackSaved=volumes[fallbackKey];
        if (fallbackSaved != null) {
          const saved={...volumes};
          saved[key] = fallbackSaved;
          store.set('BroadcastVolume', JSON.stringify(saved));
          return clamp(fallbackSaved);
        }
      }
    }
    return 100;
  };

  ctx.setUserVolume = (handle, level) => {
    const value = clamp(level);
    if (!Number.isFinite(value)) return;
    const s = site();
    const key = volumeKey(handle);
    const fallbackKey = String(handle).toUpperCase();
    if (!isGuest(handle)) {
      setIn(s?.Chat?.Settings?.BroadcastVolume, key, value);
      if (key !== fallbackKey) setIn(s?.Chat?.Settings?.BroadcastVolume, fallbackKey, value);
      const saved = store.json('BroadcastVolume');
      saved[key] = value;
      if (key !== fallbackKey) saved[fallbackKey] = value;
      store.set('BroadcastVolume', JSON.stringify(saved));
    } else {
      setIn(s?.Chat?.Settings?.TempBroadcastVolume, key, value);
      if (key !== fallbackKey) setIn(s?.Chat?.Settings?.TempBroadcastVolume, fallbackKey, value);
    }
    const room = Number(s?.Chat?.Settings?.RoomVolume);
    const roomLevel = Number.isFinite(room) ? room : Number(store.get('RoomVolume', 100));
    const mediaVolume = (value / 100) * (roomLevel / 100);
    const elements = new Set();
    let broadcast = N.broadcast(handle);
    if (broadcast) {
      broadcast.volume = value;
      for (const element of [broadcast.element, broadcast.audio, broadcast.video]) {
        if (element instanceof HTMLMediaElement) elements.add(element);
      }
    }
    const escaped=CSS.escape(String(handle));
    const selector=`[video-id="${escaped}"],[data-user="${escaped}"]`;
    const associatedNodes = [
      ...document.querySelectorAll(selector),
      ...((ctx.ui?.cams?.querySelectorAll(selector) || [])),
    ];
    for (const node of associatedNodes) {
      const id = node.getAttribute('video-id');
      const user = node.dataset.user;
      const matchesId = id != null && String(id) === String(handle);
      const matchesUser = user != null && String(user) === String(handle);
      if (!matchesId && !matchesUser) continue;
      for (const element of node.matches('audio,video') ? [node] : node.querySelectorAll('audio,video')) {
        elements.add(element);
      }
    }
    for (const element of elements) element.volume = mediaVolume;
    s?.Videos?.Menu?.Item?.volume?.(handle, String(value));
    for (const element of elements) element.volume = mediaVolume;
    ctx.emit('people');
  };

  // ---- Per-user toggles (state is ours; the native menu does the real work) ----
  const hidden = ctx.hiddenUsers = new Set();
  const ignored = ctx.ignoredUsers = new Set();
  const mutedLevels = new Map();

  ctx.toggleUserMuted = (handle) => {
    const key = String(handle);
    const level = ctx.userVolume(handle);
    if (level > 0) { mutedLevels.set(key, level); ctx.setUserVolume(handle, 0); }
    else ctx.setUserVolume(handle, mutedLevels.get(key) || 100);
  };
  // Hiding also removes the camera from our own layout, so it always applies; ignoring only counts once the site accepted it.
  const toggle = (set, handle, on, off, needsNative) => {
    const key = String(handle);
    const turnOff = set.has(key);
    const accepted = N.userAction(key, turnOff ? off : on);
    if (needsNative && !accepted) return;
    if (turnOff) set.delete(key); else set.add(key);
    ctx.emit('people');
  };
  ctx.toggleUserHidden = (handle) => toggle(hidden, handle, 'hide', 'unhide', false);
  ctx.toggleUserIgnored = (handle) => toggle(ignored, handle, 'ignore', 'unignore', true);
  // Watch only the native modal. A document-wide attribute observer plus a 250 ms
  // polling timer was doing repeated style/layout checks during ordinary room activity.
  const modalVisible = (modal) => {
    if (!modal || modal.hidden || modal.closest('[hidden]')) return false;
    const style = getComputedStyle(modal);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = modal.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  let nativeModalOpen = false;
  let modal = document.getElementById('modal');
  let modalObserver = null;
  let discoveryObserver = null;
  const syncNativeModal = () => {
    const open = modalVisible(modal);
    if (open === nativeModalOpen) return;
    nativeModalOpen = open;
    ctx.showNative?.(open);
  };
  const watchModal = (candidate) => {
    if (!candidate || modal === candidate && modalObserver) return;
    modalObserver?.disconnect();
    modal = candidate;
    modalObserver = new MutationObserver(syncNativeModal);
    // Ancestor classes/styles can also control modal visibility. Observe only this short chain,
    // not every attribute mutation in the room.
    for (let node = modal; node && node !== document.documentElement; node = node.parentElement) {
      modalObserver.observe(node, { attributes: true, attributeFilter: ['hidden', 'style', 'class'] });
    }
    discoveryObserver?.disconnect();
    discoveryObserver = null;
    syncNativeModal();
  };
  if (modal) watchModal(modal);
  else {
    discoveryObserver = new MutationObserver(() => {
      const found = document.getElementById('modal');
      if (found) watchModal(found);
    });
    discoveryObserver.observe(document.documentElement || document, { childList: true, subtree: true });
  }

  ctx.onCleanup(() => {
    modalObserver?.disconnect();
    discoveryObserver?.disconnect();
  });
  ctx.onCleanup(() => { hidden.clear(); ignored.clear(); mutedLevels.clear(); });
})();
