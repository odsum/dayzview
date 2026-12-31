// engine.js — the connection to the game server, run by background.js. Storage (chrome.storage.local):
//   serverUrl, players: { "<server> <username>": token }
'use strict';

const roomOf = DZVMode.roomOf;
const sameConnection=(a,b)=>!!a&&!!b&&a.room===b.room&&a.token===b.token&&a.url===b.url;
const botCall=(connection,action,body)=>call(connection.url+'/'+action,{token:connection.token,body});

async function call(url, { token, body } = {}) {
  const res = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { 'content-type': 'application/json', ...(token && { authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  let data;
  try{data=await res.json();}catch{return {status:res.status,error:'Server returned a non-JSON response (HTTP '+res.status+')'};}
  if(!data||typeof data!=='object'||Array.isArray(data))return {status:res.status,error:'Invalid engine response'};
  return res.ok ? data : { ...data, error: data.error || `server ${res.status}`, status: res.status };
}

// One token per player per server, claimed the first time that account plays.
let claiming = Promise.resolve();
function tokenFor(base, username) {
  const task = claiming.then(async () => {
    const { players = {} } = await chrome.storage.local.get('players');
    const key = `${base} ${username}`;
    if (players[key]) return { token: players[key] };
    const {playerLink}=await chrome.storage.session.get('playerLink');
    const res = await call(`${base}/v1/players`, { body: { username,...(playerLink?.base===base?{claimCode:playerLink.code}:{}) } });
    if (res.token){await chrome.storage.local.set({ players: { ...players, [key]: res.token } });if(playerLink?.base===base)await chrome.storage.session.remove('playerLink');}
    return res;
  });
  claiming = task.catch(() => {});
  return task;
}

// Retain the last server-confirmed district beyond the 20-message notification history.
// Older servers provide text only; only location-specific successful replies can change it.
function locationOf(text, reply) {
  if (!reply?.ok) return null;
  const direct = reply.visual?.district;
  if (direct && typeof direct.slug === 'string' && typeof direct.name === 'string') return { slug: direct.slug, name: direct.name };
  const command = text.slice(1).split(/\s/)[0].toLowerCase();
  const rows = String(reply.text).split('\n');
  const line = command === 'map' ? rows.find(r => r.startsWith('📍')) : rows[0];
  if (!line || !((command === 'look' || command === 'map') && line.startsWith('📍') || ['go','travel'].includes(command) && /You arrived at /i.test(line))) return null;
  const map = {downtown:['Downtown'],market:['Little Italy','Market'],docks:['The Docks','Docks'],industrial:['The Foundry','Industrial','Foundry']};
  for (const [slug,names] of Object.entries(map)) for (const name of names) if (line.toLowerCase().includes(name.toLowerCase())) return {slug,name};
  return null;
}

// Explicit public-safe queries and action completions requested in the player panel.
// No balances, profiles, bags, skill sheets or full help are mirrored into room cards.
const PANEL_NOTICES=new Set(['power.challenge','power.campaign','city.news','npc.talk','city.look','city.map','city.travel','shop.list','shop.buy','shop.sell','market.sell','market.buy','market.take','market.cancel','job.list','job.apply','job.quit','job.work','street.prices','hustle.list','hustle.accept','hustle.complete','hustle.quick','item.use','grow.start','grow.plant','grow.harvest','grow.abandon','street.deal','gear.equip','gear.unequip','gear.repair','gear.upgrade','crime.fight','crime.mug','crime.steal','heist.plan','heist.join','heist.go','heist.target','heist.house','heist.business','police.arrest','police.patrol','police.bail','crew.create','crew.join','crew.leave']);
const requestQueues=new Map();
function engineRequest(message,sender){
  const id=sender.tab?.id??message.payload?.tabId;
  if(!Number.isSafeInteger(id))return performEngineRequest(message,sender);
  const prior=requestQueues.get(id)??Promise.resolve();
  const task=prior.catch(()=>{}).then(()=>performEngineRequest(message,sender));
  requestQueues.set(id,task);
  task.finally(()=>{if(requestQueues.get(id)===task)requestQueues.delete(id);}).catch(()=>{});
  return task;
}
async function performEngineRequest({ op, payload = {} }, sender) {
  const fromPanel=operatorPage(sender,['sidepanel.html']);
  const requestedNotice=fromPanel&&payload.notify===true;
  if(op==='catalog'&&!fromPanel)return {error:'Player panel only'};
  // The room comes from the tab's address, never from the page's message.
  // Extension pages (the side panel) have no sender.tab and name the tab instead.
  if (fromPanel&&Number.isSafeInteger(payload.tabId)) sender = {...sender,tab:await chrome.tabs.get(payload.tabId)};
  const room = roomOf(sender.tab?.url);
  if (!room || sender.id !== chrome.runtime.id) return { error: 'not a room' };
  const cfg = await chrome.storage.local.get(['serverUrl','botEnabled','botRoom','botKey','enabled']);
  const {serverUrl}=cfg;
  if(op!=='leave'&&!DZVMode.playerAllowed(cfg))return {off:true};
  if (!serverUrl) return { off: true };
  const base = serverUrl.replace(/\/+$/, '');
  const username = String(payload.username ?? '').toLowerCase();
  if (!username) return { error: 'no player' };
  try {
    const url = `${base}/v1/rooms/${encodeURIComponent(room)}`;
    const seatKey='tab:'+sender.tab.id, key='log:'+sender.tab.id;
    const stored=(await chrome.storage.session.get(seatKey))[seatKey];
    const matchesSeat=s=>s?.room===room&&s.username===username&&s.url===url&&!!s.token;
    if(op!=='enter'&&!matchesSeat(stored))return {error:'Player session changed. Reconnect to the game.'};
    const {token,...failed}=op==='enter'?await tokenFor(base,username):stored;
    if(!token)return failed;
    if (op === 'enter') {
      if(stored&&!matchesSeat(stored)){await chrome.storage.session.remove(seatKey);await call(stored.url+'/leave',{token:stored.token,body:{}}).catch(()=>{});}
      const res = await call(`${url}/enter`, { token, body: {} });
      const latest=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
      if(!res.error && (!DZVMode.playerAllowed(latest)||latest.serverUrl!==serverUrl)){
        await call(`${url}/leave`,{token,body:{}}).catch(()=>{});return {off:true};
      }
      if(!res.error){const same=matchesSeat(stored)&&stored.token===token;await chrome.storage.session.set({[seatKey]:{room,url,token,username,city:res.city,enteredAt:same?stored.enteredAt:Date.now(),...(same&&stored.district?{district:stored.district}:{})},...(!same?{[key]:[]}: {})});}
      return res;
    }
    if (op === 'command') {
      const res = await call(`${url}/commands`, { token, body: { messageId: String(payload.messageId), text: String(payload.text),nickname:payload.nickname } });
      if(!DZVMode.playerAllowed(await chrome.storage.local.get(['enabled','botEnabled'])))return {off:true};
      const storage = await chrome.storage.session.get([key,seatKey]);
      const log = storage[key] ?? [], current = storage[seatKey];
      if(!matchesSeat(current)||current.token!==token||current.enteredAt!==stored.enteredAt)return {off:true};
      const district = locationOf(String(payload.text),res.reply);
      const at=Math.max(Date.now(),(log[0]?.at??0)+1);
      const change = { [key]: [{ silent:fromPanel&&payload.notify===false, text: String(payload.text), reply: res.reply?.text ?? res.error, action: res.reply?.action, visual: res.reply?.visual, ok: !!res.reply?.ok, at }, ...log].slice(0, 20) };
      if (current?.room === room && current.username === username && district) change[seatKey] = {...current,district};
      if(res.reply?.ok&&!['profile.get','city.look','city.map','shop.list','hustle.list','help.get','help.full'].includes(res.reply.action))summaryCache.delete(sender.tab.id);
      await chrome.storage.session.set(change);
      // The chrome side panel can issue commands independently of the in-room game.
      // Mirror eligible local results, never tokens or private query replies.
      if(requestedNotice&&current?.room===room&&current.url===url&&current.username===username&&res.reply?.ok&&!res.reply.private&&PANEL_NOTICES.has(res.reply.action)){
        const {text,action,visual}=res.reply;
        if(typeof text==='string')chrome.tabs.sendMessage(sender.tab.id,{dayzview:'notice',username,reply:{text,action,visual,ok:true}}).catch(()=>{});
      }
      if (res.reply?.ok && (district || res.reply.visual?.primary)) {
        chrome.tabs.sendMessage(sender.tab.id,{dayzview:'scene',district,art:res.reply.visual?.primary}).catch(()=>{});
      }
      return res;
    }
    if (op === 'catalog') {
      const result=await call(`${url}/catalog`,{token});
      const latest=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
      const current=(await chrome.storage.session.get(seatKey))[seatKey];
      return DZVMode.playerAllowed(latest)&&latest.serverUrl===serverUrl&&matchesSeat(current)&&current.token===token&&current.enteredAt===stored.enteredAt?result:{off:true};
    }
    if (op === 'events') {
      const visible=(Array.isArray(payload.levelUsers)?payload.levelUsers:[]).filter(u=>typeof u==='string'&&/^[a-z0-9_.-]{2,32}$/i.test(u)).slice(0,100);
      const suffix=(payload.cityNews===true?'&cityNews=1':'')+visible.map(u=>'&levelUser='+encodeURIComponent(u.toLowerCase())).join('');
      const result=await call(`${url}/events?after=${Number(payload.after)||0}${suffix}&nickname=${encodeURIComponent(payload.nickname??'')}`,{token});
      const latest=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
      const current=(await chrome.storage.session.get(seatKey))[seatKey];
      if(!DZVMode.playerAllowed(latest)||latest.serverUrl!==serverUrl||!matchesSeat(current)||current.token!==token||current.enteredAt!==stored.enteredAt)return {off:true};
      const district=(Array.isArray(result.players)?result.players:[]).find(p=>p.username===username)?.district;
      if(typeof district?.slug==='string'&&typeof district?.name==='string'&&(district.slug!==current.district?.slug||district.name!==current.district?.name)){
        await chrome.storage.session.set({[seatKey]:{...current,district:{slug:district.slug,name:district.name}}});
      }
      return result;
    }
    if (op === 'leave') return await call(`${url}/leave`, { token, body: {} });
    return { error: 'unknown request' };
  } catch {
    return { error: 'Game server unreachable' };
  }
}

// Private compact player HUD. Only the extension's player panel may request it.
// Use the existing room token and ?me query, without creating an account or
// emitting a game notification. Cache one response per seat for 10 seconds.
const summaryCache=new Map();
function parsePlayerSummary(reply){
  if(!reply?.ok||reply.action!=='profile.get'||typeof reply.text!=='string')return null;
  const level=reply.text.match(/^⭐ Level (\d+) · (\d+)\/(\d+) XP ·/mu);
  const bank=reply.text.match(/^💵 Wallet (-?\d+) · 🏦 Bank (-?\d+)$/mu);
  if(!level||!bank)return null;
  const [lvl,experience,nextLevelAt,balance]=[...level.slice(1),bank[2]].map(Number);
  if(![lvl,experience,nextLevelAt,balance].every(Number.isSafeInteger)||lvl<1||nextLevelAt<1)return null;
  const jail=reply.text.match(/^🔒 Jail: (\d+)s left · Bail (\d+)( · Repeat offence)?$/mu);
  const hospital=reply.text.match(/^🏥 Hospital: (\d+)s left$/mu);
  const court=reply.text.match(/^⚖️ Court hearing: (\d+)s · Bail unavailable$/mu);
  const name=reply.text.match(/^👤 (.+?)(?: \((?:🔒 in jail|🏥 hospital)\))?$/mu)?.[1];
  const health=reply.text.match(/❤️ (\d+)/u)?.[1],rep=reply.text.match(/🤝 Rep (-?\d+) · 🚨 (.*)/u);
  const work=reply.text.match(/^💼 (.+?) · 🏴 (.+)$/mu);
  return {level:lvl,experience,nextLevelAt,bank:balance,wallet:Number(bank[1]),...(name?{name}:{}),...(health?{health:Number(health)}:{}),...(rep?{reputation:Number(rep[1]),wanted:(rep[2].match(/⭐/gu)??[]).length}:{}),...(work?{job:work[1],crew:work[2]}:{}),...(jail?{jail:{remainingSeconds:Number(jail[1]),bailCost:Number(jail[2]),repeat:!!jail[3]}}:{}),...(hospital?{hospital:{remainingSeconds:Number(hospital[1])}}:{}),...(court?{court:{remainingSeconds:Number(court[1])}}:{})};
}
async function playerSummary({payload={}},sender){
  if(!operatorPage(sender,['sidepanel.html']))return {error:'player panel only'};
  const id=payload.tabId;
  if(!Number.isSafeInteger(id))return {off:true};
  const cfg=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
  if(!DZVMode.playerAllowed(cfg)||!cfg.serverUrl){summaryCache.delete(id);return {off:true};}
  const tab=await chrome.tabs.get(id), room=roomOf(tab.url), key='tab:'+id;
  const seat=(await chrome.storage.session.get(key))[key];
  const url=cfg.serverUrl.replace(/\/+$/,'')+'/v1/rooms/'+encodeURIComponent(room??'');
  if(!room||seat?.room!==room||seat.url!==url||!seat.token||!seat.username){summaryCache.delete(id);return {off:true};}
  const sameSeat=other=>other?.room===seat.room&&other?.url===seat.url&&other?.username===seat.username&&other?.token===seat.token&&other?.enteredAt===seat.enteredAt;
  let entry=summaryCache.get(id);
  if(!entry||!sameSeat(entry.seat)){
    entry={seat,at:-Infinity,value:null,pending:null};summaryCache.set(id,entry);
  }
  if(!entry.pending && Date.now()-entry.at>=10000){
    entry.at=Date.now();
    entry.pending=(async()=>{
      try{
        let res=await call(url+'/panel-state',{token:seat.token});
        if(res.status===404){res=await call(url+'/commands',{token:seat.token,body:{messageId:crypto.randomUUID(),text:'?me'}});}
        const profile=res.profile??parsePlayerSummary(res.reply);
        if(profile){
          const jail=profile.jail;
          if(jail?.courtPhase==='pending'){profile.court={remainingSeconds:jail.hearingSeconds};delete profile.jail;}
          else if(jail)profile.jail={...jail,repeat:!!jail.priorOffences};
          entry.value={profile,career:res.career,availability:res.availability,people:res.people,estate:res.estate,home:res.home,market:res.market,updatedAt:Date.now(),stale:false};
        }
        else if(res.joined===false)entry.value={error:'Join the city first'};
        else entry.value=entry.value?.profile?{...entry.value,stale:true}:{error:res.error??'Player data unavailable'};
      }catch{entry.value=entry.value?.profile?{...entry.value,stale:true}:{error:'Game server unreachable'};}
      finally{entry.pending=null;}
    })();
  }
  if(entry.pending)await entry.pending;
  const latest=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
  const current=(await chrome.storage.session.get(key))[key];
  if(!DZVMode.playerAllowed(latest)||latest.serverUrl!==cfg.serverUrl||!sameSeat(current)||summaryCache.get(id)!==entry)return {off:true};
  let roomAvatars={};
  if(entry.value?.profile)try{
    const [r]=await chrome.scripting.executeScript({target:{tabId:id},world:'MAIN',func:()=>{
      const snapshot=window.DZVRoomSession?.snapshot?.();
      const custom=window.__SUI_CTX;
      // The native joined/quit roster is authoritative, including in regular
      // view. A stale custom roster must not resurrect an offline user.
      const rows=new Map(snapshot?.users??(custom?.roomPath===location.pathname&&custom?.roomSocket?.readyState===1?[...custom.users.entries()]:[]));
      const nativeRows=(snapshot||window.wss?.readyState===1)?document.querySelectorAll('#userlist .bar[user-id]'):[];
      const icons=new Map();
      for(const e of nativeRows){
        const handle=String(e.getAttribute('user-id'));
        const username=e.querySelector('.username')?.textContent?.trim();
        const src=e.querySelector('img')?.getAttribute('src');
        icons.set(handle,{username:username?.toLowerCase(),src});
        if(!snapshot&&!rows.has(handle)&&username&&username.toLowerCase()!=='guest'){
          rows.set(handle,{username,avatar:src??null,guest:0});
        }
      }
      const result=Object.create(null);
      const safeUrl=value=>{
        if(typeof value!=='string'||!value.trim()||/^[01]$/.test(value.trim()))return null;
        try{const url=new URL(value,location.origin);return url.origin===location.origin&&url.protocol==='https:'&&!url.username&&!url.password?url.href:null;}catch{return null;}
      };
      for(const [handle,u] of rows){
        const name=String(u?.username??'').trim().toLowerCase();
        if(Number(u?.guest)===1||! /^[a-z0-9_.-]{1,64}$/.test(name)||name==='guest')continue;
        const icon=icons.get(String(handle));
        const nativeImage=icon?.username===name?safeUrl(icon.src):null;
        const knownAbsent=u.avatar===false||u.avatar===0||u.avatar==='0';
        // Avatar flags are often omitted in joined.self or after a native
        // reload. Use the real image URL, otherwise the account's cached URL.
        const avatar=nativeImage??safeUrl(u.avatar)??(knownAbsent?false:location.origin+'/profile/'+encodeURIComponent(name)+'/cached/small_avatar.webp');
        result[name]={avatar,online:true};
      }
      return result;
    }});
    roomAvatars=r?.result??{};
  }catch{}
  const finalSeat=(await chrome.storage.session.get(key))[key];
  const finalConfig=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
  if(!DZVMode.playerAllowed(finalConfig)||finalConfig.serverUrl!==cfg.serverUrl||!sameSeat(finalSeat)||summaryCache.get(id)!==entry)return {off:true};
  return entry.value?{...entry.value,roomAvatars}:{error:'Player data unavailable'};
}

// A closing page cannot send its own goodbye, so watch the tabs: leaving frees the player for another room.
async function left(tabId, nowUrl) {
  const key = `tab:${tabId}`;
  const seat = (await chrome.storage.session.get(key))[key];
  if (!seat || roomOf(nowUrl) === seat.room) return;
  summaryCache.delete(tabId);
  await chrome.storage.session.remove(key);
  await call(`${seat.url}/leave`, { token: seat.token, body: {} }).catch(() => {});
}
chrome.tabs.onRemoved.addListener((tabId) => left(tabId));
chrome.tabs.onUpdated.addListener((tabId, change) => { if (change.url) left(tabId, change.url); });

// Bot key stays in extension storage/background. The page gets only the requested reply/events.
// The relay trusts the operator browser's observed StumbleChat frames, not typed identities.
// Leave old host seats before restoring player mode; keep the saved player tokens.
const stopping=new Map();
async function stopRelayTab(tabId, nowUrl, force=false) {
  if(stopping.has(tabId))return stopping.get(tabId);
  const task=(async()=>{
    const key=`bot-tab:${tabId}`,seat=(await chrome.storage.session.get(key))[key];
    if(!seat||!force&&roomOf(nowUrl)===seat.room)return true;
    const result=await call(`${seat.url}/stop`,{token:seat.token,body:{instance:seat.instance}}).catch(()=>({error:'unreachable'}));
    if(result.error&&![401,403,404,409].includes(result.status))return false;
    const current=(await chrome.storage.session.get(key))[key];
    if(current?.instance===seat.instance&&sameConnection(seat,current))await chrome.storage.session.remove(key);
    return true;
  })();
  stopping.set(tabId,task);
  try{return await task;}finally{stopping.delete(tabId);}
}
chrome.tabs.onRemoved.addListener(tabId=>void stopRelayTab(tabId));
chrome.tabs.onUpdated.addListener((tabId,change)=>{if(change.url)void stopRelayTab(tabId,change.url);});
async function reconcileRole(cfg){
  if(!DZVMode.playerAllowed(cfg))summaryCache.clear();
  const all=await chrome.storage.session.get(null);
  const tasks=[];
  for(const [key,seat] of Object.entries(all)){
    if(key.startsWith('bot-tab:')){
      const expected=DZVMode.botConnection(cfg);
      if(cfg.enabled===false||!sameConnection(seat,expected))
        tasks.push(stopRelayTab(Number(key.slice(8)),null,true));
    }else if(!DZVMode.playerAllowed(cfg)&&key.startsWith('tab:')){
      tasks.push(left(Number(key.slice(4)),null));
    }else if(!DZVMode.playerAllowed(cfg)&&key.startsWith('log:')){
      tasks.push(chrome.storage.session.remove(key));
    }
  }
  await Promise.all(tasks);
}
// Only the extension-owned operator views may read the dashboard or verify the saved room key.
const operatorPage=(sender,files)=>sender.id===chrome.runtime.id&&(sender.frameId==null||sender.frameId===0)&&files.some(f=>sender.url===chrome.runtime.getURL(f));
const botConfigKeys=['enabled','botEnabled','botRoom','botKey','serverUrl'];
async function operatorAuthenticate(_,sender){
  if(!operatorPage(sender,['operator.html','popup.html']))return {error:'operator views only'};
  const cfg=await chrome.storage.local.get(botConfigKeys),connection=DZVMode.botConnection(cfg);
  if(cfg.enabled===false||!connection)return {off:true,error:'Configure the room and key first.'};
  let result=await botCall(connection,'authenticate',{});
  if(result.status===404||result.status===405){
    // Compatibility with servers without the explicit probe. Return only auth status, never dashboard data.
    result=await botCall(connection,'dashboard',{});
    if(result.status===405)result=await botCall(connection,'dashboard');
  }
  const latest=await chrome.storage.local.get(botConfigKeys);
  if(latest.enabled===false||!sameConnection(connection,DZVMode.botConnection(latest)))return {off:true,error:'Operator configuration changed'};
  return {authenticated:!result.error,room:connection.room,status:result.status??200,error:result.error};
}
// Read only a small allowlist of relay state. Never return socket contents, credentials
// or private user information, even when a room script returns unexpected properties.
async function inspectRoomTransport(tab){
  const [{result:snapshot}={}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>{
    const bot=window.DZV_BOT?.snapshot?.();
    return {...bot,status:bot?.status??(window.DZV_BOT_BOOT?.error?'Initialization failed: '+window.DZV_BOT_BOOT.error:window.DZV_HOST_VIEW?'Observer view only · bot not attached':'Bot script not attached'),
      missing:!bot,policyLoaded:!!window.DZVBotPolicy,customView:!!window.SUI,hostMode:!!window.DZV_HOST_VIEW,
      socketState:bot?.socketState??window.wss?.readyState??window.__SUI_CTX?.roomSocket?.readyState??null};
  }});
  if(!snapshot)throw new Error('No room inspection result');
  return {tabFound:true,status:String(snapshot.status??'').slice(0,200),privateReady:snapshot.privateReady===true,
    connected:snapshot.connected===true,missing:snapshot.missing===true,policyLoaded:snapshot.policyLoaded===true,
    customView:snapshot.customView===true,hostMode:snapshot.hostMode===true,signedIn:snapshot.signedIn===true,
    settingsReady:snapshot.settingsReady===true,paused:snapshot.paused===true,
    socketState:Number.isInteger(snapshot.socketState)?snapshot.socketState:null,
    members:Number.isSafeInteger(snapshot.members)?Math.max(0,snapshot.members):0,
    analytics:snapshot.analytics&&typeof snapshot.analytics==='object'?{
      since:Number(snapshot.analytics.since)||0,commands:Math.max(0,Number(snapshot.analytics.commands)||0),ignored:Math.max(0,Number(snapshot.analytics.ignored)||0),
      users:(Array.isArray(snapshot.analytics.users)?snapshot.analytics.users:[]).slice(0,250).filter(x=>typeof x?.name==='string'&&Number.isSafeInteger(x.messages)&&x.messages>=0).map(x=>({name:x.name.slice(0,60),messages:x.messages}))
    }:null};
}
async function operatorDashboard(_,sender){
  if(!operatorPage(sender,['operator.html']))return {error:'operator panel only'};
  const cfg=await chrome.storage.local.get(botConfigKeys),connection=DZVMode.botConnection(cfg);
  if(cfg.enabled===false||!connection)return {off:true,error:'Enable bot mode and configure the room in the toolbar.'};
  // Prefer an existing, authenticated relay lease. Use its exact same room and credentials.
  // Otherwise the room-key-scoped read-only dashboard works even before the host connects.
  let transport={tabFound:false,status:'Configured room is not open',connected:false},liveSeat=null;
  const tabs=await chrome.tabs.query({url:'https://stumblechat.com/room/*'}).catch(()=>[]);
  for(const tab of tabs.filter(t=>roomOf(t.url)===connection.room)){
    try{
      const seatKey='bot-tab:'+tab.id;
      const seat=(await chrome.storage.session.get(seatKey))[seatKey];
      if(sameConnection(seat,connection)&&typeof seat.instance==='string'&&
        Number.isFinite(seat.verifiedAt)&&Date.now()-seat.verifiedAt<30000)liveSeat=seat;
    }catch{}
    try{
      const snapshot=await inspectRoomTransport(tab);
      if(!transport.tabFound||transport.inspectionFailed||snapshot.connected||!transport.connected&&(!snapshot.missing||transport.missing))transport=snapshot;
    }catch(error){if(!transport.tabFound)transport={tabFound:true,status:'Room inspection failed: '+String(error.message||error).slice(0,160),connected:false,inspectionFailed:true};}
  }
  let result;
  if(liveSeat){
    result=await botCall(connection,'events',{instance:liveSeat.instance,dashboardOnly:true}).catch(()=>null);
    // An older engine or expired bot lease may not support the live read-only operation.
    if(result&&([400,404,405,409].includes(result.status)||!result.error&&typeof result.registered!=='boolean'))result=null;
  }
  if(!result){
    result=await botCall(connection,'dashboard',{});
    if(result.status===405)result=await botCall(connection,'dashboard');
  }
  let authenticated=!result.error;
  if(result.error){
    // Distinguish credential rejection from a malfunctioning dashboard endpoint independently of bot state.
    try{
      const probe=await botCall(connection,'authenticate',{});
      authenticated=probe.authenticated===true;
    }catch{}
  }
  const latest=await chrome.storage.local.get(botConfigKeys);
  if(latest.enabled===false||!sameConnection(connection,DZVMode.botConnection(latest)))
    return {off:true,error:'Operator configuration changed'};
  return {...result,room:connection.room,transport,relayVerified:!!liveSeat,authenticated};
}

const botRequests=new Map();
function botRequest(message,sender){
 const tabId=sender.tab?.id;if(!Number.isSafeInteger(tabId))return performBotRequest(message,sender);
 const task=(botRequests.get(tabId)??Promise.resolve()).catch(()=>{}).then(()=>performBotRequest(message,sender));
 botRequests.set(tabId,task);task.finally(()=>{if(botRequests.get(tabId)===task)botRequests.delete(tabId);}).catch(()=>{});return task;
}
async function performBotRequest({op,payload={}}, sender) {
  if (sender.id !== chrome.runtime.id || !sender.tab || sender.frameId !== 0) return {error:'not a room tab'};
  const room = roomOf(sender.tab.url);
  const cfg = await chrome.storage.local.get(['enabled','botEnabled','botRoom','botKey','serverUrl','botAcceptCommands','botPrivateReplies']);
  const action = op.slice(4);
  const connection=DZVMode.botConnection(cfg);
  if (!room || !connection || !DZVMode.isBotRoom(cfg,room))
    return {off:true};
  if (!['start','command','events','stop'].includes(action)) return {error:'unknown bot operation'};
  try {
    const url=connection.url, key='bot-tab:'+sender.tab.id;
    const seat=(await chrome.storage.session.get(key))[key];
    if(action==='start'){
      if(typeof payload.instance!=='string'||!payload.instance||payload.instance.length>100)return {error:'invalid bot instance'};
      if(seat&&(seat.instance!==payload.instance||!sameConnection(seat,connection))&&await stopRelayTab(sender.tab.id,null,true)===false)return {error:"Releasing previous relay; retrying…"};
      const latest=await chrome.storage.local.get(botConfigKeys);if(!DZVMode.isBotRoom(latest,room)||!sameConnection(connection,DZVMode.botConnection(latest)))return {off:true};
      await chrome.storage.session.set({[key]:{room,url,token:connection.token,instance:payload.instance,pending:true}});
    }
    if(action!=='start' && (!seat||seat.instance!==payload.instance||!sameConnection(seat,connection)))return {status:409,error:'start bot first'};
    const options=DZVMode.relaySettings(cfg);
    if(action==='command'&&!options.acceptCommands)return {error:'Room commands paused'};
    // Whitelist native event payloads: page scripts cannot request the extension-only dashboard read.
    const levelUsers=(Array.isArray(payload.levelUsers)?payload.levelUsers:[]).filter(u=>typeof u==='string'&&/^[a-z0-9_.-]{2,32}$/i.test(u)).map(u=>u.toLowerCase()).slice(0,100);
    const homeAlerts=options.privateReplies&&payload.homeAlerts===true;
    const requestBody=action==='events'?{instance:payload.instance,after:payload.after,online:homeAlerts?levelUsers:[],homeAlerts,levelUsers,roster:Array.isArray(payload.roster)?payload.roster.slice(0,100):[],news:payload.news!==false}:action==='command'?{...payload,publicOnly:!options.privateReplies||payload.publicOnly===true}:payload;
    const result=await botCall(connection,action,requestBody);
    if(action==='start'&&!result.error){
      const latest=await chrome.storage.local.get(['enabled','botEnabled','botRoom','botKey','serverUrl']);
      if(latest.enabled===false||!sameConnection(connection,DZVMode.botConnection(latest))){
        await call(`${url}/stop`,{token:connection.token,body:{instance:payload.instance}}).catch(()=>{});
        return {off:true};
      }
      await chrome.storage.session.set({[key]:{room,url,token:connection.token,instance:payload.instance,verifiedAt:Date.now()}});
    }
    if(action==='events'&&!result.error){
      const current=(await chrome.storage.session.get(key))[key];
      if(current?.instance===payload.instance&&current.token===connection.token&&current.url===url)
        await chrome.storage.session.set({[key]:{...current,verifiedAt:Date.now()}});
    }
    if(action==='stop'&&!result.error){const current=(await chrome.storage.session.get(key))[key];if(current?.instance===payload.instance)await chrome.storage.session.remove(key);}
    return result;
  } catch { return {error:'Bot server unreachable'}; }
}

// Public cached avatar, fetched by the extension rather than embedded cross-origin.
// No arbitrary URLs, no engine token in the request, and no new host permissions.
const avatarCache=new Map(),avatarPending=new Map();
async function profileAvatar({payload={}},sender){
  if(!operatorPage(sender,['sidepanel.html']))return {error:'player panel only'};
  const id=payload.tabId,username=String(payload.username??'').toLowerCase();
  if(!Number.isSafeInteger(id)||! /^[a-z0-9_.-]{1,64}$/.test(username)||['guest','.','..'].includes(username))return {};
  const cfg=await chrome.storage.local.get(['enabled','botEnabled','serverUrl']);
  if(!DZVMode.playerAllowed(cfg)||!cfg.serverUrl)return {};
  const tab=await chrome.tabs.get(id),room=roomOf(tab.url),key='tab:'+id;
  const seat=(await chrome.storage.session.get(key))[key];
  if(!room||seat?.room!==room||!seat.token||seat.url!==cfg.serverUrl.replace(/\/+$/,'')+'/v1/rooms/'+encodeURIComponent(room))return {};
  const requested=payload.size==='large'?'large':'small',cacheKey=username+'|'+requested;
  const cached=avatarCache.get(cacheKey);if(cached&&cached.until>Date.now())return cached.result;
  if(avatarPending.has(cacheKey))return avatarPending.get(cacheKey);
  // Bound concurrent fetches and retained image bytes in the worker.
  if(avatarPending.size>=12)return {};
  const task=(async()=>{
    let result={};
    for(const size of requested==='large'?['large','small']:['small']){
    try{
      const response=await fetch('https://stumblechat.com/profile/'+encodeURIComponent(username)+'/cached/'+size+'_avatar.webp',
        {credentials:'include',redirect:'error',cache:'force-cache',signal:AbortSignal.timeout(5000)});
      const mime=(response.headers.get('content-type')??'').split(';')[0].trim().toLowerCase();
      const limit=(size==='large'?512:256)*1024;
      if(response.ok&&['image/webp','image/png','image/jpeg','image/gif','image/avif'].includes(mime)&&Number(response.headers.get('content-length')??0)<=limit){
        const reader=response.body.getReader(),chunks=[];let size=0,valid=true;
        while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit){await reader.cancel();valid=false;break;}chunks.push(value);}
        if(valid&&size){let binary='';for(const chunk of chunks)for(let i=0;i<chunk.length;i+=8192)binary+=String.fromCharCode(...chunk.subarray(i,i+8192));result={data:'data:'+mime+';base64,'+btoa(binary)};}
      }
    }catch{}
    if(result.data)break;
    }
    avatarCache.delete(cacheKey);avatarCache.set(cacheKey,{result,until:Date.now()+(result.data?600000:60000)});
    while(avatarCache.size>32)avatarCache.delete(avatarCache.keys().next().value);
    return result;
  })();
  avatarPending.set(cacheKey,task);
  try{return await task;}finally{avatarPending.delete(cacheKey);}
}
