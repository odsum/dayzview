// media.js — broadcast, screen share, mic and "hide myself" buttons. They press the site's own controls, so the
// native page keeps owning the WebRTC session; this file only mirrors their state and sends the clicks.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { el } = ctx;
  const N = ctx.native;

  const button = (icon, label, cls = '') => {
    const b = ctx.iconButton(icon, label, `media-btn ${cls}`.trim());
    b.append(el('span', 'lbl', label));          // shown while the panel is open
    return b;
  };
  const rename = (b, label) => { ctx.setLabel(b, label); b.querySelector('.lbl').textContent = label; };

  ctx.buildMedia = () => {
    const broadcast = button('video', 'Broadcast');
    const screen = button('screen', 'Share screen');
    const settings = button('sliders', 'Media settings');
    const mic = button('mic', 'Mute yourself', 'self');
    const hideSelf = button('eye-off', 'Hide yourself', 'self');
    const selfRow = el('div', 'media-self');
    selfRow.append(mic, hideSelf);
    selfRow.hidden = true;
    const box = el('div', 'media');
    box.append(selfRow, broadcast, screen, settings);

    broadcast.onclick = () => N.press(broadcast.classList.contains('on') ? 'media-stop' : 'media-broadcast');
    screen.onclick = () => N.press('media-screen');
    // The native settings dialog lives in the hidden page, so show that page until the person comes back.
    settings.onclick = () => { N.press('media-settings'); ctx.showNative(true); };

    // ---- Microphone ----
    let micOpen = false, mutedForBroadcast = false;
    const micControl = () => document.querySelector('#media-openmic input[type="checkbox"]');
    const showMic = (open) => {
      micOpen = open;
      mic.classList.toggle('on', !open);
      ctx.setIcon(mic, open ? 'mic' : 'mic-off');
      rename(mic, open ? 'Mute yourself' : 'Unmute yourself');
    };
    const setMic = (open) => {
      const site = window.StumbleChat;
      if (site?.Videos) {
        site.Videos.OpenMic = open;
        site.Videos.AudioPaused = !open;
        site.Videos.AudioAwaitingPause = open;
      }
      const audio = N.selfHandle() != null ? N.broadcast(N.selfHandle())?.audio : null;
      const ptt = document.querySelector('#media-ptt');
      if (ptt) ptt.innerText = open ? 'TALKING...' : 'TALK';
      if (open) audio?.resume?.(); else audio?.pause?.();
      const control = micControl();
      if (control && control.checked !== open) {
        control.checked = open;
        control.dispatchEvent(new Event('change', { bubbles: true }));
      }
      showMic(open);
    };
    mic.onclick = () => setMic(!micOpen);
    ctx.listen(window, 'change', (event) => {          // the native checkbox changed (keyboard shortcut, its own button)
      if (!event.target?.closest?.('#media-openmic') && event.target?.id !== 'media-openmic') return;
      const control = micControl();
      if (control) showMic(!!control.checked);
    });
    showMic(false);

    // ---- Hiding my own camera ----
    const setSelfVideo = (enabled) => {
      const streams = new Set();
      const self = N.selfHandle();
      const own = self != null ? N.broadcast(self) : null;
      for (const value of own ? Object.values(own) : []) {
        if (value instanceof MediaStream) streams.add(value);
        if (value instanceof HTMLMediaElement && value.srcObject) streams.add(value.srcObject);
      }
      if (own?.stream) streams.add(own.stream);
      if (own?.element?.srcObject) streams.add(own.element.srcObject);
      for (const [source, cam] of ctx.cams) {            // our own mirrors of the site's <video> elements
        if (self != null && cam.owner != null && String(cam.owner) === String(self) && source.srcObject) streams.add(source.srcObject);
      }
      if (self != null) {
        for (const node of document.querySelectorAll('[video-id]')) {
          if (String(node.getAttribute('video-id')) !== String(self)) continue;
          if (node.srcObject) streams.add(node.srcObject);
          for (const media of (node.closest('.video-wrapper') || node).querySelectorAll('audio,video')) {
            if (media.srcObject) streams.add(media.srcObject);
          }
        }
      }
      for (const stream of streams) for (const track of stream.getVideoTracks()) track.enabled = enabled;
    };
    const showHideSelf = () => {
      hideSelf.classList.toggle('on', !!ctx.hideSelf);
      ctx.setIcon(hideSelf, ctx.hideSelf ? 'video-off' : 'eye-off');
      rename(hideSelf, ctx.hideSelf ? 'Show yourself' : 'Hide yourself');
    };
    hideSelf.onclick = () => {
      const site = window.StumbleChat;
      const self = N.selfHandle();
      if (self == null) return;
      const next = !(typeof site.Self?.Hidden === 'boolean' ? site.Self.Hidden : !!ctx.hideSelf);
      const action = next ? 'hide' : 'unhide';
      for (const items of [site?.Videos?.Menu?.Item, site?.Userlist?.Menu?.Item]) {
        if (typeof items?.[action] !== 'function') continue;
        try { items[action](self); break; } catch { /* try the next menu */ }
      }
      if (site.Self) site.Self.Hidden = next;
      const own = N.broadcast(self);
      if (own?.video?.track) own.video.track.enabled = !next;
      site?.Videos?.View?.(self);
      setSelfVideo(!next);
      ctx.hideSelf = next;
      showHideSelf();
      ctx.layoutCams?.();
    };

    // ---- Mirror the native controls (called by the scheduler) ----
    const sync = () => {
      const stopShown = N.shown('media-stop');
      const broadcasting = stopShown && !N.shown('media-broadcast');
      if (typeof window.StumbleChat?.Self?.Hidden === 'boolean') ctx.hideSelf = window.StumbleChat.Self.Hidden;
      showHideSelf();
      broadcast.classList.toggle('on', broadcasting);
      ctx.setIcon(broadcast, broadcasting ? 'video-off' : 'video');
      broadcast.disabled = !stopShown && !N.shown('media-broadcast');
      rename(broadcast, broadcasting ? 'Stop broadcast' : 'Start broadcast');
      selfRow.hidden = !broadcasting;
      if (broadcasting && ctx.hideSelf) setSelfVideo(false);
      if (broadcasting) {
        if (!mutedForBroadcast) {
          mutedForBroadcast = true;
          setMic(false);
        }
        const control = micControl();
        if (control && !!control.checked !== micOpen) showMic(!!control.checked);
        if (!control) showMic(false);
      } else mutedForBroadcast = false;
      screen.disabled = !N.shown('media-screen');
      settings.disabled = !N.control('media-settings');
    };
    sync();
    return { box, sync };
  };
})();
