// Register only the mode needed in each room. All mutations run in one serialized queue.
'use strict';
importScripts('mode.js','engine.js');
const SCRIPT_ID='dayzview-page', LITE_ID='dayzview-lite', BOT_ID='dayzview-bot', BRIDGE_ID='dayzview-bridge', SESSION_ID='dayzview-room-session';
const IDS=[SCRIPT_ID,LITE_ID,BOT_ID,BRIDGE_ID,SESSION_ID], ROOM_URL='https://stumblechat.com/room/*';
const PAGE_SCRIPTS=['room-session.js','command-prefix.js','camera-presence.js','theme.js','filters.js','core.js','icons.js','private-wire.js','private-chat.js','socket.js','native.js','data.js','visuals.js','title-screen.js','game.js','chat-links.js','chat.js','camera-layout.js','fluid-layout.js','fluid-cams.js','cams.js','youtube.js','private-inbox.js','member-filter.js','sidebar.js','media.js','dock.js','room-rpc.js','play.js','main.js'];
const LITE_SCRIPTS=['room-session.js','command-prefix.js','room-rpc.js','data.js','visuals.js','title-screen.js','native-chat.js','native-composer.js','lite.js'], BOT_BASE=['room-session.js','command-prefix.js','camera-presence.js','observer-mode.js','private-wire.js','bot-policy.js'], BOT_SCRIPTS=[...BOT_BASE,'native-chat.js','native-host.js','bot.js'];
const PLAYER_SCRIPTS=new Set(['room-rpc.js','play.js']);
const OBSERVER_SCRIPTS=['observer-mode.js',...PAGE_SCRIPTS.filter(f=>!PLAYER_SCRIPTS.has(f))];
// Bot attaches first; the custom room socket hook wraps it. Teardown reverses this order.
const BOT_FULL_SCRIPTS=[...new Set([...BOT_BASE,'bot.js',...PAGE_SCRIPTS.filter(f=>!PLAYER_SCRIPTS.has(f))])];
const getConfig=()=>chrome.storage.local.get({enabled:true,customUI:true,botEnabled:false,botRoom:'',botKey:'',serverUrl:''});

