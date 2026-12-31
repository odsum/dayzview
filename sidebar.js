// sidebar.js — the left panel: room heading, YouTube section, member list and game settings.
// Collapsed rail opens only on room image/member hover or explicit navigation.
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

  ctx.buildGameBackgroundSetting = () => {
    // Optional location artwork only; the game controls live in the dedicated side panel.
    const gameBg=el('label','game-background-setting');
    const gameBgToggle=el('input','pinch-toggle game-background-toggle');
    gameBgToggle.type='checkbox';gameBgToggle.setAttribute('role','switch');gameBgToggle.setAttribute('aria-label','Game background');
    gameBgToggle.checked=ctx.store.get('dayzview.gameBackground','false')==='true';
    const gameBgPreview=el('span','game-background-preview');gameBgPreview.append(ctx.icon('city'));gameBgPreview.setAttribute('aria-hidden','true');
    const gameBgCopy=el('span','game-background-copy');
    const gameBgHint=el('small','','Use current district artwork');
    gameBgCopy.append(el('b','','Game background'),gameBgHint);
    gameBg.append(gameBgPreview,gameBgCopy,gameBgToggle);
    const updateGameBackground=()=>{
      const district=ctx.gameDistrict,registry=window.DZVArt;
      const art=district&&registry?registry.url(registry.ref('district',district.slug)):null;
      const active=gameBgToggle.checked&&!!art;
      gameBg.classList.toggle('enabled',gameBgToggle.checked);
      gameBgHint.textContent=gameBgToggle.checked?(district?.name&&art?district.name:'Waiting for game location'):'Use current district artwork';
      gameBgPreview.classList.toggle('has-art',!!art);
      if(art)gameBgPreview.style.setProperty('--district-art','url("'+art+'")');
      else gameBgPreview.style.removeProperty('--district-art');
      const app=ctx.ui?.app;if(!app)return;
      if(active)app.style.setProperty('--district-art','url("'+art+'")');
      else app.style.removeProperty('--district-art');
      app.classList.toggle('district-background',active);
    };
    gameBgToggle.onchange=()=>{ctx.store.set('dayzview.gameBackground',String(gameBgToggle.checked));updateGameBackground();};
    ctx.subscribe('gameScene',updateGameBackground);ctx.subscribe('artBase',updateGameBackground);
    ctx.timeout(updateGameBackground,0);
    return gameBg;
  };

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
    const headingRail = el('div','room-heading-rail');
    headingRail.append(roomAvatar);
    heading.append(headingRail, roomInfo);

    // ---- YouTube ----
    const yt = ctx.buildYoutube();
    const operatorRoles = new Set(['operator', 'mod', 'super', 'owner', 'admin']);
    const nativeRoleOf = (handle) => {
      const member = N.member(handle);
      if (!member) return null;
      const level = Number(member.mod);
      const levels = { 1: 'operator', 2: 'mod', 3: 'super', 4: 'owner', 5: 'admin' };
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
      const member = selfHandle==null?null:(users.get(String(selfHandle))??N.member(String(selfHandle)));
      const role = ctx.selfRole || ctx.roleOf(String(selfHandle));
      // Late injection may miss the joined frame; the native site exposes
      // operator controls only after a joined operator's permissions load.
      const nativeJoined = window.wss === ctx.roomSocket && ctx.roomSocket?.readyState === 1 &&
        document.getElementById('textarea')?.disabled === false;
      const allowed = selfHandle != null
        ? (member?.mod!=null ? Number(member.mod)>=1 && Number(member.mod)<=5 : operatorRoles.has(role || nativeRoleOf(String(selfHandle))))
        : nativeJoined && N.shown('youtube-close-embed');
      yt.setAccess(allowed);
    };
    syncYoutubeAccess();
    ctx.subscribe('roster', syncYoutubeAccess);
    ctx.subscribe('people', syncYoutubeAccess);

    // ---- Members ----
    const membersHead = el('div', 'members-head');
    const membersCount = el('span', 'yt-count');
    const memberFilter=el('select','member-filter');memberFilter.setAttribute('aria-label','Filter room members');
    for(const [value,label] of window.DZVMemberFilter.options){const opt=el('option','',label);opt.value=value;memberFilter.append(opt);}
    membersHead.append(el('span', '', 'In the room'), membersCount,memberFilter);
    const members = el('div', 'members');
    const more = el('span', 'members-more');
    more.hidden = true;
    const membersWrap = el('div', 'members-wrap sidebar-section');
    membersWrap.dataset.section = 'room';
    const membersEmpty=el('div','member-empty','No matching members.');membersEmpty.hidden=true;
    membersWrap.append(membersHead, members, more,membersEmpty);

    // ---- Settings ----
    const settings = el('section', 'settings sidebar-section');
    settings.dataset.section = 'settings';
    const filters = () => window.__SUI_FILTERS;
    const background = el('label', 'setting background-setting');
    background.title = 'Background color';
    const backgroundInput = el('input', 'background-color');
    backgroundInput.type = 'color';
    const savedBackground = ctx.store.get(BACKGROUND_KEY, DEFAULT_BACKGROUND);
    backgroundInput.value = validBackgroundColor(savedBackground) ? savedBackground : DEFAULT_BACKGROUND;
    backgroundInput.setAttribute('aria-label', 'Background color');
    backgroundInput.title = 'Background color';
    background.append(backgroundInput,el('span','','Background'));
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
      ctx.applyCamsWidth?.(width);
    });
    camWidthRange.addEventListener('change',()=>ctx.store.set('dayzview.camWidth',camWidthRange.value));
    const qualitySetting=el('label','setting camera-quality-setting');
    qualitySetting.append(el('span','','Camera rendering'));
    const qualitySelect=el('select','camera-quality');
    for(const [key,label] of [['performance','Performance'],['balanced','Balanced'],['full','Full size']]){
      const option=el('option','',label);option.value=key;qualitySelect.append(option);
    }
    qualitySelect.value=window.DZVCameraLayout.quality(ctx.store.get('dayzview.cameraQuality'));
    qualitySelect.title='Limit displayed camera pixels; incoming stream quality is unchanged';
    qualitySelect.addEventListener('change',()=>{
      ctx.store.set('dayzview.cameraQuality',qualitySelect.value);
      ctx.applyCameraQuality?.(qualitySelect.value);
    });
    qualitySetting.append(qualitySelect);
    // Appearance-only settings. The command prefix, connection and host
    // settings live in the extension popup.
    const notificationButton=ctx.iconButton('bell','Game notifications','setting-icon');
    const notificationSetting=el('div','notification-setting');
    notificationSetting.append(notificationButton,el('span','','City news'));
    const settingsRow=el('div','settings-row');
    const cameraInfoSetting=el('div','camera-info-setting');
    const cameraInfoButton=ctx.iconButton('eye','Camera info','setting-icon');
    cameraInfoSetting.append(cameraInfoButton,el('span','','Camera info'));
    const quickSettings=el('div','rail-quick-settings');
    const railNews=ctx.iconButton('bell','City news','setting-icon');
    const railCamera=ctx.iconButton('eye','Camera info','setting-icon');
    quickSettings.append(railNews,railCamera);
    const syncCameraInfo=()=>{
      const enabled=ctx.cameraInfo!==false;
      for(const button of [cameraInfoButton,railCamera]){
        button.classList.toggle('on',enabled);
        button.setAttribute('aria-pressed',String(enabled));
        ctx.setIcon(button,enabled?'eye':'eye-off');
        ctx.setLabel(button,enabled?'Hide camera information':'Show camera information');
      }
    };
    cameraInfoButton.onclick=()=>ctx.applyCameraInfo?.(ctx.cameraInfo===false);
    railCamera.onclick=cameraInfoButton.onclick;
    ctx.subscribe('cameraInfo',syncCameraInfo);
    syncCameraInfo();
    settingsRow.append(background,notificationSetting,cameraInfoSetting);
    const pinchSetting=el('div','pinch-setting');
    const pinchLabel=el('label','pinch-label');
    const pinchToggle=el('input','pinch-toggle');pinchToggle.type='checkbox';
    pinchToggle.setAttribute('aria-label','Pinch & Squeeze Mode');
    pinchLabel.append(el('span','','Pinch & Squeeze Mode'),pinchToggle);
    const pinchHint=el('small','pinch-hint','Hold and drag to swap or move. Pinch or Shift + scroll to resize.');
    const pinchReset=el('button','pinch-reset','Reset camera layout');pinchReset.type='button';
    const syncPinch=()=>{pinchToggle.checked=ctx.pinchMode===true;pinchReset.hidden=!pinchToggle.checked;pinchHint.hidden=!pinchToggle.checked;};
    pinchToggle.addEventListener('change',()=>ctx.applyPinchMode?.(pinchToggle.checked));
    pinchReset.onclick=()=>ctx.resetPinchLayout?.();
    ctx.subscribe('pinchMode',syncPinch);syncPinch();
    pinchSetting.append(pinchLabel,pinchHint,pinchReset);
    const duration=el('div','chat-duration-setting');
    const time=el('input','chat-duration-range');time.type='range';time.min='5';time.max='120';time.step='5';time.value=String(Math.max(5,Math.min(120,Number(ctx.store.get('dayzview.chatSeconds','20'))||20)));
    time.setAttribute('aria-label','Chat message display duration');
    const seconds=el('b','chat-duration-value',time.value+'s');
    const header=el('div','chat-duration-header');header.append(el('span','','Message timer'),seconds);
    time.oninput=()=>{seconds.textContent=time.value+'s';ctx.store.set('dayzview.chatSeconds',time.value);};
    const marks=el('div','timer-marks');for(const m of ['5,000 ms','62,500 ms','120,000 ms'])marks.append(el('small','',m));duration.append(header,time,marks);
    const resetColors=[];
    const colorSetting=(label,key,defaultColor,defaultOpacity,apply)=>{
      const box=el('div','custom-color-setting'),color=el('input',''),alpha=el('input',''),value=el('output','');
      color.setAttribute('aria-label',label+' color');alpha.setAttribute('aria-label',label+' opacity');
      color.type='color';color.value=ctx.store.get(key,defaultColor);alpha.type='range';alpha.min='0';alpha.max='100';alpha.value=ctx.store.get(key+'.opacity',String(defaultOpacity));
      const change=(event)=>{
        value.textContent=alpha.value+'%';
        if(event){ctx.store.set(key,color.value);ctx.store.set(key+'.opacity',alpha.value);}
        if(event||ctx.store.get(key,''))apply(color.value+Math.round(Number(alpha.value)*255/100).toString(16).padStart(2,'0'));
      };
      resetColors.push(()=>{
        ctx.store.remove(key);ctx.store.remove(key+'.opacity');
        color.value=defaultColor;alpha.value=String(defaultOpacity);change();
      });
      color.oninput=alpha.oninput=change;box.append(el('span','',label),color,alpha,value);change();return box;
    };
    const originalVars=new Map();const setVar=(key,v)=>{if(!originalVars.has(key))originalVars.set(key,document.documentElement.style.getPropertyValue(key));document.documentElement.style.setProperty(key,v);};ctx.onCleanup(()=>{for(const [key,v] of originalVars)if(v)document.documentElement.style.setProperty(key,v);else document.documentElement.style.removeProperty(key);});
    const colors=el('div','custom-color-settings');
    colors.append(colorSetting('Side panel','dayzview.sideColor','#000000',80,v=>setVar('--dzv-side-color',v)),colorSetting('Background tint','dayzview.tintColor','#0b0d12',0,v=>setVar('--dzv-bg-tint',v)));
    const reset=el('button','pinch-reset','Reset room rankings');reset.type='button';reset.onclick=()=>{if(confirm('Reset local activity and camera votes for this room?')){ctx.activity.clear();ctx.cameraVotes.clear();ctx.order.splice(0,ctx.order.length,...users.keys());for(const h of users.keys())ctx.statsOf(h,true);ctx.emit('people');}};
    const resetSettings=el('button','pinch-reset','Reset all settings');
    resetSettings.type='button';
    resetSettings.onclick=()=>{
      if(!confirm('Restore sidebar settings and the camera layout for this room? Rankings, favourites and game connections will stay unchanged.'))return;
      backgroundInput.value=DEFAULT_BACKGROUND;
      applyBackgroundInput();
      for(const restore of resetColors)restore();
      for(const [key,v] of originalVars){
        if(v)document.documentElement.style.setProperty(key,v);
        else document.documentElement.style.removeProperty(key);
      }
      time.value='20';time.oninput();
      const gameToggle=settings.querySelector('.game-background-toggle');
      gameToggle.checked=false;gameToggle.onchange();
      if(!ctx.gameNotifications)toggleNotifications();
      ctx.applyCameraInfo(true);
      ctx.resetPinchLayout();
      ctx.applyPinchMode(false);
      camWidthRange.value='100';camWidthValue.value='100%';ctx.applyCamsWidth(100);
      qualitySelect.value=window.DZVCameraLayout.quality(null);
      ctx.applyCameraQuality(qualitySelect.value);
      for(const key of ['camWidth','cameraQuality','messageColor','messageColor.opacity'])ctx.store.remove('dayzview.'+key);
    };
    const resetRow=el('div','settings-reset-row');
    resetRow.append(reset,resetSettings);
    settings.append(settingsRow,colors,duration,pinchSetting,camWidth,qualitySetting,resetRow);
    ctx.gameNotifications=ctx.store.get('dayzview.gameNotifications','true')!=='false';
    const syncNotificationButton=(button)=>{
      const enabled=ctx.gameNotifications===true;
      button.classList.toggle('on',enabled);button.setAttribute('aria-pressed',String(enabled));
      ctx.setIcon(button,enabled?'bell':'bell-off');
      ctx.setLabel(button,enabled?'Turn off game notifications':'Turn on game notifications');
    };
    const toggleNotifications=()=>{
      ctx.gameNotifications=!ctx.gameNotifications;
      ctx.store.set('dayzview.gameNotifications',String(ctx.gameNotifications));
      ctx.emit('gameNotifications',ctx.gameNotifications);
    };
    notificationButton.onclick=railNews.onclick=toggleNotifications;
    const syncNews=()=>{syncNotificationButton(notificationButton);syncNotificationButton(railNews);};
    syncNews();ctx.subscribe('gameNotifications',syncNews);
    notificationSetting.hidden=railNews.hidden=!!window.DZV_HOST_VIEW;

    // ---- Private inbox and panel state ----
    const side=el('aside','side');
    let currentSection='room';
    let inboxUI;
    const isInboxVisible=()=>currentSection==='private'&&side.classList.contains('expanded');
    inboxUI=ctx.buildPrivateInbox({reveal:()=>{selectSection('private');open();},isVisible:isInboxVisible,minimize:()=>collapseNow()});
    const railSettings=ctx.iconButton('sliders','Open settings','rail-section-button');
    railSettings.onclick=()=>{if(side.classList.contains('expanded')&&currentSection==='settings')collapseNow();else{selectSection('settings');open();}};
    const railRoom=ctx.iconButton('users','Open room members','rail-section-button');
    railRoom.onclick=()=>{if(side.classList.contains('expanded')&&currentSection==='room')collapseNow();else{selectSection('room');open();}};
    headingRail.append(inboxUI.inbox,railSettings,railRoom);
    const privateWrap=inboxUI.wrap;

    // ---- Sidebar section accordion ----
    const sectionNav = el('nav', 'sidebar-section-nav');
    const sectionButtons = new Map();
    for (const [name, label, ic] of [['private','Private messages','inbox'],['playlist','YouTube playlist','queue'],['room','Room members','users'],['settings','Settings','sliders'],['bans','Room bans','ban']]) {
      const button = ctx.iconButton(ic,label,'sidebar-section-button');
      button.type = 'button';
      button.dataset.section = name;
      sectionButtons.set(name, button);
      sectionNav.append(button);
    }

    const bans=el('section','settings sidebar-section'),banRows=el('div','ban-rows'),refreshBans=el('button','pinch-reset','Refresh bans');
    bans.dataset.section='bans';bans.append(el('b','','Room bans'),refreshBans,banRows);
    const canBans=()=>{
      const h=N.selfHandle();
      if(h==null)return false;
      const id=String(h), level=users.get(id)?.mod??N.member(id)?.mod;
      if(level!=null)return [2,3,4,5].includes(Number(level));
      return ['mod','moderator','super','owner','admin'].includes(ctx.selfRole||ctx.roleOf(id)||nativeRoleOf(id));
    };
    let lastBanRequest=0;
    const requestBans=()=>{if(!canBans()||Date.now()-lastBanRequest<2000)return;lastBanRequest=Date.now();banRows.replaceChildren(el('p','',ctx.SUI.send({stumble:'banlist'})?'Loading bans…':'Reconnect to view bans.'));};
    refreshBans.onclick=requestBans;
    ctx.subscribe('banlist',rows=>{if(!canBans())return;banRows.replaceChildren();for(const pair of rows){if(!Array.isArray(pair)||pair.length<2)continue;const line=el('div','ban-row'),name=String(pair[1]),button=el('button','pinch-reset','Unban');line.append(el('span','',name),button);button.onclick=()=>{if(canBans()&&confirm('Remove ban for '+name+'?')){ctx.SUI.send({stumble:'unban',username:name,id:String(pair[0])});button.disabled=true;ctx.timeout(requestBans,2100);}};banRows.append(line);}if(!banRows.children.length)banRows.append(el('p','','No bans.'));});
    const sections = { room: membersWrap, settings, private: privateWrap, playlist:yt.section,bans };
    const selectSection = (name) => {
      if(name==='playlist'&&!yt.canAccess()||name==='bans'&&!canBans())name='room';if(name==='bans')requestBans();
      currentSection=name;side.dataset.section=name;
      yt.closeFly();yt.hideNotice();
      if(name!=='private')inboxUI.closePicker();
      for (const [key, section] of Object.entries(sections)) {
        const active = key === name;
        section.classList.toggle('active', active);
        section.hidden = !active;
        sectionButtons.get(key).classList.toggle('active', active);
        sectionButtons.get(key).setAttribute('aria-expanded', active ? 'true' : 'false');
      }
      railSettings.setAttribute('aria-pressed',String(name==='settings'));railRoom.setAttribute('aria-pressed',String(name==='room'));
      yt.setPlaylistActive(name==='playlist');
      inboxUI.refreshVisibility();
    };
    sectionButtons.forEach((button, name) => button.addEventListener('click', () => selectSection(name)));
    const syncBans=()=>{sectionButtons.get('bans').hidden=!canBans();if(!canBans()&&currentSection==='bans')selectSection('room');};
    ctx.subscribe('roster',syncBans);ctx.subscribe('people',syncBans);syncBans();
    selectSection('room');
    const syncPlaylistTab=()=>{const allowed=yt.canAccess();sectionButtons.get('playlist').hidden=!allowed;if(!allowed&&currentSection==='playlist')selectSection('room');};
    ctx.subscribe('youtube-access',syncPlaylistTab);syncPlaylistTab();

    const pmTab=sectionButtons.get('private');
    const pmTabCount=el('span','pm-tab-count');pmTabCount.hidden=true;pmTab.append(pmTabCount);
    const updatePmCount=n=>{pmTabCount.hidden=!n;pmTabCount.textContent=n>99?'99+':String(n);ctx.setLabel(pmTab,n?'Private messages, '+n+' unread':'Private messages');};
    ctx.subscribe('pm-count',updatePmCount);updatePmCount(ctx.pm.total);

    // ---- Panel ----
    side.style.setProperty('--room-accent', accentOf());
    side.style.setProperty('--room-accent-secondary', accent2Of());
    // Keep room appearance controls together, ahead of layout settings.
    settings.insertBefore(ctx.buildGameBackgroundSetting(),pinchSetting);
    side.append(heading, yt.rail, quickSettings, inboxUI.rail, sectionNav, membersWrap, settings, privateWrap,yt.section,bans);

    // Expand on hover/focus, collapse after a short grace period. Never collapse while a slider is being dragged.
    let leaveTimer = 0, pressing = false, collapsedByUser=false;
    const setExpanded=value=>{
      if(side.classList.contains('expanded')===value)return;
      if(value){ctx.clear(flyTimer);memberFly.hidden=true;}
      side.classList.toggle('expanded',value);yt.setExpanded(value);yt.setPlaylistActive(value&&currentSection==='playlist');
    };
    const open = () => { collapsedByUser=false;ctx.clear(leaveTimer);setExpanded(true);inboxUI.refreshVisibility(); };
    const collapseNow=()=>{
      collapsedByUser=true;ctx.clear(leaveTimer);
      const focused=side.getRootNode().activeElement;if(side.contains(focused))focused.blur();
      setExpanded(false);inboxUI.closePicker();inboxUI.refreshVisibility();
    };
    const close = () => {
      ctx.clear(leaveTimer);
      leaveTimer = ctx.timeout(() => {
        if (pressing || side.matches(':hover') || side.matches(':focus-within')) return;
        setExpanded(false);
        inboxUI.closePicker();inboxUI.refreshVisibility();
        members.scrollTop = 0;
      }, COLLAPSE_DELAY_MS);
    };
    // Only avatar/member surfaces expand on hover. Inbox, settings, YouTube,
    // game/media controls and empty space do not move underneath a click.
    const roomTrigger=target=>!!target?.closest?.('.room-avatar,.members-more');
    const hoverOpen=target=>{if(!collapsedByUser&&!side.classList.contains('expanded')&&roomTrigger(target)){selectSection('room');open();}};
    side.addEventListener('pointerover',e=>hoverOpen(e.target));
    side.addEventListener('pointerenter',()=>ctx.clear(leaveTimer));
    side.addEventListener('pointerleave',()=>{collapsedByUser=false;close();});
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
      // The native room keeps its own broadcast cache; restore custom
      // per-user volume overrides after the native master-volume event.
      ctx.applyCameraVolumes?.();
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
    const memberFly=el('div','member-flyout');memberFly.hidden=true;yt.flyouts.append(memberFly);
    let flyTimer=0;
    const hideFly=()=>{ctx.clear(flyTimer);flyTimer=ctx.timeout(()=>{memberFly.hidden=true;},220);};
    memberFly.onpointerenter=()=>ctx.clear(flyTimer);memberFly.onpointerleave=hideFly;
    function showMemberFly(handle,user,anchor){
      if(side.classList.contains('expanded')||N.isSelf(handle))return;ctx.clear(flyTimer);
      const title=el('b','',user.nick||user.username||handle),sub=el('small','',Number(user.guest)===1?'Guest':'@'+user.username),actions=el('div','member-fly-actions');
      for(const [ic,label,fn] of [['message','Message',()=>ctx.privateMessage(handle)],['volume-x','Mute / unmute',()=>ctx.toggleUserMuted(handle)],['eye-off','Hide / show',()=>ctx.toggleUserHidden(handle)]]){const btn=ctx.iconButton(ic,label,'ibtn xs');btn.onclick=fn;actions.append(btn);}
      memberFly.replaceChildren(title,sub,actions);memberFly.hidden=false;
      const a=anchor.getBoundingClientRect(),parent=yt.flyouts.getBoundingClientRect();memberFly.style.top=Math.max(0,Math.min(a.top-parent.top,innerHeight-memberFly.offsetHeight-8))+'px';
      memberFly.style.left=Math.max(0,a.right-parent.left+5)+'px';
    }
    const profiles=new Map(),pendingProfiles=new Map();
    const savedFavorites=ctx.store.json('dayzview.favorites',[]);
    const favorites=new Set(Array.isArray(savedFavorites)?savedFavorites:[]);
    const profileKey=u=>Number(u?.guest)!==1&&u?.username&&u.username.toLowerCase()!=='guest'?u.username.toLowerCase():null;
    const ageSummary=el('small','member-age-summary','Average age: —');
    membersWrap.append(ageSummary);
    function updateAge(){
      const names=new Set([...users.values()].map(profileKey).filter(Boolean));
      const ages=[...names].map(n=>profiles.get(n)?.age).filter(a=>Number.isInteger(a)&&a>0&&a<130);
      ageSummary.textContent=ages.length?'Average shared age: '+Math.round(ages.reduce((a,b)=>a+b,0)/ages.length)+' · '+ages.length+'/'+names.size:'Average shared age: —';
    }
    let profilePause=0;const attempted=new Set();
    ctx.interval(()=>{if(!side.classList.contains('expanded')||currentSection!=='room'||Date.now()<profilePause||pendingProfiles.size)return;const u=[...users.values()].find(u=>profileKey(u)&&!attempted.has(profileKey(u))&&!profiles.has(profileKey(u)));if(u){attempted.add(profileKey(u));void profileFor(u);}},6000);
    async function profileFor(u){
      const k=profileKey(u);if(!k)return null;
      if(profiles.has(k))return profiles.get(k);
      if(pendingProfiles.has(k))return pendingProfiles.get(k);
      if(Date.now()<profilePause)return null;
      const cookie=document.cookie.match(/(?:^|; )sc_csrf=([^;]*)/);if(!cookie)return null;
      const task=(async()=>{try{
        const res=await fetch('/api/profile',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Sc-Token':decodeURIComponent(cookie[1])},body:JSON.stringify({name:k})});
        if(res.status===429){profilePause=Date.now()+60000;return null;}if(!res.ok)return null;
        const p=await res.json();if(p.error!==undefined)return null;
        const age=Number(p.age),value={age:Number.isInteger(age)&&age>0&&age<130?age:null,bio:typeof p.description==='string'?p.description.slice(0,500):''};
        profiles.set(k,value);updateAge();return value;
      }catch{return null;}finally{pendingProfiles.delete(k);}})();
      pendingProfiles.set(k,task);return task;
    }
    const entries = new Map();   // handle -> parts
    let openMember = null, memberSeq = 0;
    const toggleMember = handle => {
      openMember = openMember === handle ? null : handle;
      for (const [id,item] of entries) {
        const expanded = id === openMember;
        item.toggle.setAttribute('aria-expanded', String(expanded));
        item.details.hidden = !expanded;
        item.entry.classList.toggle('member-open', expanded);
        if(expanded)void item.loadProfile();
      }
    };
    const cameraActive = (handle,user) =>
      (Array.isArray(user?.broadcasting) && user.broadcasting.includes('video')) ||
      !!N.broadcast(handle)?.video ||
      [...ctx.cams.values()].some(c=>String(c.owner)===String(handle)&&!!c.video);
    const buildEntry = (handle, name, user) => {
      const entry = el('div', 'member');
      const avatar = ctx.createAvatar(name, user, 'member-avatar');
      avatar.dataset.user = handle;
      const label = el('span', 'member-name', name);
      const header = el('div','member-header');
      const toggle = el('button','member-toggle');
      toggle.type = 'button';
      const chevron = el('span','member-chevron'); chevron.append(ctx.icon('chevron-down'));
      toggle.append(avatar,label,chevron);
      toggle.onpointerenter=()=>showMemberFly(handle,user,avatar);toggle.onpointerleave=hideFly;
      toggle.setAttribute('aria-expanded',String(openMember===handle));
      const details = el('div','member-details');
      details.id = 'member-details-'+(++memberSeq);
      toggle.setAttribute('aria-controls',details.id);
      toggle.onclick = () => { if(!side.classList.contains('expanded'))return; toggleMember(handle); };
      const profile=el('div','member-profile'),username=el('b','',profileKey(user)?'@'+user.username:'Guest'),age=el('small',''),bio=el('p','');
      profile.append(username,age,bio);details.append(profile);
      const loadProfile=async()=>{const p=await profileFor(user);if(!p)return;age.textContent=p.age?'Age '+p.age:'';bio.textContent=p.bio;bio.hidden=!p.bio;};
      const star=el('button','member-star',favorites.has(profileKey(user))?'★':'☆');star.type='button';star.title='Favorite';star.hidden=!profileKey(user);
      star.onclick=e=>{e.stopPropagation();const k=profileKey(user);if(!k)return;if(favorites.has(k))favorites.delete(k);else favorites.add(k);star.textContent=favorites.has(k)?'★':'☆';ctx.store.set('dayzview.favorites',JSON.stringify([...favorites]));renderMembers();};
      details.hidden = openMember!==handle;
      entry.classList.toggle('member-open',openMember===handle);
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
      actions.append(pm, hide, ignore);
      const moderation = el('div','member-moderation');
      moderation.setAttribute('aria-label','Moderation actions');
      const closeCam = ctx.iconButton('video-off', 'Close camera', 'ibtn xs');
      const kick = ctx.iconButton('log-out','Kick user','ibtn xs');
      const ban = ctx.iconButton('ban','Ban user','ibtn xs');
      for(const [button,action,label] of [[closeCam,'close','Close camera for'],[kick,'kick','Kick'],[ban,'ban','Ban']]){
        ctx.setLabel(button,label+' '+name);
        button.onclick=()=>{if(ctx.canModerateUser(handle)&&(action!=='close'||cameraActive(handle,users.get(handle))))N.moderationAction(handle,action);};
      }
      moderation.append(closeCam,kick,ban);
      moderation.hidden=true;
      header.append(toggle,volume,star);
      actions.append(moderation);details.append(actions);
      entry.append(header,details);
      return { entry, avatar, label, toggle, details,loadProfile, volume, slider, value, hide, ignore, pm, moderation, closeCam, name,
        avatarKey:JSON.stringify([user.username,user.avatar,user.guest]) };
    };

    const renderMembers = () => {
      const roleOf=h=>{const u=N.member(h)||users.get(h);return Number(u?.mod)===5?'admin':ctx.roleOf(h)||nativeRoleOf(h)||(Number(u?.guest)===1||String(u?.username).toLowerCase()==='guest'?'guest':'member');};
      const {ranked,ranks,list,choice}=window.DZVMemberFilter.filter(ctx.order,{choice:memberFilter.value,exists:h=>users.has(h),role:roleOf,volume:ctx.userVolume,isSelf:N.isSelf,favorite:h=>favorites.has(profileKey(users.get(h)))});
      const keep = new Set(list);
      for (const [handle, item] of entries) {
        if (!keep.has(handle)) { item.entry.remove(); entries.delete(handle); if(openMember===handle)openMember=null; }
      }
      list.forEach((handle, i) => {
        const user = users.get(handle);
        const name = user.nick || user.username || String(handle);
        let item = entries.get(handle);
        if (item && (item.name !== name || item.avatarKey!==JSON.stringify([user.username,user.avatar,user.guest]))) { item.entry.remove(); entries.delete(handle); item = null; }   // renamed: redraw the initial
        if (!item) { item = buildEntry(handle, name, user); entries.set(handle, item); members.append(item.entry); }

        const member = N.member(handle);
        const avatarColor=N.color(member,'backgroundcolor')||N.nameBackground(handle);
        const level=String(ctx.userVolume(handle));
        const self=N.isSelf(handle),rank=ranks.get(handle);
        const isHidden=ctx.hiddenUsers.has(handle),isIgnored=ctx.ignoredUsers.has(handle);
        const mayModerate=!self&&ctx.canModerateUser(handle),onCam=mayModerate&&cameraActive(handle,user);
        const key=JSON.stringify([avatarColor,level,self,rank,i,isHidden,isIgnored,mayModerate,onCam]);
        if(item.renderKey===key)return;
        item.renderKey=key;
        item.label.style.color='#fff';
        item.avatar.style.borderColor=avatarColor;
        if(item.slider.value!==level)item.slider.value=level;
        item.value.textContent=`${level}%`;
        item.volume.hidden=self;
        item.pm.hidden=self;item.toggle.classList.toggle('self-member',self);
        item.hide.hidden=self; item.ignore.hidden=self;
        item.moderation.hidden=!mayModerate;item.closeCam.hidden=!onCam;
        item.entry.style.order=i;
        item.entry.classList.toggle('extra',i>=RAIL_AVATARS);
        for(const r of [1,2,3])item.entry.classList.toggle(`rank-${r}`,rank===r-1);
        item.entry.classList.toggle('first-visible',i===0);
        item.avatar.title=`#${rank+1} · ${name}`;
        item.hide.classList.toggle('on',isHidden);
        ctx.setIcon(item.hide,isHidden?'eye':'eye-off');
        ctx.setLabel(item.hide,`${isHidden?'Show':'Hide'} ${name}`);
        item.ignore.classList.toggle('on',isIgnored);
        ctx.setLabel(item.ignore,`${isIgnored?'Unignore':'Ignore'} ${name}`);
      });
      updateAge();
      membersCount.textContent = choice==='ranked'?String(list.length):`${list.length}/${ranked.length}`;
      membersEmpty.hidden=list.length!==0;
      const extra = Math.max(0, list.length - RAIL_AVATARS);
      more.hidden = extra === 0;
      more.textContent = `+${extra}`;
    };
    memberFilter.value='ranked';
    memberFilter.addEventListener('change',()=>{members.scrollTop=0;renderMembers();});
    ctx.subscribe('people', renderMembers);
    ctx.subscribe('broadcast', renderMembers);
    ctx.subscribe('reset',()=>{toggleMember(null);renderMembers();});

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
        pill.style.backgroundColor=N.nameBackground(handle);
        if (pill.lastChild.textContent !== name) pill.lastChild.textContent = name;
      }
    };

    ctx.onCleanup(() => { entries.clear(); pills.clear(); profiles.clear();pendingProfiles.clear(); });
    return { side, speakerOverlay, renderMembers, renderSpeakers, flyouts:yt.flyouts };
  };
})();
