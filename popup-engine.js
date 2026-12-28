// popup-engine.js — where the game server is. Rooms register and players join on their own after that.
'use strict';
(async () => {
  const byId = (id) => document.getElementById(id);
  const say = (text) => { byId('engine-status').textContent = text; };
  const { serverUrl = '' } = await chrome.storage.local.get('serverUrl');
  byId('server').value = serverUrl;
  say(serverUrl ? 'Connected. Open a room to play.' : 'Not connected.');

  byId('save-player-link')?.addEventListener('click',async()=>{
    const code=byId('player-link').value.trim().toLowerCase();
    const {serverUrl:base}=await chrome.storage.local.get('serverUrl');
    if(!base||!(/^[a-f0-9]{32}$/.test(code)))return say('Connect your game server and enter the code from the bot PM.');
    await chrome.storage.session.set({playerLink:{base,code}});
    byId('player-link').value='';
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(/^https:\/\/stumblechat\.com\/room\//i.test(tab?.url??''))await chrome.tabs.reload(tab.id);
    say('Link code saved for this session. Open or reload your room to link.');
  });
  byId('engine-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const value = byId('server').value.trim();
    if (!value) { await chrome.storage.local.remove('serverUrl'); return say('Game turned off.'); }
    let url;
    try { url = new URL(value); } catch { return say('Enter the server address, starting with https://'); }
    const local = ['localhost', '127.0.0.1'].includes(url.hostname);
    if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return say('The server needs https:// (http only on this computer).');
    // Must be asked straight from the click.
    if (!await chrome.permissions.request({ origins: [`${url.protocol}//${url.hostname}/*`] })) return say('Access to the server was not allowed.');
    const base = url.href.replace(/\/+$/, '');
    say('Checking…');
    try {
      const res = await fetch(`${base}/v1/health`, { signal: AbortSignal.timeout(10000) });
      if (!(await res.json()).ok) throw new Error();
    } catch { return say('No game server answered there.'); }
    await chrome.storage.local.set({ serverUrl: base });
    say('Connected. Open a room to play.');
  });
})();
