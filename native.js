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
    broadcast: (handle) => mapGet(site()?.Userlist?.Broadcast, handle) || null,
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
  const volumeKey = (handle) => String(users.get(String(handle))?.username || handle).toUpperCase();
  const isGuest = (handle) => !!(N.member(handle) || users.get(String(handle)))?.guest;

  ctx.userVolume = (handle) => {
    const settings = site()?.Chat?.Settings;
    const key = volumeKey(handle);
    const guest = isGuest(handle);
    const live = mapGet(guest ? settings?.TempBroadcastVolume : settings?.BroadcastVolume, key);
    if (live != null) return clamp(live);
    if (!guest) {
      const saved = store.json('BroadcastVolume')[key];
      if (saved != null) return clamp(saved);
    }
    return 100;
  };

  ctx.setUserVolume = (handle, level) => {
    const value = clamp(level);
    if (!Number.isFinite(value)) return;
    const s = site();
    const key = volumeKey(handle);
    if (!isGuest(handle)) {
      setIn(s?.Chat?.Settings?.BroadcastVolume, key, value);
      const saved = store.json('BroadcastVolume');
      saved[key] = value;
      store.set('BroadcastVolume', JSON.stringify(saved));
    } else {
      setIn(s?.Chat?.Settings?.TempBroadcastVolume, key, value);
    }
    let broadcast = N.broadcast(handle);
    if (!broadcast) {
      const wrapper = [...document.querySelectorAll('[video-id]')]
        .find((n) => String(n.getAttribute('video-id')) === String(handle))?.closest('.video-wrapper');
      const element = wrapper?.querySelector('audio,video');
      if (element) broadcast = { element };
    }
    if (broadcast) {
      broadcast.volume = value;
      const room = Number(s?.Chat?.Settings?.RoomVolume);
      const roomLevel = Number.isFinite(room) ? room : Number(store.get('RoomVolume', 100));
      if (broadcast.element) broadcast.element.volume = (value / 100) * (roomLevel / 100);
    }
    s?.Videos?.Menu?.Item?.volume?.(handle, String(value));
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
  ctx.privateMessage = (handle) => N.userAction(String(handle), 'pvtmsg');

  // Refresh-time native modals must escape the custom UI's hidden body state. When #modal becomes
  // visible, reveal the native page (and therefore the modal) through the same native-page bridge.
  let modalSyncTimer = 0;
  const modalVisible = () => {
    const modal = document.getElementById('modal');
    if (!modal || modal.hidden || modal.closest('[hidden]')) return false;
    const style = getComputedStyle(modal);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
    const rect = modal.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  let nativeModalOpen = false;
  const syncNativeModal = () => {
    if (modalVisible()) {
      nativeModalOpen = true;
      ctx.showNative?.(true);
    } else if (nativeModalOpen) {
      nativeModalOpen = false;
      ctx.showNative?.(false);
    }
  };
  modalSyncTimer = window.setInterval(syncNativeModal, 250);
  const modalObserver = new MutationObserver(syncNativeModal);
  modalObserver.observe(document.documentElement || document, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'],
  });
  syncNativeModal();

  ctx.onCleanup(() => {
    window.clearInterval(modalSyncTimer);
    modalObserver.disconnect();
  });
  ctx.onCleanup(() => { hidden.clear(); ignored.clear(); mutedLevels.clear(); });
})();
