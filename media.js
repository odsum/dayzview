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
    const selfRow = el('div', 'media-self');
    selfRow.append(mic);
    selfRow.hidden = true;
    const directory = el('a', 'media-btn');
    directory.href = 'https://stumblechat.com';
    directory.target = '_blank';
    directory.rel = 'noopener';
    ctx.setLabel(directory, 'Directory');
    ctx.setIcon(directory, 'folder');
    directory.append(el('span', 'lbl', 'Directory'));
    const box = el('div', 'media');
    box.append(selfRow, broadcast, screen, settings, directory);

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

    // ---- Mirror the native controls (called by the scheduler) ----
    const sync = () => {
      const stopShown = N.shown('media-stop');
      const broadcasting = stopShown && !N.shown('media-broadcast');
      broadcast.classList.toggle('on', broadcasting);
      ctx.setIcon(broadcast, broadcasting ? 'video-off' : 'video');
      broadcast.disabled = !stopShown && !N.shown('media-broadcast');
      rename(broadcast, broadcasting ? 'Stop broadcast' : 'Start broadcast');
      selfRow.hidden = !broadcasting;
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
