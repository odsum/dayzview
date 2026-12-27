// popup.js — the toolbar menu: the on/off switch, a status line and the version.
'use strict';

const $ = (id) => document.getElementById(id);
const ROOM_URL = /^https:\/\/stumblechat\.com\/room\//;

const release = chrome.runtime.getManifest();
$('version').textContent = $('version').textContent.replace('%ver%', release.version_name || release.version);

function setStatus(state, text) {
  $('status').dataset.state = state;
  $('status').lastElementChild.textContent = text;
}

// Is the current tab a room, and is DAYZVIEW actually running in it?
async function refreshStatus() {
  const enabled = $('enabled').checked;
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if(!ROOM_URL.test(tab?.url??''))return setStatus(enabled?'idle':'off',enabled?'Ready. Open a StumbleChat room.':'Off. Rooms look like the original site.');
    const [{result}] = await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>({
      needsReload:!!window.DZV_NEEDS_NATIVE_RELOAD,running:!!(window.SUI||window.DZV_LITE||window.DZV_BOT),lite:window.DZV_LITE?.snapshot?.()??null,
      customView:!!window.SUI,layout:window.__SUI_CTX?.layoutDiagnostics?.()??null
    })});
    if(result?.needsReload)return setStatus('reload','Mode saved · reload current room for clean native chat.');
    if(!enabled)return setStatus(result?.running?'reload':'off',result?.running?'Off requested, but scripts remain. Reload the room.':'Off in this room.');
    if(result?.customView && result.layout?.revision !== 'sidebar-rail-5px-v3')
      return setStatus('reload','Older room layout detected · reload current room to apply the sidebar fix.');
    if(result?.layout?.active && (Math.abs(result.layout.gutter-5)>0.5||result.layout.overlap))
      return setStatus('reload','Room layout mismatch · reload current room and check diagnostics.');
    if(result?.lite){
      const l=result.lite;
      if(!l.settingsReady||!l.playerMode)return setStatus('reload','Native chat · waiting for player settings');
      return setStatus(l.connected?'running':'reload',l.connected?(l.composerFound?'Native chat · game connected':'Game connected · native composer not detected'):l.status??'Native chat · connecting to game');
    }
    setStatus(result?.running?'running':'reload',result?.running?'Running in this room.':'Reload this room to start it.');
  } catch {
    setStatus('reload',enabled?'Reload this room to start it.':'Off saved. Reload the room to ensure scripts are removed.');
  }
}

async function init(){
  const s=await chrome.storage.local.get({enabled:true,customUI:true,prefix:'?'});
  $('enabled').checked=s.enabled!==false;$('custom').checked=s.customUI;$('prefix').value=s.prefix;
  const changeMode=async values=>{
    setStatus('reload','Applying room mode…');
    try{
      await chrome.storage.local.set(values);
      const res=await chrome.runtime.sendMessage({op:'sync-mode'});
      if(res?.error)return setStatus('reload',res.error);
      await refreshStatus();
    }catch(error){setStatus('reload','Setting could not be applied: '+String(error.message??error).slice(0,120));}
  };
  // Install settings handlers before inspecting the room or requesting a browser window.
  $('enabled').addEventListener('change',()=>changeMode({enabled:$('enabled').checked}));
  $('custom').onchange=()=>changeMode({customUI:$('custom').checked});
  let savedPrefix=/^[!?$#%~^.:;@+_-]{1,3}$/.test(s.prefix)?s.prefix:'?';
  $('prefix').value=savedPrefix;
  $('prefix').onchange=async()=>{const value=$('prefix').value.trim();if(!/^[!?$#%~^.:;@+_-]{1,3}$/.test(value)){$('prefix').value=savedPrefix;return;}try{await chrome.storage.local.set({prefix:value});savedPrefix=value;}catch{$('prefix').value=savedPrefix;}};
  $('panel').onclick=async()=>{const win=await chrome.windows.getCurrent();return chrome.sidePanel.open({windowId:win.id});};
  await refreshStatus();
}
async function setupIgnoreMenu(){
  const input=$('score-ignore'),chips=$('ignored-names'),add=$('ignore-add'),status=$('ignore-status');
  if(!input||!chips||!add||!status)return;
  const normalize=window.DZVCommandText.ignoreNames;
  let names=normalize((await chrome.storage.local.get(['botIgnoreNicks'])).botIgnoreNicks),busy=false;
  const render=()=>{
    chips.replaceChildren(...names.map(name=>{
      const button=document.createElement('button');button.type='button';button.textContent=name+' ×';
      button.title='Remove '+name;button.setAttribute('aria-label','Remove '+name);
      button.onclick=()=>void update(current=>current.filter(x=>x!==name));return button;
    }));
    if(!names.length)chips.textContent='No ignored names';
  };
  async function update(fn){
    if(busy)return;
    busy=true;add.disabled=true;
    try{
      const current=normalize((await chrome.storage.local.get(['botIgnoreNicks'])).botIgnoreNicks);
      const next=normalize(fn(current));
      await chrome.storage.local.set({botIgnoreNicks:next});names=next;render();
      status.textContent='Saved · applies live to custom view';input.value='';
    }catch{status.textContent='Could not save ignore list. Try again.';}
    finally{busy=false;add.disabled=false;}
  }
  const submit=()=>{const entries=normalize(input.value);if(entries.length)void update(current=>[...current,...entries]);};
  add.onclick=submit;
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();submit();}});
  chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.botIgnoreNicks){names=normalize(c.botIgnoreNicks.newValue);render();}});
  render();
  // Optional autocomplete from the current custom room. No server call.
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!ROOM_URL.test(tab?.url??''))return;
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>{
      const members=window.__SUI_CTX?.users;
      if(!members?.values)return [];
      return [...members.values()].slice(0,150).map(u=>({username:u.username,nick:u.nick}));
    }});
    const existing=new Set();
    for(const u of Array.isArray(result)?result:[]){
      const name=String(u.username||u.nick||'').trim();if(!name||existing.has(name.toLowerCase()))continue;existing.add(name.toLowerCase());
      const option=document.createElement('option');option.value=name;option.label=String(u.nick||name);$('room-names').append(option);
    }
  }catch{/* manual name entry remains available outside a custom room */}
}
void setupIgnoreMenu().catch(()=>{if($('ignore-status'))$('ignore-status').textContent='Could not load ignore list.';});
init().catch(error=>setStatus('reload','Could not load settings: '+String(error.message??error).slice(0,120)));

