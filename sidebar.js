// sidebar.js — the left panel: room heading, YouTube section, member list and game settings.
// Collapsed it is a slim rail (room image, ranked avatars); hovering or focusing it opens the full panel.
// The member list is built once and updated in place; the CSS decides how much of it is visible.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, el, clamp } = ctx;
  const N = ctx.native;

  const RAIL_AVATARS = 7;       // avatars shown while collapsed (the rest become the "+N" chip)
  const COLLAPSE_DELAY_MS = 140; // small grace so a pointer crossing the edge doesn't flicker the panel
  const accentOf = () => ctx.roomAccent || '#60a5fa';
  const accent2Of = () => ctx.roomAccentSecondary || ctx.roomAccent || '#8b5cf6';
  const BACKGROUND_KEY = 'dayzview.backgroundColor';
  const DEFAULT_BACKGROUND = '#0b0d12';
  const backgroundTargets = [document.documentElement, document.body].filter(Boolean);
  const pageOriginalStyles = new Map(backgroundTargets.map((target) => [target, {
    color: [target.style.getPropertyValue('background-color'), target.style.getPropertyPriority('background-color')],
  }]));
  let appOriginalStyles = null;

  const restoreStyle = (target, property, saved) => {
    if (!saved) return;
    const [value, priority] = saved;
    if (value) target.style.setProperty(property, value, priority);
    else target.style.removeProperty(property);
  };
  const validBackgroundColor = (value) => /^#[0-9a-f]{6}$/i.test(String(value || '').trim());
  ctx.applyPageBackground = (value, app = null) => {
    value = String(value || '').trim();
    if (!validBackgroundColor(value)) return false;
    if (app && !appOriginalStyles) {
      appOriginalStyles = {
        color: [app.style.getPropertyValue('background-color'), app.style.getPropertyPriority('background-color')],
      };
    }
    for (const target of app ? [...backgroundTargets, app] : backgroundTargets) {
      const originals = target === app ? appOriginalStyles : pageOriginalStyles.get(target);
      if (originals) target.style.setProperty('background-color', value, 'important');
    }
    return true;
  };
  ctx.onCleanup(() => {
    for (const [target, styles] of pageOriginalStyles) {
      restoreStyle(target, 'background-color', styles.color);
    }
    if (ctx.ui?.app && appOriginalStyles) {
      restoreStyle(ctx.ui.app, 'background-color', appOriginalStyles.color);
    }
  });
  ctx.applyPageBackground(ctx.store.get(BACKGROUND_KEY, DEFAULT_BACKGROUND));

  function roomDetails() {
    const meta = (selector) => document.querySelector(selector)?.getAttribute('content')?.trim() || '';
    const roomName = location.pathname.split('/').filter(Boolean).pop() || 'Room';
    const title = (meta('meta[property="og:title"]') || document.title)
      .replace(/\s*(?:[|–—-]\s*)?StumbleChat.*$/i, '').trim() || roomName;
    return { roomName, title };
  }

  const range = (cls, label) => {
    const r = el('input', `range ${cls}`);
    r.type = 'range'; r.min = '0'; r.max = '100'; r.step = '1';
    r.setAttribute('aria-label', label);
    return r;
  };

  ctx.buildSidebar = () => {
    // ---- Room heading ----
    const details = roomDetails();
    const roomAvatar = ctx.createAvatar(details.title, { username: details.roomName }, 'room-avatar');
    roomAvatar.setAttribute('aria-label', `${details.title} room image`);
    const nativeTopic = document.querySelector('.topic')?.textContent?.trim()
      || window.StumbleChat?.Room?.topic
      || ctx.roomTopic
      || '';
    const roomTopic = el('div', 'room-topic', nativeTopic || 'NO TOPIC');
    const roomMute = ctx.iconButton('volume-2', 'Mute room', 'ibtn sm');
    const roomRange = range('room-volume', 'Room volume');
    const roomVolume = el('div', 'room-volume-row');
    roomVolume.append(roomMute, roomRange);
    const roomInfo = el('div', 'room-info');
    roomInfo.append(el('b', 'room-title', details.title), roomTopic, roomVolume);
    const heading = el('div', 'room-heading');
    heading.append(roomAvatar, roomInfo);

    // ---- YouTube ----
    const yt = ctx.buildYoutube();
    const operatorRoles = new Set(['operator', 'mod', 'super', 'owner']);
    const nativeRoleOf = (handle) => {
      const member = N.member(handle);
      if (!member) return null;
      const level = Number(member.mod);
      const levels = { 1: 'operator', 2: 'mod', 3: 'super', 4: 'owner' };
      if (Number.isInteger(level) && levels[level]) return levels[level];
      for (const key of ['role', 'roleName', 'rank', 'type', 'permission']) {
        const value = typeof member[key] === 'string' ? member[key].toLowerCase().trim() : '';
        if (operatorRoles.has(value.replace(/[_\s-]+/g, ''))) return value.replace(/[_\s-]+/g, '');
        if (value === 'moderator') return 'mod';
      }
      return null;
    };
    const syncYoutubeAccess = () => {
      const selfHandle = N.selfHandle();
      const role = ctx.selfRole || ctx.roleOf(String(selfHandle));
      const allowed = selfHandle != null && operatorRoles.has(role || nativeRoleOf(String(selfHandle)));
      yt.addForm.hidden = !allowed;
    };
    syncYoutubeAccess();
    ctx.subscribe('roster', syncYoutubeAccess);
    ctx.subscribe('people', syncYoutubeAccess);

    // ---- Members ----
    const membersHead = el('div', 'members-head');
    const membersCount = el('span', 'yt-count');
    membersHead.append(el('span', '', 'In the room'), membersCount);
    const members = el('div', 'members');
    const more = el('span', 'members-more');
    more.hidden = true;
    const membersWrap = el('div', 'members-wrap sidebar-section');
    membersWrap.dataset.section = 'room';
    membersWrap.append(membersHead, members, more);

    // ---- Settings ----
    const settings = el('section', 'settings sidebar-section');
    settings.dataset.section = 'settings';
    const field = (cls, caption, value, placeholder) => {
      const label = el('label', cls);
      const input = el('input', 'field');
      input.type = 'text'; input.placeholder = placeholder; input.value = value;
      label.append(el('span', '', caption), input);
      return { label, input };
    };
    const filters = () => window.__SUI_FILTERS;
    const masters = field('setting', 'Game masters',
      ctx.store.get('dayzview.gameMasters', null) ?? (filters().gameMasters || ['cocaine_model']).join(', '), 'nick1, nick2');
    const prefix = field('setting narrow', 'Prefix', String(filters().gamePrefix || '?'), '?');
    const background = el('label', 'setting background-setting');
    background.append(el('span', '', 'Background color'));
    const backgroundInput = el('input', 'background-color');
    backgroundInput.type = 'color';
    const savedBackground = ctx.store.get(BACKGROUND_KEY, DEFAULT_BACKGROUND);
    backgroundInput.value = validBackgroundColor(savedBackground) ? savedBackground : DEFAULT_BACKGROUND;
    backgroundInput.setAttribute('aria-label', 'Background color');
    background.append(backgroundInput);
    const applyBackgroundInput = () => {
      const value = backgroundInput.value;
      ctx.applyPageBackground(value, ctx.ui?.app);
      ctx.store.set(BACKGROUND_KEY, value);
    };
    backgroundInput.addEventListener('input', applyBackgroundInput);
    backgroundInput.addEventListener('change', applyBackgroundInput);
    const camWidth = el('label', 'setting cam-width-setting');
    camWidth.append(el('span', '', 'Camera container width'));
    const camWidthRange = el('input', 'range cam-width');
    camWidthRange.type = 'range';
    camWidthRange.min = '0';
    camWidthRange.max = '100';
    camWidthRange.step = '1';
    const savedCamWidth = Number(ctx.store.get('dayzview.camWidth', 100));
    camWidthRange.value = String(Number.isFinite(savedCamWidth) ? Math.max(0, Math.min(100, savedCamWidth)) : 100);
    const camWidthValue = el('output', '', `${camWidthRange.value}%`);
    camWidthRange.setAttribute('aria-label', 'Camera container width');
    camWidth.append(camWidthRange, camWidthValue);
    camWidthRange.addEventListener('input', () => {
      const width = Math.max(0, Math.min(100, Number(camWidthRange.value)));
      camWidthValue.value = `${width}%`;
      ctx.store.set('dayzview.camWidth', width);
      ctx.applyCamsWidth?.(width);
    });
    const notifications = el('label', 'setting nss-notifications');
    notifications.append(el('span', '', 'Notifications'));
    const notificationsToggle = el('input', 'nss-notifications-toggle');
    notificationsToggle.type = 'checkbox';
    notificationsToggle.checked = ctx.store.get('dayzview.gameNotifications', 'true') !== 'false';
    notificationsToggle.setAttribute('role', 'switch');
    notificationsToggle.setAttribute('aria-label', 'Game notifications');
    const notificationsTrack = el('span', 'nss-notifications-track');
    notifications.append(notificationsToggle, notificationsTrack);
    ctx.gameNotifications = notificationsToggle.checked;
    notificationsToggle.addEventListener('change', () => {
      ctx.gameNotifications = notificationsToggle.checked;
      ctx.store.set('dayzview.gameNotifications', notificationsToggle.checked ? 'true' : 'false');
      ctx.emit('gameNotifications', notificationsToggle.checked);
      notificationButton.classList.toggle('on', notificationsToggle.checked);
    });
    masters.input.addEventListener('input', () => {
      filters().gameMasters = [...new Set(masters.input.value.split(/[,\n]/).map((n) => n.trim()).filter(Boolean))];
      ctx.store.set('dayzview.gameMasters', masters.input.value);
    });
    const applyPrefix = () => {
      const value = prefix.input.value.trim();
      if (!value) return;
      filters().gamePrefix = value;
      ctx.store.set('dayzview.gamePrefix', value);
    };
    prefix.input.addEventListener('input', applyPrefix);
    prefix.input.addEventListener('blur', () => { if (!prefix.input.value.trim()) prefix.input.value = String(filters().gamePrefix || '?'); });
    const settingsRow = el('div', 'settings-row');
    settingsRow.append(masters.label, prefix.label);
    settings.append(settingsRow, background, camWidth, notifications);

    // ---- Private messages ----
    const privateWrap = el('section', 'private-wrap sidebar-section');
    privateWrap.dataset.section = 'private';
    const privateList = el('div', 'private-list');
    const privateEmpty = el('div', 'private-empty', 'No private messages');
    privateWrap.append(privateList, privateEmpty);

    // ---- Sidebar section accordion ----
    const sectionNav = el('nav', 'sidebar-section-nav');
    const sectionButtons = new Map();
    for (const [name, label] of [['room', 'In the room'], ['settings', 'Settings'], ['private', 'Private messages']]) {
      const button = el('button', 'sidebar-section-button', label);
      button.type = 'button';
      button.dataset.section = name;
      sectionButtons.set(name, button);
      sectionNav.append(button);
    }

    // Collapsed Settings rail: keep the tab's most-used actions available without opening the panel.
    const nssRail = el('div', 'nss-rail');
    const notificationButton = ctx.iconButton('bell', 'Toggle NSS Game notifications', 'nss-rail-button');
    notificationButton.classList.toggle('on', notificationsToggle.checked);
    notificationButton.onclick = () => {
      notificationsToggle.checked = !notificationsToggle.checked;
      notificationsToggle.dispatchEvent(new Event('change', { bubbles: true }));
      notificationButton.classList.toggle('on', notificationsToggle.checked);
    };
    const gameAction = (icon, label, command) => {
      const button = ctx.iconButton(icon, label, 'nss-rail-button');
      button.onclick = () => ctx.SUI.send({ stumble: 'msg', text: `${String(filters().gamePrefix || '?')}${command}` });
      return button;
    };
    nssRail.append(
      notificationButton,
      gameAction('hunt', 'Hunt', 'hunt'),
      gameAction('rob', 'Rob', 'rob'),
      gameAction('coin', 'Bank', 'vault'),
    );

    const sections = { room: membersWrap, settings, private: privateWrap };
    const selectSection = (name) => {
      for (const [key, section] of Object.entries(sections)) {
        const active = key === name;
        section.classList.toggle('active', active);
        section.hidden = !active;
        sectionButtons.get(key).classList.toggle('active', active);
        sectionButtons.get(key).setAttribute('aria-expanded', active ? 'true' : 'false');
      }
      nssRail.classList.toggle('nss-active', name === 'settings');
    };
    sectionButtons.forEach((button, name) => button.addEventListener('click', () => selectSection(name)));
    selectSection('room');

    const privateEntries = new Map();
    const syncPrivateMessages = () => {
      const nativeByHandle = new Map();
      for (const native of document.querySelectorAll('.privateMessages [user-id]')) {
        const handle = native.getAttribute('user-id');
        if (handle != null && !nativeByHandle.has(String(handle))) nativeByHandle.set(String(handle), native);
      }

      for (const [handle, native] of nativeByHandle) {
        if (!privateEntries.has(handle)) {
          const button = el('button', 'private-message-entry');
          button.type = 'button';
          button.dataset.handle = handle;
          button.addEventListener('click', () => ctx.privateMessage(handle));
          privateList.append(button);
          privateEntries.set(handle, button);
        }

        const button = privateEntries.get(handle);
        const name = native.querySelector('.nickname')?.textContent?.trim()
          || users.get(handle)?.nick
          || users.get(handle)?.username
          || handle;
        if (button.textContent !== name) button.textContent = name;
        const title = `Open private messages with ${name}`;
        if (button.title !== title) button.title = title;
      }

      for (const [handle, button] of privateEntries) {
        if (nativeByHandle.has(handle)) continue;
        button.remove();
        privateEntries.delete(handle);
      }
      const isEmpty = nativeByHandle.size === 0;
      if (privateEmpty.hidden !== isEmpty) privateEmpty.hidden = isEmpty;
    };
    syncPrivateMessages();

    // Coalesce bursts of native DOM mutations into at most one scan per animation frame.
    let privateSyncFrame = 0;
    const schedulePrivateSync = () => {
      if (privateSyncFrame) return;
      privateSyncFrame = requestAnimationFrame(() => {
        privateSyncFrame = 0;
        syncPrivateMessages();
      });
    };
    const privateObserver = new MutationObserver(schedulePrivateSync);
    privateObserver.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    ctx.onCleanup(() => {
      privateObserver.disconnect();
      if (privateSyncFrame) cancelAnimationFrame(privateSyncFrame);
    });

    // ---- Panel ----
    const side = el('aside', 'side');
    side.style.setProperty('--room-accent', accentOf());
    side.style.setProperty('--room-accent-secondary', accent2Of());
    side.append(heading, yt.rail, yt.section, nssRail, sectionNav, membersWrap, settings, privateWrap);

    // Expand on hover/focus, collapse after a short grace period. Never collapse while a slider is being dragged.
    let leaveTimer = 0, pressing = false;
    const open = () => { ctx.clear(leaveTimer); side.classList.add('expanded'); };
    const close = () => {
      ctx.clear(leaveTimer);
      leaveTimer = ctx.timeout(() => {
        if (pressing || side.matches(':hover') || side.matches(':focus-within')) return;
        side.classList.remove('expanded');
        members.scrollTop = 0;
      }, COLLAPSE_DELAY_MS);
    };
    side.addEventListener('pointerenter', open);
    side.addEventListener('pointerleave', close);
    side.addEventListener('focusin', open);
    side.addEventListener('focusout', (e) => { if (!side.contains(e.relatedTarget)) close(); });
    side.addEventListener('pointerdown', () => { pressing = true; });
    ctx.listen(window, 'pointerup', () => { if (pressing) { pressing = false; if (!side.matches(':hover')) close(); } }, true);
    ctx.listen(window, 'pointercancel', () => { pressing = false; }, true);

    // ---- Room volume ----
    const nativeRoomVolume = () => document.querySelector('.RoomVolume');
    const initial = Number(window.StumbleChat?.Chat?.Settings?.RoomVolume ?? nativeRoomVolume()?.value ?? ctx.store.get('RoomVolume', 100));
    let roomLevel = Number.isFinite(initial) ? initial : 100;     // level to return to when unmuting
    const applyRoomVolume = (level) => {
      const value = clamp(level);
      if (!Number.isFinite(value)) return;
      const settingsObj = window.StumbleChat?.Chat?.Settings;
      if (settingsObj) settingsObj.RoomVolume = value;
      ctx.store.set('RoomVolume', value);
      const native = nativeRoomVolume();
      if (native) {
        native.value = String(value);
        native.dispatchEvent(new Event('input', { bubbles: true }));
        native.dispatchEvent(new Event('change', { bubbles: true }));
      }
      for (const b of (window.StumbleChat?.Userlist?.Broadcast?.values?.() || [])) {
        if (b.element) b.element.volume = (Number(b.volume ?? 100) / 100) * (value / 100);
      }
      roomRange.value = String(value);
      roomMute.classList.toggle('on', value === 0);
      ctx.setIcon(roomMute, value === 0 ? 'volume-x' : 'volume-2');
      ctx.setLabel(roomMute, value === 0 ? 'Unmute room' : 'Mute room');
    };
    roomRange.oninput = () => { if (Number(roomRange.value) > 0) roomLevel = Number(roomRange.value); applyRoomVolume(roomRange.value); };
    roomMute.onclick = () => {
      if (Number(roomRange.value) === 0) applyRoomVolume(roomLevel > 0 ? roomLevel : 100);
      else { roomLevel = Number(roomRange.value) || 100; applyRoomVolume(0); }
    };
    applyRoomVolume(roomLevel);

    // ---- Topic and accent colours ----
    ctx.subscribe('topic', (topic) => {
      roomTopic.textContent = String(topic || '').trim() || 'NO TOPIC';
      side.style.setProperty('--room-accent', accentOf());
      side.style.setProperty('--room-accent-secondary', accent2Of());
    });
    ctx.emit('topic', ctx.roomTopic);

    // ---- Member list ----
    const entries = new Map();   // handle -> parts
    const buildEntry = (handle, name, user) => {
      const entry = el('div', 'member');
      const avatar = ctx.createAvatar(name, user, 'member-avatar');
      avatar.dataset.user = handle;
      const label = el('span', 'member-name', name);
      const volume = el('label', 'member-vol');
      volume.title = `Volume for ${name}`;
      const slider = range('member-range', `${name} volume`);
      const value = el('span', 'member-vol-value');
      slider.oninput = () => { value.textContent = `${slider.value}%`; ctx.setUserVolume(handle, slider.value); };
      volume.append(slider, value);
      const actions = el('span', 'member-actions');
      const hide = ctx.iconButton('eye-off', 'Hide user', 'ibtn xs');
      const ignore = ctx.iconButton('ban', 'Ignore user', 'ibtn xs');
      const pm = ctx.iconButton('message', 'Private message', 'ibtn xs');
      ctx.setLabel(hide, `Hide ${name}`); ctx.setLabel(ignore, `Ignore ${name}`); ctx.setLabel(pm, `Message ${name}`);
      hide.onclick = (e) => { e.stopPropagation(); ctx.toggleUserHidden(handle); };
      ignore.onclick = (e) => { e.stopPropagation(); ctx.toggleUserIgnored(handle); };
      pm.onclick = (e) => { e.stopPropagation(); ctx.privateMessage(handle); };
      actions.append(hide, ignore, pm);
      entry.append(avatar, label, volume, actions);
      return { entry, avatar, label, volume, slider, value, hide, ignore, name };
    };

    const renderMembers = () => {
      const list = ctx.order.filter((h) => users.has(h));
      const keep = new Set(list);
      for (const [handle, item] of entries) {
        if (!keep.has(handle)) { item.entry.remove(); entries.delete(handle); }
      }
      list.forEach((handle, i) => {
        const user = users.get(handle);
        const name = user.nick || user.username || String(handle);
        let item = entries.get(handle);
        if (item && item.name !== name) { item.entry.remove(); entries.delete(handle); item = null; }   // renamed: redraw the initial
        if (!item) { item = buildEntry(handle, name, user); entries.set(handle, item); members.append(item.entry); }

        const member = N.member(handle);
        const nameBg = N.color(member, 'backgroundcolor');
        item.label.style.backgroundColor = nameBg;
        item.label.style.color = N.color(member, 'messagetextcolor');
        item.avatar.style.borderColor = nameBg || N.color(member, 'namebackgroundcolor');
        const level = String(ctx.userVolume(handle));
        if (item.slider.value !== level) item.slider.value = level;
        item.value.textContent = `${level}%`;
        item.volume.hidden = N.isSelf(handle);
        item.entry.style.order = i;
        item.entry.classList.toggle('extra', i >= RAIL_AVATARS);
        for (const r of [1, 2, 3]) item.entry.classList.toggle(`rank-${r}`, i === r - 1);
        item.avatar.title = `#${i + 1} · ${name}`;
        const isHidden = ctx.hiddenUsers.has(handle), isIgnored = ctx.ignoredUsers.has(handle);
        item.hide.classList.toggle('on', isHidden);
        ctx.setIcon(item.hide, isHidden ? 'eye' : 'eye-off');
        ctx.setLabel(item.hide, `${isHidden ? 'Show' : 'Hide'} ${name}`);
        item.ignore.classList.toggle('on', isIgnored);
        ctx.setLabel(item.ignore, `${isIgnored ? 'Unignore' : 'Ignore'} ${name}`);
      });
      membersCount.textContent = String(list.length);
      const extra = Math.max(0, list.length - RAIL_AVATARS);
      more.hidden = extra === 0;
      more.textContent = `+${extra}`;
    };
    ctx.subscribe('people', renderMembers);

    // ---- "Speaking" pills (top right): keyed, so only changes animate ----
    const speakerOverlay = el('aside', 'speaking');
    const pills = new Map();
    const renderSpeakers = () => {
      const now = new Set(ctx.speakers());
      for (const [handle, pill] of pills) {
        if (now.has(handle)) continue;
        pills.delete(handle);
        pill.classList.add('leaving');
        ctx.timeout(() => pill.remove(), 200);
      }
      for (const handle of now) {
        const name = ctx.nameOf(handle);
        let pill = pills.get(handle);
        if (!pill) {
          pill = el('span', 'speaking-pill');
          pill.append(ctx.icon('mic'), el('span', '', name));
          pills.set(handle, pill);
          speakerOverlay.append(pill);
        }
        if (pill.lastChild.textContent !== name) pill.lastChild.textContent = name;
      }
    };

    ctx.onCleanup(() => { entries.clear(); pills.clear(); });
    return { side, speakerOverlay, renderMembers, renderSpeakers };
  };
})();
