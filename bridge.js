// bridge.js — runs in the extension's isolated world. The page scripts cannot use chrome.* and must never see the
// player token, so they ask here and background.js does the talking to the game server.
(() => {
  'use strict';
  if (window.__dzvBridge) return;
  window.__dzvBridge = true;
  const prefix = (value) => {
    if (!/^[!?$#%~^.:;@+_-]{1,3}$/.test(String(value??''))) return;
    try{localStorage.setItem('dayzview.gamePrefix', value);}catch{}
    window.postMessage({ dayzview: 'prefix', value }, location.origin);
  };
  chrome.storage.local.get('prefix').then(s=>{
    if(s.prefix){prefix(s.prefix);return;}
    let previous;try{previous=localStorage.getItem('dayzview.gamePrefix');}catch{}
    if(/^[!?$#%~^.:;@+_-]{1,3}$/.test(String(previous??'')))chrome.storage.local.set({prefix:previous}).catch(()=>{});
  });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'local') return;
    prefix(c.prefix?.newValue);
    if (c.botKey || c.serverUrl || c.botRoom || c.botEnabled) window.postMessage({dayzview:'bot-reconnect'},location.origin);
  });
  // Only the extension's own static art root is shared, never player credentials.
  const artBase = () => window.postMessage({ dayzview: 'art-base', base: chrome.runtime.getURL('assets/') }, location.origin);
  window.addEventListener('message', (e) => { if (e.source === window && e.origin === location.origin && e.data?.dayzview === 'art-request') artBase(); });
  artBase();
  chrome.runtime.onMessage.addListener((m, sender) => {
    if(sender.id!==chrome.runtime.id)return;
    if(m?.dayzview==='scene')window.postMessage({dayzview:'game-scene',district:m.district,art:m.art},location.origin);
    if(m?.dayzview==='notice')window.postMessage({dayzview:'game-notice',username:m.username,reply:m.reply},location.origin);
  });
  const OPS = ['enter', 'command', 'events', 'leave', 'bot-start', 'bot-command', 'bot-events', 'bot-stop'];
  window.addEventListener('message', async (e) => {
    const d = e.data;
    if (e.source !== window || e.origin !== location.origin || d?.dayzview !== 'req' || !OPS.includes(d.op)) return;
    let res;
    try { res = await chrome.runtime.sendMessage({ op: d.op, payload: d.payload }); }
    catch { res = { error: 'DAYZVIEW was updated. Reload the room' }; }
    window.postMessage({ dayzview: 'res', id: d.id, res }, location.origin);
  });
})();
