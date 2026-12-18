// popup.js — the toolbar menu: the on/off switch, a status line and the version.
'use strict';

const $ = (id) => document.getElementById(id);
const ROOM_URL = /^https:\/\/stumblechat\.com\/room\//;

$('version').textContent = $('version').textContent.replace('%ver%', chrome.runtime.getManifest().version);

function setStatus(state, text) {
  $('status').dataset.state = state;
  $('status').lastElementChild.textContent = text;
}

// Is the current tab a room, and is DAYZVIEW actually running in it?
async function refreshStatus() {
  const enabled = $('enabled').checked;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const inRoom = !!tab?.url && ROOM_URL.test(tab.url);
  if (!inRoom) return setStatus(enabled ? 'idle' : 'off', enabled ? 'Ready. Open a StumbleChat room.' : 'Off. Rooms look like the original site.');
  if (!enabled) return setStatus('off', 'Off in this room.');
  try {
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: () => !!window.SUI });
    setStatus(result ? 'running' : 'reload', result ? 'Running in this room.' : 'Reload this room to start it.');
  } catch {
    setStatus('reload', 'Reload this room to start it.');
  }
}

async function init() {
  const { enabled } = await chrome.storage.local.get({ enabled: true });
  $('enabled').checked = enabled !== false;
  await refreshStatus();
  $('enabled').addEventListener('change', async () => {
    const on = $('enabled').checked;
    setStatus(on ? 'reload' : 'off', on ? 'Starting in this room…' : 'Turning off…');
    await chrome.storage.local.set({ enabled: on });          // background.js reacts to this
    setTimeout(refreshStatus, 700);
  });
}
init();