// A popup never guesses the player's turf from clicked buttons. Read the newest successful location reply.
async function updateScene() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const settings = await chrome.storage.local.get({enabled:true,serverUrl:'',botEnabled:false,botRoom:''});
  const panel=$('panel');
  panel.firstChild.textContent=settings.botEnabled?'Open city dashboard ':'Enter game panel ';
  if(settings.botEnabled){
    $('location').textContent=settings.botRoom?'HOST · '+settings.botRoom:'HOST · CITY DASHBOARD';
    window.DZVArt.scene($('hero'),null);
    return;
  }
  const storage = await chrome.storage.session.get([`tab:${tab?.id}`,`log:${tab?.id}`]);
  const seat = settings.enabled && settings.serverUrl && ROOM_URL.test(tab?.url ?? '') ? storage[`tab:${tab?.id}`] : null;
  const logs = storage[`log:${tab?.id}`] ?? [];
  const district = seat?.district ?? (seat && logs.filter(x => !seat.enteredAt || x.at >= seat.enteredAt).map(x => window.DZVArt.districtFrom({
    command: String(x.text).slice(1).split(/\s/)[0], rows: String(x.reply).split('\n'), ok: x.ok, visual: x.visual
  })).find(Boolean));
  $('location').textContent = district ? district.name : seat?.city ?? 'City game';
  window.DZVArt.scene($('hero'), district);
}
updateScene().catch(()=>{});
chrome.storage.onChanged.addListener((changes, area) => { if (area === 'session' || area === 'local' && (changes.enabled || changes.serverUrl || changes.botEnabled || changes.botRoom)) updateScene().catch(()=>{}); });

// Explicit fresh-document reset, independent of game server or bot authentication.
$('reload-room')?.addEventListener('click',async()=>{
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!ROOM_URL.test(tab?.url??''))return setStatus('idle','Open a StumbleChat room first.');
    await chrome.runtime.sendMessage({op:'sync-mode'}).catch(()=>{});
    await chrome.tabs.reload(tab.id);
    setStatus('reload','Room reloading…');
  }catch(e){setStatus('reload','Reload failed: '+String(e.message??e).slice(0,120));}
});
$('chat-diagnostics')?.addEventListener('click',async()=>{
  const report=$('chat-report');
  report.hidden=false;
  try{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!ROOM_URL.test(tab?.url??'')){report.value='Open a StumbleChat room first.';return;}
    const cfg=await chrome.storage.local.get(['enabled','customUI','botEnabled','prefix']);
    const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>{
      let ws=window.wss,site=window.StumbleChat;
      try{if(typeof wss!=='undefined')ws=wss;}catch{}
      try{if(typeof StumbleChat!=='undefined')site=StumbleChat;}catch{}
      const nativeSend=typeof window.WebSocket?.prototype?.send==='function'&&Function.prototype.toString.call(window.WebSocket.prototype.send).includes('[native code]');
      const fields=[...document.querySelectorAll('input:not([type]),input[type="text"],textarea,[contenteditable="true"],[role="textbox"]')].filter(e=>e.getClientRects().length).slice(0,12).map(e=>({
        tag:e.tagName,id:e.id||undefined,classes:typeof e.className==='string'?e.className.slice(0,100):undefined,
        publicComposer:window.DZVNativeComposer?.isPublicComposer(e)??undefined
      }));
      return {customView:!!window.SUI,layout:window.__SUI_CTX?.layoutDiagnostics?.()??null,player:window.DZV_LITE?.snapshot?.()??null,operator:window.DZV_BOT?.snapshot?.()??null,
        needsReload:!!window.DZV_NEEDS_NATIVE_RELOAD,siteGlobal:!!site,selfHandlePresent:site?.Self?.handle!=null,
        socketState:ws?.readyState??null,nativePrototypeSend:nativeSend,fields};
    }});
    report.value=JSON.stringify({version:release.version,build:release.version_name||release.version,settings:cfg,...result},null,2);
    report.focus();report.select();
  }catch(e){report.value='Could not inspect room: '+String(e.message??e).slice(0,160);}
});
