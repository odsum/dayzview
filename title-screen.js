// A single, non-interactive title per room document, only after player admission.
(() => {
  'use strict';
  if (window.DZVTitle) return;
  let shown = false, host = null, timer = null, pending = false;
  const hide = () => {
    pending = false;
    clearTimeout(timer);
    timer = null;
    window.removeEventListener('message', onArt);
    host?.remove();
    host = null;
  };
  function onArt(e) {
    if (e.source === window && e.origin === location.origin && e.data?.dayzview === 'art-base')
      attempt();
  }
  function attempt() {
    if (!pending || shown || host) return;
    const src = window.DZVArt?.titleUrl?.();
    if (!src || !document.documentElement) return;
    const panel = document.createElement('div');
    const root = panel.attachShadow({mode:'closed'});
    const style = document.createElement('style');
    style.textContent = ':host{all:initial;position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;pointer-events:none!important} img{display:block;width:min(82vw,850px);max-height:78vh;object-fit:contain;box-shadow:0 3px 10px #0008;border-radius:7px;opacity:0;pointer-events:none}img.run{animation:dzv-intro 2s ease-in-out both}@keyframes dzv-intro{0%{opacity:0}13%,85%{opacity:1}100%{opacity:0}}@media(prefers-reduced-motion:reduce){img.run{animation:none;opacity:1}}';
    const img = document.createElement('img');
    img.alt = 'NSS Presents — Mo’ Money Mo’ Problems — HU$TLE City';
    img.draggable = false;
    img.decoding = 'async';
    img.onload = () => {
      if (host !== panel || !pending) return;
      shown = true; pending = false; clearTimeout(timer);
      window.removeEventListener('message',onArt);
      img.className = 'run';
      timer=setTimeout(hide,2000);
    };
    img.onerror = hide;
    root.append(style,img);
    host = panel;
    panel.setAttribute('aria-hidden','true');
    document.documentElement.append(panel);
    img.src = src;
  }
  function show() {
    if (shown || pending || window.DZV_HOST_VIEW || window.DZV_BOT) return;
    pending = true;
    window.addEventListener('message',onArt);
    timer = setTimeout(hide,3000);
    attempt();
    if (!host) window.postMessage({dayzview:'art-request'},location.origin);
  }
  window.DZVTitle = {show,hide};
})();