function registrations(cfg) {
  if(cfg.enabled===false)return [];
  const matches=DZVMode.patterns(cfg), lite=cfg.customUI===false;
  const base={runAt:'document_start',persistAcrossSessions:true};
  const host=cfg.botEnabled===true;
  return [
    {...base,id:SESSION_ID,js:['room-session.js'],matches:[ROOM_URL],world:'MAIN'},
    ...(!host||!lite?[{...base,id:lite?LITE_ID:SCRIPT_ID,js:host?OBSERVER_SCRIPTS:lite?LITE_SCRIPTS:PAGE_SCRIPTS,matches:[ROOM_URL],...(matches.length?{excludeMatches:matches}:{}),world:'MAIN'}]:[]),
    ...(matches.length?[{...base,id:BOT_ID,js:lite?BOT_SCRIPTS:BOT_FULL_SCRIPTS,matches,world:'MAIN'}]:[]),
    {...base,id:BRIDGE_ID,js:['bridge.js','bridge-settings.js'],matches:[ROOM_URL],world:'ISOLATED'},
  ];
}
const signature=s=>JSON.stringify([s.id,s.js,[...s.matches].sort(),[...(s.excludeMatches??[])].sort(),s.world,s.runAt,s.persistAcrossSessions!==false]);
async function syncRegistration(force=false) {
  const cfg=await getConfig(), wanted=registrations(cfg);
  const existing=(await chrome.scripting.getRegisteredContentScripts()).filter(s=>IDS.includes(s.id));
  const same=existing.length===wanted.length && wanted.every(w=>existing.some(e=>signature(e)===signature(w)));
  if(force||!same) {
    const changed=existing.filter(e=>!wanted.some(w=>signature(e)===signature(w)));
    const missing=wanted.filter(w=>!existing.some(e=>signature(e)===signature(w)));
    if(changed.length)await chrome.scripting.unregisterContentScripts({ids:changed.map(s=>s.id)});
    try {
      if(missing.length)await chrome.scripting.registerContentScripts(missing);
    }catch(error){
      // Do not leave the entire extension without its normal scripts if bot registration fails.
      const leftovers=(await chrome.scripting.getRegisteredContentScripts()).filter(s=>IDS.includes(s.id));
      if(leftovers.length)await chrome.scripting.unregisterContentScripts({ids:leftovers.map(s=>s.id)});
      if(cfg.enabled!==false)await chrome.scripting.registerContentScripts(registrations({...cfg,botKey:''}));
      // Stay an operator on registration failure; never silently re-enter as a player.
      const fallback={...cfg,botKey:''};
      await reconcileRole(fallback);await applyToOpenRooms(fallback);
      throw error;
    }
  }
  await chrome.action.setBadgeText({text:cfg.enabled===false?'OFF':''});
  await chrome.action.setBadgeBackgroundColor({color:'#6b7280'});
  return cfg;
}
// The dynamic match patterns are deliberately narrow. Chrome matches the URL's
// literal path, while the engine uses a canonical room slug. Reconcile the
// actual MAIN-world state at document completion (also repairs missed injection).
async function applyToRoom(tab,cfg) {
  const room=roomOf(tab.url);
  if(!room||tab.id==null||tab.status==='loading')return;
  const target={tabId:tab.id}, mode=DZVMode.forRoom(cfg,room);
  const [{result,documentId}]=await chrome.scripting.executeScript({target,world:'MAIN',args:[mode],func:(next)=>{
    if(window.DZV_NEEDS_NATIVE_RELOAD)return 'reload-native';
    const current=window.DZV_BOT?(window.SUI?'bot-full':'bot'):window.SUI?(window.DZV_HOST_VIEW?'observer':'full'):window.DZV_LITE?'lite':'off';
    const staleLite=current==='lite'&&next==='lite'&&window.DZV_LITE.transport!=='native-composer-v4';
    const staleBot=(current==='bot'||current==='bot-full')&&current===next&&window.DZV_BOT.transport!=='room-observer-v2';
    if(!staleLite&&!staleBot&&(current===next || current==='off'&&next==='native'))return current;
    const wasCustom=['full','observer','bot-full'].includes(current);
    const isNative=['lite','bot','native','off'].includes(next);
    const oldTransport=current==='bot'&&window.DZV_BOT.transport!=='room-observer-v2'||current==='lite'&&window.DZV_LITE.transport!=='native-composer-v4';
    window.DZV_SWITCH=next==='full'||next==='lite';
    try{window.SUI?.destroy?.();window.DZV_BOT?.destroy?.();window.DZV_LITE?.destroy?.();delete window.DZV_HOST_VIEW;}
    finally{delete window.DZV_SWITCH;}
    // The site may have cached a bound method from an old global socket hook.
    // Destroying the overlay cannot undo that reference. Require a clean page
    // rather than injecting new transport code into this mixed document.
    if((wasCustom&&isNative)||oldTransport||staleBot){window.DZV_NEEDS_NATIVE_RELOAD=true;return 'reload-native';}
    return staleLite||staleBot?'stale-transport':current;
  }});
  if(result==='reload-native')throw new Error('Reload current room to restore clean native chat ('+room+').');
  if(mode==='off'||mode==='native')return;
  // Do not inject into a new document if the tab navigated during reconciliation.
  const docTarget=documentId?{tabId:tab.id,documentIds:[documentId]}:target;
  await chrome.scripting.executeScript({target:docTarget,files:['bridge.js','bridge-settings.js']});
  if(result===mode)return;
  await chrome.scripting.executeScript({target:docTarget,world:'MAIN',files:mode==='bot'?BOT_SCRIPTS:mode==='bot-full'?BOT_FULL_SCRIPTS:mode==='observer'?OBSERVER_SCRIPTS:mode==='full'?PAGE_SCRIPTS:LITE_SCRIPTS});
  // MAIN-world script exceptions do not always reject executeScript.
  const [{result:actual}]=await chrome.scripting.executeScript({target:docTarget,world:'MAIN',func:()=>{
    return window.DZV_BOT?(window.SUI?'bot-full':'bot'):window.SUI?(window.DZV_HOST_VIEW?'observer':'full'):window.DZV_LITE?'lite':'off';
  }});
  if(actual!==mode)throw new Error('Room '+room+': expected '+mode+', found '+actual+'. Reload the room and check its console.');
}
async function applyToOpenRooms(cfg) {
  const tabs=await chrome.tabs.query({url:ROOM_URL}), failures=[];
  for(const tab of tabs){
    try{await applyToRoom(tab,cfg);}
    catch(error){console.warn('[dayzview] room mode:',error.message);failures.push(error.message);}
  }
  return failures;
}
let queue=Promise.resolve();
function run(task) {
  const next=queue.then(task);
  queue=next.catch(e=>console.error('[dayzview]',e));
  return next;
}
async function syncAndApply(force=false){
  const cfg=await syncRegistration(force);
  // Turning the extension off must restore native controls immediately, even
  // if the engine is temporarily offline. Other role changes still release old
  // seats before enabling a different role.
  if(cfg.enabled===false){const failures=await applyToOpenRooms(cfg);await reconcileRole(cfg);return failures;}
  await reconcileRole(cfg);return applyToOpenRooms(cfg);
}
// Explicit repair from the operator dashboard. Resolve the room from storage,
// never from page-provided inputs, and never reload a connected chat session.
async function repairRelay(){
  const cfg=await getConfig(),room=DZVMode.normalizeRoom(cfg.botRoom);
  if(cfg.enabled===false||!DZVMode.ready(cfg))return {error:'Enable hosting and save a valid room, server and key in the toolbar.'};
  const tabs=await chrome.tabs.query({url:ROOM_URL});
  const matching=tabs.filter(tab=>roomOf(tab.url)===room);
  if(!matching.length)return {error:'Configured room '+room+' is not open. Open it and sign in to your host account.',room};
  // Don't disturb another tab that is already running the intended relay.
  for(const candidate of matching){
    try{const transport=await inspectRoomTransport(candidate);if(transport.connected)return {room,transport};}catch{}
  }
  const tab=matching.find(t=>t.active&&t.status!=='loading')||matching.find(t=>t.status!=='loading')||matching[0];
  if(tab.status==='loading')return {error:'The configured room is still loading. Wait for the room to finish loading.',room};
  let activationError;
  try{
    const latest=await syncRegistration(true);
    if(latest.enabled===false||!DZVMode.isBotRoom(latest,room))return {error:'Operator configuration changed. Try again.',room};
    await reconcileRole(latest);await applyToRoom(tab,latest);
  }catch(error){activationError=String(error.message||error).slice(0,200);}
  try{
    const transport=await inspectRoomTransport(tab);
    if(transport.missing)return {room,transport,error:[transport.status,activationError].filter(Boolean).join(' · ')};
    if(activationError)return {room,transport,error:activationError};
    if(!transport.connected&&!transport.paused&&transport.signedIn){
      // Reset a failed lease without changing the native login or PM capability.
      await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>{
        window.postMessage({dayzview:'bot-reconnect'},location.origin);
      }});
    }
    return {room,transport};
  }catch(error){return {room,error:activationError||'Room inspection failed: '+String(error.message||error).slice(0,160)};}
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(message?.op==='sync-mode'){
    if(sender.id!==chrome.runtime.id || sender.tab&&!operatorPage(sender,['operator.html','popup.html']))return false;
    run(()=>syncAndApply()).then(errors=>reply(errors.length?{error:errors.join('; ')}:{ok:true}),e=>reply({error:String(e.message||e)}));
    return true;
  }
  if(message?.op==='operator-repair'){
    if(!operatorPage(sender,['operator.html'])){reply({error:'Operator dashboard only'});return false;}
    run(repairRelay).then(reply,e=>reply({error:String(e.message||e).slice(0,200)}));return true;
  }
  if(message?.op==='operator-authenticate'){
    operatorAuthenticate(message,sender).then(reply,()=>reply({error:'Engine authentication request failed'}));return true;
  }
  if(message?.op==='profile-avatar'){
    profileAvatar(message,sender).then(reply,()=>reply({}));return true;
  }
  if(message?.op==='player-summary'){
    playerSummary(message,sender).then(reply,()=>reply({error:'Player data unavailable'}));return true;
  }
  if(message?.op==='operator-dashboard'){
    operatorDashboard(message,sender).then(reply,()=>reply({error:'Dashboard unavailable'}));return true;
  }
  (String(message?.op).startsWith('bot-')?botRequest(message,sender):engineRequest(message,sender)).then(reply,()=>reply({error:'extension error'}));
  return true;
});
chrome.runtime.onInstalled.addListener(()=>void run(()=>syncAndApply(true)).catch(()=>{}));
chrome.runtime.onStartup.addListener(()=>void run(()=>syncAndApply()).catch(()=>{}));
chrome.tabs.onUpdated.addListener((tabId,change,tab)=>{
  if(!roomOf(tab.url)||!(change.status==='complete'||change.url&&tab.status==='complete'))return;
  void run(async()=>{
    const current=await chrome.tabs.get(tabId);
    if(roomOf(current.url))await applyToRoom(current,await getConfig());
  }).catch(()=>{});
});
chrome.storage.onChanged.addListener((c,area)=>{
  if(area==='local'&&(c.enabled||c.customUI||c.botEnabled||c.botRoom||c.botKey||c.serverUrl))
    void run(()=>syncAndApply()).catch(()=>{});
});
void run(()=>syncAndApply()).catch(()=>{});
