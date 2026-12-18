// background.js — owns the on/off switch. The page scripts must run in the page's own world at document_start,
// so instead of a fixed manifest entry they are registered here only while DAYZVIEW is enabled.
// Off means nothing is injected at all: the site runs exactly as it would without the extension.
'use strict';

const SCRIPT_ID = 'dayzview-page';
const ROOM_URL = 'https://stumblechat.com/room/*';
// Load order matters: later files use what earlier ones define.
const PAGE_SCRIPTS = [
  'theme.js', 'filters.js', 'core.js', 'icons.js', 'socket.js', 'native.js', 'game.js', 'chat.js', 'cams.js',
  'youtube.js', 'sidebar.js', 'media.js', 'dock.js', 'main.js',
];

const isEnabled = async () => (await chrome.storage.local.get({ enabled: true })).enabled !== false;

async function showBadge(enabled) {
  await chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
  await chrome.action.setBadgeBackgroundColor({ color: '#6b7280' });
}

// force = re-register even if present (after an install or update the file list may have changed).
async function syncRegistration(force = false) {
  const enabled = await isEnabled();
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (enabled && (force || !existing.length)) {
    if (existing.length) await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    await chrome.scripting.registerContentScripts([{
      id: SCRIPT_ID, js: PAGE_SCRIPTS, matches: [ROOM_URL], runAt: 'document_start', world: 'MAIN', persistAcrossSessions: true,
    }]);
  } else if (!enabled && existing.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
  }
  await showBadge(enabled);
  return enabled;
}

// Apply a change to rooms that are already open without refreshing the page. Dynamic MAIN-world injection
// can observe sockets created after the verification step, and socket.js can attach to an existing window.wss.
async function applyToOpenRooms(enabled) {
  const tabs = await chrome.tabs.query({ url: ROOM_URL });
  await Promise.all(tabs.map(async (tab) => {
    try {
      if (!enabled) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id }, world: 'MAIN', func: () => window.SUI?.destroy?.(),
        });
        return;
      }
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id }, world: 'MAIN', func: () => !!window.SUI,
      });
      if (!result) {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id }, world: 'MAIN', files: PAGE_SCRIPTS,
        });
      }
    } catch {}
  }));
}

let queue = Promise.resolve();           // changes are applied one at a time, in order
const run = (task) => (queue = queue.then(task).catch((e) => console.error('[dayzview]', e)));

chrome.runtime.onInstalled.addListener(() => run(() => syncRegistration(true)));
chrome.runtime.onStartup.addListener(() => run(() => syncRegistration()));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.enabled) return;
  run(async () => applyToOpenRooms(await syncRegistration()));
});
run(() => syncRegistration());           // also whenever the worker wakes up
