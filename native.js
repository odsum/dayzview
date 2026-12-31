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
  const ROLE_WORDS = {
    admin: 'admin', administrator: 'admin', owner: 'owner', roomowner: 'owner', creator: 'owner',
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
    const levels = { 1: 'operator', 2: 'mod', 3: 'super', 4: 'owner', 5: 'admin' };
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
      return username&&username.toUpperCase()!=='GUEST' ? mapGet(broadcasts, username) || mapGet(broadcasts, username.toUpperCase()) : null;
    },
    selfHandle: () => site()?.Self?.handle ?? ctx.selfHandle ?? null,
    isSelf: (handle) => N.selfHandle() != null && String(N.selfHandle()) === String(handle),
    roleOf: nativeRoleOf,
    nameBackground(handle) {
      if(handle==null)return '';
      return N.color(N.member(handle),'namebackgroundcolor') ||
        N.color(users.get(String(handle)),'namebackgroundcolor');
    },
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
      if(!['close','kick','ban'].includes(action)||(!users.has(String(handle))&&!N.member(handle)))return false;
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
      if (action === 'kick' || action === 'ban') {
        const target = users.get(String(handle)) || N.member(handle);
        if (!target) return false;
        const name = target.nick || target.username || String(handle);
        const account = target.username && target.username !== name ? ' (@' + target.username + ')' : '';
        // Fail closed if confirmation is unavailable. No native dispatch on Cancel.
        if (typeof window.confirm !== 'function' || !window.confirm((action === 'kick' ? 'Kick ' : 'Ban ') + name + account + ' from this room?')) return false;
        if ((users.get(String(handle)) || N.member(handle)) !== target) return false;
      }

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
  const memberOf = (handle) => N.member(String(handle)) || users.get(String(handle));
  const isGuest = (handle) => {
    const user=memberOf(handle);
    return Number(user?.guest)===1 || user?.guest===true ||
      String(user?.username||'').toLowerCase()==='guest';
  };
  // StumbleChat's native volume settings use upper-case usernames. A guest
  // with a generic/missing username must never share another guest's volume.
  const identityOf=(handle)=>{
    const username=volumeUsername(handle);
    const named=username&&username.toUpperCase()!=='GUEST';
    const guest=isGuest(handle);
    return {key:named?username.toUpperCase():String(handle),guest, persistent:!!named&&!guest,
      token:`${guest?'guest':'user'}:${username||''}`, nativeKey:!!named};
  };
  const volumeNumber=(value)=>{
    if(typeof value!=='number'&&(typeof value!=='string'||!value.trim()))return null;
    const n=Number(value);
    return Number.isFinite(n)&&n>=0&&n<=100?n:null;
  };
  // Some room versions use Map as a plain object (map[USERNAME]), others use
  // Map.set(). Prefer native own properties so native menu changes are read.
  const nativeVolume=(map,key)=>map && Object.hasOwn(map,key)?map[key]:mapGet(map,key);
  function writeNativeVolume(map,key,value){
    if(!map)return;
    if(typeof map.set==='function')map.set(key,value);
    map[key]=value;
  }

  let volumeRaw, volumeCache={};
  const sessionVolumes=new Map();
  function savedVolumes(){
    const raw=store.get('BroadcastVolume');
    if(raw!==volumeRaw){
      volumeRaw=raw;
      try{volumeCache=JSON.parse(raw)||{};}catch{volumeCache={};}
      if(typeof volumeCache!=='object'||Array.isArray(volumeCache))volumeCache={};
    }
    return volumeCache;
  }
  function configuredVolume(handle){
    handle=String(handle);
    const id=identityOf(handle),settings=site()?.Chat?.Settings;
    const liveMap=id.guest?settings?.TempBroadcastVolume:settings?.BroadcastVolume;
    const live=id.nativeKey?volumeNumber(nativeVolume(liveMap,id.key)):null;
    if(live!=null)return live;
    const session=sessionVolumes.get(handle);
    if(id.persistent){
      const saved=volumeNumber(savedVolumes()[id.key]);
      // A failed storage write still works for this session. Fresh external
      // storage changes supersede it. Never migrate stale transient handle
      // aliases into a different account.
      if(session?.token===id.token&&session.raw===volumeRaw)return session.level;
      return saved;
    }
    return session?.token===id.token?session.level:null;
  }
  ctx.userVolume = (handle) => configuredVolume(handle) ?? 100;
  function roomVolume(){
    return volumeNumber(site()?.Chat?.Settings?.RoomVolume)
      ?? volumeNumber(document.querySelector('.RoomVolume')?.value)
      ?? volumeNumber(store.get('RoomVolume',100)) ?? 100;
  }
  function applyVolume(element,level,room){
    const value=level*room/10000;
    if(element.volume!==value)element.volume=value;
  }
  // Remember the listening level before our first override. If a video is
  // recycled to another owner, do not leave the former user's mute on it.
  const managedVolumes=new WeakMap();
  function restoreManagedVolume(element,room){
    const old=managedVolumes.get(element);
    if(!old)return;
    // If the native room already changed this element, keep its new value.
    if(element.volume===old.applied)applyVolume(element,old.original,room);
    managedVolumes.delete(element);
  }
  function manageVolume(element,handle,level,room,before=element.volume){
    let old=managedVolumes.get(element);
    if(old&&old.handle!==handle){
      restoreManagedVolume(element,room);
      old=null;
      before=element.volume;
    }
    if(level==null){restoreManagedVolume(element,room);return;}
    if(!old){
      const baseline=room>0?Math.min(100,before*10000/room):100;
      old={handle,original:Number.isFinite(baseline)&&baseline>0?baseline:100,applied:element.volume};
      managedVolumes.set(element,old);
    }
    applyVolume(element,level,room);
    old.applied=element.volume;
  }
  // Reapply only explicitly configured levels to adopted remote cameras.
  // The native room still owns default levels, self mute and stream lifetime.
  ctx.applyCameraVolumes=()=>{
    const room=roomVolume();
    for(const cam of ctx.cams?.values()||[]){
      if(cam.owner==null||N.isSelf(cam.owner))continue;
      manageVolume(cam.video,String(cam.owner),configuredVolume(cam.owner),room);
    }
  };

  ctx.setUserVolume = (handle, level) => {
    const value=volumeNumber(level);
    if(value==null)return;
    handle=String(handle);
    const s=site(),id=identityOf(handle);
    const settings=s?.Chat?.Settings;
    if(id.nativeKey)writeNativeVolume(id.guest?settings?.TempBroadcastVolume:settings?.BroadcastVolume,id.key,value);
    if(id.persistent){
      const saved={...savedVolumes(),[id.key]:value};
      store.set('BroadcastVolume',JSON.stringify(saved));
      savedVolumes();
    }
    sessionVolumes.set(handle,{token:id.token,level:value,raw:volumeRaw});
    const room=roomVolume(),elements=new Set();
    const broadcast=N.broadcast(handle);
    if(broadcast){
      broadcast.volume=value;
      for(const element of [broadcast.element,broadcast.audio,broadcast.video]){
        if(element instanceof HTMLMediaElement)elements.add(element);
      }
    }
    // Adopted media is in a shadow root, so also use the camera registry.
    for(const cam of ctx.cams?.values()||[])if(String(cam.owner)===handle)elements.add(cam.video);
    const escaped=CSS.escape(handle);
    const selector=`[video-id="${escaped}"],[data-user="${escaped}"]`;
    const associatedNodes=[
      ...document.querySelectorAll(selector),
      ...((ctx.ui?.cams?.querySelectorAll(selector)||[])),
    ];
    for(const node of associatedNodes){
      if(node.getAttribute('video-id')!==handle&&node.dataset.user!==handle)continue;
      for(const element of node.matches('audio,video')?[node]:node.querySelectorAll('audio,video'))elements.add(element);
    }
    const before=new Map([...elements].map(element=>[element,element.volume]));
    // Keep native broadcast cache in step if the site exposes it; avoid
    // sending a generic guest username to a shared native volume key.
    if(id.nativeKey){
      try{s?.Videos?.Menu?.Item?.volume?.(handle,String(value));}catch{}
    }
    for(const element of elements)manageVolume(element,handle,value,room,before.get(element));
    ctx.emit('people');
  };

  // ---- Per-user toggles (state is ours; the native menu does the real work) ----
  const hidden = ctx.hiddenUsers = new Set();
  const ignored = ctx.ignoredUsers = new Set();
  const mutedLevels = new Map();

  ctx.subscribe('roster',()=>{
    for(const h of sessionVolumes.keys())if(!users.has(h))sessionVolumes.delete(h);
    for(const h of mutedLevels.keys())if(!users.has(h))mutedLevels.delete(h);
    for(const set of [hidden,ignored])for(const h of set)if(!users.has(h))set.delete(h);
  });
  ctx.subscribe('reset',()=>{sessionVolumes.clear();mutedLevels.clear();hidden.clear();ignored.clear();});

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
  let nativeModalOpen = false, dismissedYoutubeSearch = false;
  let modal = document.getElementById('modal');
  let modalObserver = null;
  let discoveryObserver = null;
  const syncNativeModal = () => {
    // On late injection, the site's onmessage callback can run before our
    // socket tap. Close its exact playlist modal before revealing native
    // view. Do not touch a deliberately opened native modal or other dialogs.
    if(ctx.youtube && !ctx.nativeView &&
      /^youtube search$/i.test(document.querySelector('#modal > #title > p')?.textContent?.trim() || '') &&
      document.getElementById('modal-back')?.classList.contains('visible')){
      const close=document.getElementById('modal-exit');
      if(close && !dismissedYoutubeSearch){
        dismissedYoutubeSearch=true;
        try{close.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true}));}catch{}
      }
      nativeModalOpen=false;
      return;
    }
    dismissedYoutubeSearch=false;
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
  ctx.onCleanup(() => { hidden.clear(); ignored.clear(); mutedLevels.clear(); sessionVolumes.clear(); });
})();
