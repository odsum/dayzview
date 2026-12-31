// Native-chat bot. Use the confirmed room PM envelope; sensitive replies never fall back to public.
(() => {
  'use strict';
  if(window.DZV_BOT)return;
  // Visible to the extension inspector even if initialization fails before DZV_BOT exists.
  const boot=window.DZV_BOT_BOOT={phase:'initializing'};
  try {
  const P=window.DZVBotPolicy;
  if(!P?.queue)throw new Error('Bot policy did not load');
  const W=window.DZVPrivateWire;
  if(!W?.envelope)throw new Error('Private transport did not load');
  const nativeLayout=window.DZV_NATIVE_HOST===true;
  const instance=crypto.randomUUID(),waiting=new Map(),users=new Map(),seen=new Map();
  const recent=new Map(),naming=new Map(),outbound=P.queue(),inbox=[],frameIds=new Map();
  let prefix='?',socket=null,self=null,restoreConstructor=()=>{},sendObserver=null;
  let active=false,dead=false,busy=false,cursor=0,lastPoll=-Infinity,commandTimes=[],epoch=0,paused=false;
  const activity=new Map();let activitySince=Date.now(),commandCount=0,ignoredCount=0;
  let ignoreNicks=[];
  let pmNoticeAt=-Infinity,lastHostChatAt=-Infinity;
  // One schedule per canonical room, shared across tabs/reloads in this browser.
  const roomPath=location.pathname||'';
  let roomName='this room';
  try{roomName=decodeURIComponent(roomPath.split('/')[2]||'').toLowerCase()||roomName;}catch{}
  const announcementKey='dayzview.nextRecruitment:'+roomName;
  let cityName=roomName,nextAnnouncementAt=null,hasAnnounced=false;
  let settings={acceptCommands:false,announce:false,publicNews:false,privateReplies:false}, settingsReady=false,lastSettings=-Infinity;
  const privateReady=()=>active&&settingsReady&&settings.privateReplies&&W.enabled()&&socket?.readyState===1&&!!account(users.get(self));
  const chat=nativeLayout?window.DZVNativeChat?.install({active:(ws,h)=>!dead&&ws===socket&&String(h)===self}):null;
  const tell=phase=>{if(window.DZV_BOT)window.DZV_BOT.status=phase;};
  const state=()=>active?(!settingsReady?'Bot active · waiting for operator settings':!settings.acceptCommands?'Bot active · commands paused':privateReady()?'Bot active · public + private':settings.privateReplies?'Bot active · enable PMs in StumbleChat settings':'Bot active · private replies disabled'):'Connecting to game';
  function ask(action,body={}){
    const id=crypto.randomUUID();
    return new Promise(resolve=>{
      const timeout=setTimeout(()=>{waiting.delete(id);resolve({error:'No bot response'});},35000);
      waiting.set(id,r=>{clearTimeout(timeout);resolve(r||{error:'No bot response'});});
      window.postMessage({dayzview:'req',id,op:'bot-'+action,payload:{instance,...body}},location.origin);
    });
  }
  const account=u=>{const n=String(u?.username??'').trim().toLowerCase();return /^[a-z0-9_.-]{2,32}$/.test(n)&&n!=='guest'&&Number(u?.guest)!==1?n:null;};
  const add=u=>{if(u?.handle!=null)users.set(String(u.handle),{...users.get(String(u.handle)),...u});};
  const handleFor=name=>{for(const [h,u] of users)if(h!==self&&account(u)===name)return h;return null;};
  function reset(){
    epoch++;active=false;outbound.clear();inbox.length=0;lastPoll=-Infinity;
    const view=window.__SUI_CTX;if(view){window.DZVCameraPresence?.update(view,[]);}
  }
  const clear=()=>{reset();chat?.reset();users.clear();activity.clear();activitySince=Date.now();commandCount=ignoredCount=0;self=null;recent.clear();naming.clear();frameIds.clear();};
  function onMessage(e){
    if(e.source!==window||e.origin!==location.origin)return;
    const d=e.data;
    if(d?.dayzview==='res'&&waiting.has(d.id)){const done=waiting.get(d.id);waiting.delete(d.id);done(d.res);}
    // Wait for the extension's authoritative prefix along with the operator settings.
    // Legacy page-local prefix messages are not authoritative for hosting.
    if(d?.dayzview==='bot-settings'&&P.validPrefix(d.value?.prefix)){
      ignoreNicks=window.DZVCommandText?.ignoreNames(d.value.ignoreNicks)??[];
      const next={acceptCommands:d.value.hostMode!==false&&d.value.acceptCommands===true,announce:d.value.hostMode!==false&&d.value.announce===true,
        publicNews:d.value.hostMode!==false&&d.value.publicNews===true,privateReplies:d.value.hostMode!==false&&d.value.privateReplies===true};
      if(!settingsReady||prefix!==d.value.prefix||Object.keys(next).some(k=>settings[k]!==next[k])){
        const resetCommands=!settingsReady||prefix!==d.value.prefix||settings.acceptCommands!==next.acceptCommands||settings.privateReplies!==next.privateReplies;
        prefix=d.value.prefix;settings=next;settingsReady=true;
        if(resetCommands){outbound.clear();inbox.length=0;}else outbound.remove(item=>item.news&&!settings.publicNews||item.announcement&&!settings.announce);
        tell(state());
      }
    }
    if(d?.dayzview==='bot-reconnect'){reset();tell('Reconnecting to game');}

  }
  window.addEventListener('message',onMessage);
  function enqueue(name,text,priority=true,owner=name){
    if(name!==null&&!privateReady())return false; // no private-to-public fallback
    const label=name===null&&owner?'@'+owner+': ':'';
    const chunks=P.pages(name===null?text:W.wireText(text),prefix,P.LIMIT-P.bytes(label)).map(page=>label+page);
    return outbound.pushBatch(chunks.map(text=>({name,text,priority})));
  }
  function pmNotice(){
    const now=Date.now();if(now-pmNoticeAt<45000)return;
    if(enqueue(null,'Private replies are unavailable. Public gameplay is available; ask the host to enable PMs.',false))pmNoticeAt=now;
  }
  const mayAnnounce=()=>active&&settingsReady&&settings.announce&&settings.acceptCommands&&!paused&&!dead;
  function readAnnouncementSchedule(now){
    // Read again when due so a different hosting tab/reload cannot immediately repeat it.
    if(nextAnnouncementAt!==null&&now<nextAnnouncementAt)return nextAnnouncementAt;
    try{
      const stored=Number(localStorage.getItem(announcementKey));
      if(Number.isFinite(stored)&&stored>0){
        hasAnnounced=true;nextAnnouncementAt=Math.max(nextAnnouncementAt??0,stored);
      }
    }catch{}
    if(nextAnnouncementAt===null){
      // Respect the prior version's initial-announcement cooldown after an upgrade.
      try{
        const previous=Number(sessionStorage.getItem('dzv.botIntro:'+roomPath));
        if(Number.isFinite(previous)&&previous>0){
          hasAnnounced=true;nextAnnouncementAt=previous+P.reminderDelay();
          try{localStorage.setItem(announcementKey,String(nextAnnouncementAt));}catch{}
        }
      }catch{}
      nextAnnouncementAt??=0;
    }
    return nextAnnouncementAt;
  }
  function queueAnnouncement(now){
    if(!mayAnnounce()||now<readAnnouncementSchedule(now))return;
    // Only use idle queue capacity; never displace player responses or city news.
    const text=P.pages(P.recruitment(cityName,hasAnnounced,privateReady()),prefix)[0];
    if(text)outbound.push({name:null,text,priority:false,announcement:true});
  }
  function claimAnnouncement(now){
    // Recheck at actual send time. Record before native send to avoid repeated
    // broadcasts if the tab reloads or delivery is uncertain. No catch-up bursts.
    if(!mayAnnounce()||now<readAnnouncementSchedule(now))return false;
    hasAnnounced=true;nextAnnouncementAt=now+P.reminderDelay();
    try{localStorage.setItem(announcementKey,String(nextAnnouncementAt));}catch{}
    try{sessionStorage.setItem('dzv.botIntro:'+roomPath,String(now));}catch{}
    return true;
  }
  function observeActivity(m){
    if(!settingsReady||String(m.handle)===self||!users.has(String(m.handle)))return;
    const u=users.get(String(m.handle)),p=window.DZVCommandText;
    if(!p)return;
    const name=String(u.nick||u.username||'Guest').slice(0,60),key=String(u.username||name).toLowerCase();
    if(p.ignored(ignoreNicks,name,u.username)){ignoredCount++;return;}
    if(p.commandLike(m.text,prefix)){commandCount++;return;}
    if(!activity.has(key)&&activity.size>=250)return;
    const previous=activity.get(key);activity.set(key,{name,username:u.username, messages:(previous?.messages??0)+1});
  }
  function receive(m){
    if(!active||!settings.acceptCommands||paused||dead||!socket||socket.readyState!==1)return;
    const privateMsg=W.isPrivate(m);
    const packet=privateMsg?W.packet(m,self):null;
    if(privateMsg&&(!privateReady()||!packet||packet.out))return;
    const h=privateMsg?packet.handle:String(m.handle);
    if(h===self||!users.has(h))return;
    const name=account(users.get(h));if(!name||name===account(users.get(self)))return;
    if(privateMsg&&ignored(h))return;
    const text=P.command(privateMsg?W.displayText(packet.text):m.text,prefix,true);if(!text)return;
    const now=Date.now(),prior=recent.get(name),lower=text.toLowerCase();
    commandTimes=commandTimes.filter(t=>now-t<60000);
    const platformId=W.field(m,['messageId','message_id','msgId']),frameId=typeof platformId==='string'||typeof platformId==='number'?name+':'+String(platformId).slice(0,80):null;
    if(frameId&&frameIds.has(frameId))return;
    const namingFollowup=/^\?join\s+[a-z][a-z0-9 _-]{1,19}$/i.test(text)&&now-(naming.get(name)??-Infinity)<120000;
    if(commandTimes.length>=12||inbox.length>=8||outbound.size>=P.MAX_QUEUE-8||prior!==undefined&&now-prior<4000&&!namingFollowup)return;
    if(namingFollowup)naming.delete(name);
    if(frameId)frameIds.set(frameId,now);
    recent.set(name,now);commandTimes.push(now);
    // Public-safe commands still work with PMs disabled; the engine enforces the allowlist.
    inbox.push({name,text,messageId:frameId||crypto.randomUUID(),at:now,privateMsg});
  }
  async function processCommand({name,text,messageId,privateMsg}){
    if(!settings.acceptCommands||!handleFor(name))return;
    if(privateMsg&&!privateReady())return;
    const generation=epoch;busy=true;
    try{
      const res=await ask('command',{username:name,nickname:users.get(handleFor(name))?.nick,text,messageId,publicOnly:!privateReady()});
      if(dead||epoch!==generation||!active||!settings.acceptCommands)return;
      if(res.reply){
        if(res.reply.action==='player.join'&&!res.reply.ok)naming.set(name,Date.now());
        if(res.reply.welcome&&privateReady())enqueue(name,res.reply.welcome,true,name);
        // Only an explicitly public server reply can go to the room. PM requests always stay PM.
        const recipient=privateMsg||res.reply.private!==false?name:null;
        if(res.reply.action==='market.sell'&&res.reply.ok&&recipient===null){/* Public listing is delivered by the event feed. */}
        else if(recipient===null||privateReady())enqueue(recipient,res.reply.text,true,name);
        else if(!privateMsg)pmNotice();
      }else if(res.status===409&&res.error==='start bot first'){reset();}
      else if(!res.off&&res.error==='private replies unavailable'){if(!privateMsg)pmNotice();}
      else if(!res.off)enqueue(privateMsg?name:null,'Game request unavailable. Try again shortly.',true,name);
    }finally{busy=false;}
  }
  function ignored(h){
    const name=String(users.get(h)?.username??'').toUpperCase();
    try{
      const stored=JSON.parse(localStorage.getItem('IgnoredList')||'[]'),native=window.StumbleChat?.Chat?.Settings;
      return window.__SUI_CTX?.ignoredUsers?.has(h)||[stored,native?.IgnoredList,native?.TempIgnoredList].some(list=>Array.isArray(list)&&list.includes(name));
    }catch{return false;}
  }
  // Only the native-layout host needs local self-echo repair. All native sends
  // still invoke the original method exactly once, with original arguments.
  function detachSend(){
    const o=sendObserver;sendObserver=null;
    if(!o)return;
    try{if(o.ws.send===o.wrapper){if(o.descriptor)Object.defineProperty(o.ws,'send',o.descriptor);else delete o.ws.send;}}catch{}
  }
  function observeSend(ws){
    if(!chat||!ws||self===null||sendObserver?.ws===ws)return;
    detachSend();
    try{
      const descriptor=Object.getOwnPropertyDescriptor(ws,'send'),original=ws.send;
      if(typeof original!=='function'||descriptor&&(!('value' in descriptor)||descriptor.writable===false))return;
      const wrapper=function(...args){
        let ticket;
        try{
          if(!dead&&this===ws&&socket===ws&&self!==null&&typeof args[0]==='string'){
            const m=JSON.parse(args[0]),u=users.get(self);
            if(m?.stumble==='msg'&&typeof m.text==='string'&&m.text.trim())
              ticket=chat.begin({text:m.text,ws,handle:self,nick:u?.nick||u?.username});
          }
        }catch{}
        try{return Reflect.apply(original,this,args);}catch(error){chat.cancel(ticket);throw error;}
      };
      Object.defineProperty(ws,'send',descriptor?{...descriptor,value:wrapper}:{value:wrapper,configurable:true,writable:true});
      sendObserver={ws,descriptor,wrapper};
    }catch{}
  }
  // Observe incoming frames without replacing the site's event handlers.

  function watch(ws){
    if(!ws||seen.has(ws)||typeof ws.addEventListener!=='function')return;
    const message=e=>{
      if(dead)return;
      try{
        const m=JSON.parse(e.data);
        if(m?.stumble==='joined'&&m.self?.handle!=null&&(ws===socket||nativeLayout&&ws===window.wss)){
          if(ws!==socket){detachSend();if(socket)unwatch(socket);socket=ws;}
          clear();self=String(m.self.handle);if(Array.isArray(m.userlist))m.userlist.forEach(add);const old=users.get(self);add({...m.self,username:m.self.username??old?.username,nick:m.self.nick??old?.nick});
          window.DZVNativeChat?.clearSelfIgnore?.(users.get(self)?.username);observeSend(ws);
          tell(account(users.get(self))?'Connecting to game':'Sign in to the bot account');
          return;
        }
        if(ws!==socket||self===null)return;
        if(m?.stumble==='join'){users.delete(String(m.handle));add(m);}
        if(m?.stumble==='nick')add({handle:m.handle,nick:m.nick});
        if(m?.stumble==='quit')users.delete(String(m.handle));
        if(m?.stumble==='msg'){observeActivity(m);chat?.frame(m,ws,self);if(String(m.handle)===self)lastHostChatAt=Date.now();}
        if(m?.stumble==='msg'||W.isPrivate(m))receive(m);
        if(/flood|rate.limit|slow.down|spam/i.test(String(m?.stumble))||
          ['sysmsg','error'].includes(m?.stumble)&&/flood|rate limit|slow down|spam/i.test(String(m.text??m.message))){
          paused=true;reset();tell('Paused by chat limit; reload after reviewing site limits');void ask('stop');
        }
      }catch{} // Never let observation interrupt the site's handlers.
    };
    const close=()=>{
      if(ws===socket){detachSend();clear();socket=null;tell('Disconnected');}
      unwatch(ws);
    };
    try{ws.addEventListener('message',message);ws.addEventListener('close',close);seen.set(ws,{message,close});}catch{}
  }
  function unwatch(ws){
    const h=seen.get(ws);if(!h)return;
    try{ws.removeEventListener?.('message',h.message);ws.removeEventListener?.('close',h.close);}catch{}
    seen.delete(ws);
  }
  // Native globals may be exposed as properties or top-level lexical bindings.
  // Custom view already knows its real room socket; preserved state is accepted
  // only from this same document and the matching room connection.
  function attachNative(){
    if(dead)return;
    let site=window.StumbleChat,nativeSocket=window.wss;
    try{if(typeof StumbleChat!=='undefined')site=StumbleChat;}catch{}
    try{if(typeof wss!=='undefined')nativeSocket=wss;}catch{}
    const ctx=window.__SUI_CTX;
    const saved=window.DZVRoomSession?.snapshot?.()??(window.__SUI_PRESERVED?.roomPath===location.pathname?window.__SUI_PRESERVED:null);
    const ws=[nativeSocket,ctx?.roomSocket,socket,saved?.socket].find(w=>[0,1].includes(w?.readyState));
    if(!ws)return;
    if(socket!==ws){detachSend();if(socket)unwatch(socket);clear();socket=ws;}
    watch(ws);
    if(self!==null&&account(users.get(self))){observeSend(ws);return;}
    const handle=site?.Self?.handle??ctx?.selfHandle??(saved?.socket===ws?saved.selfHandle:null);
    if(handle==null)return;
    const roster=site?.Userlist?.User??ctx?.users??(saved?.socket===ws?new Map(saved.users??[]):null);
    if(roster&&typeof roster.forEach==='function')roster.forEach((u,h)=>add({...u,handle:u?.handle??h}));
    else if(roster&&typeof roster==='object')for(const [h,u] of Object.entries(roster))add({...u,handle:u?.handle??h});
    self=String(handle);if(site?.Self)add(site.Self);
    if(!account(users.get(self))){users.clear();self=null;return;}
    window.DZVNativeChat?.clearSelfIgnore?.(users.get(self)?.username);observeSend(ws);tell('Connecting to game');
  }
  // room.js exposes wss on open, and may deliver joined before a polling
  // interval. Observe construction only in native host mode (never send,
  // connect or mutate a prototype here). Restore the constructor on teardown.
  function observeNewSockets(){
    if(!nativeLayout)return;
    try{
      const Original=window.WebSocket;
      if(typeof Original!=='function')return;
      const Observed=new Proxy(Original,{construct(target,args,newTarget){
        const ws=Reflect.construct(target,args,newTarget===Observed?target:newTarget);
        try{watch(ws);}catch{}
        return ws;
      }});
      window.WebSocket=Observed;
      restoreConstructor=()=>{if(window.WebSocket===Observed)window.WebSocket=Original;};
    }catch{}
  }
  async function tick(){
    if(dead||paused)return;
    if(!settingsReady&&Date.now()-lastSettings>=3000){
      lastSettings=Date.now();window.postMessage({dayzview:'bot-settings-request'},location.origin);
    }
    attachNative();
    if(!settingsReady){tell('Waiting for operator settings');return;}
    if(!socket||socket.readyState!==1||self===null||!account(users.get(self))){
      tell(socket?.readyState===1||window.wss?.readyState===1||window.__SUI_CTX?.roomSocket?.readyState===1?'Waiting for signed-in host account':'Waiting for room socket');return;
    }
    if(active)tell(state());
    const generation=epoch,now=Date.now();
    for(const [n,t] of recent)if(now-t>120000)recent.delete(n);
    for(const [n,t] of naming)if(now-t>120000)naming.delete(n);
    for(const [id,t] of frameIds)if(now-t>120000)frameIds.delete(id);
    if(!busy&&now-lastPoll>=5000){
      lastPoll=now;busy=true;
      try{
        const result=await ask(active?'events':'start',active?{after:cursor,online:privateReady()?[...users.values()].map(account).filter(Boolean).slice(0,100):[],homeAlerts:privateReady(),levelUsers:[...users.values()].map(account).filter(Boolean).slice(0,100),roster:[...users.values()].map(u=>({username:account(u),nickname:u.nick})).filter(u=>u.username&&u.nickname).slice(0,100),news:settings.publicNews}:{operator:account(users.get(self))});
        if(dead||generation!==epoch||paused)return;
        if(result.off||result.error){const view=window.__SUI_CTX;if(view){window.DZVCameraPresence?.update(view,[]);}active=false;outbound.clear();tell(result.error||'Not the configured bot room');return;}
        cursor=result.cursor;
        const view=window.__SUI_CTX;if(view){window.DZVCameraPresence?.update(view,result.players);}
        if(!active){if(typeof result.city==='string'&&result.city.trim())cityName=result.city;active=true;tell(state());}
        // The toggle applies to scheduled news, never command replies. No PM fallback.
        // Victim alerts are explicitly addressed private events, never a fallback for city news.
        if(privateReady())for(const ev of (result.events??[])){
          if(!['home.raid.alert','trade.received'].includes(ev.type)||ev.room!==false||typeof ev.text!=='string')continue;
          for(const name of (ev.to??[])){if(!handleFor(name)||outbound.size>=P.MAX_QUEUE-8)continue;
            for(const text of P.pages(ev.text,prefix).slice(0,2))outbound.push({name,text,priority:true,news:false});}
        }
        for(const ev of (result.events??[]))if(ev.room===true&&ev.type==='market.listed'&&typeof ev.text==='string')enqueue(null,ev.text,true,null);
        if(settings.publicNews){
          const list=(result.events??[]).filter(ev=>ev.room===true&&ev.type!=='market.listed'&&typeof ev.text==='string').map(ev=>ev.text);
          const pages=P.pages(list.join('\n'),prefix);
          for(const text of pages){if(outbound.size>=8)break;outbound.push({name:null,text,priority:false,news:true});}
        }
      }finally{busy=false;}
    }
    if(!active||dead||generation!==epoch||paused)return;
    if(!busy&&inbox.length&&outbound.size<P.MAX_QUEUE-8){
      const cmd=inbox.shift();if(now-cmd.at<=30000)void processCommand(cmd);
    }
    if(!busy&&!inbox.length&&outbound.size===0)queueAnnouncement(now);
    // Host chat is never throttled by DAYZVIEW. Defer bot traffic when the
    // site echoes the host's recent ordinary public message.
    if(now-lastHostChatAt<P.GAP)return;
    const item=outbound.take();if(!item)return;
    const h=item.name===null?null:handleFor(item.name);
    if(item.name!==null&&(!privateReady()||h===null||ignored(h)))return;
    const msg=item.name===null?{stumble:'msg',text:item.text}:W.envelope(h,item.text);
    if(P.bytes(msg.text)>P.LIMIT||socket.bufferedAmount>65536)return;
    if(item.news&&!settings.publicNews)return;
    if(item.announcement&&!claimAnnouncement(Date.now()))return;
    try{socket.send(JSON.stringify(msg));}catch{reset();tell('Send failed; reconnecting');}
  }
  const timer=setInterval(()=>void tick().catch(e=>tell('Bot error: '+e.message)),500);
  function destroy(){
    if(dead)return;dead=true;clearInterval(timer);outbound.clear();inbox.length=0;detachSend();chat?.destroy();restoreConstructor();delete window.DZV_NATIVE_HOST;
    if(socket?.readyState===1&&self!==null){
      const saved=window.__SUI_PRESERVED;
      window.__SUI_PRESERVED={...(saved?.roomPath===location.pathname&&saved?.socket===socket?saved:{}),roomPath:location.pathname,socket,selfHandle:self,users:[...users.entries()]};
    }
    for(const ws of [...seen.keys()])unwatch(ws);
    if(active||busy)void ask('stop');
    window.removeEventListener('message',onMessage);
    delete window.DZV_BOT;delete window.DZV_BOT_BOOT;
  }
  observeNewSockets();attachNative();
  boot.phase='attached';
  window.DZV_BOT={transport:'room-observer-v2',destroy,status:'Waiting for signed-in room connection',snapshot:()=>({
    status:window.DZV_BOT?.status,connected:active,privateReady:privateReady(),
    members:[...users.keys()].filter(h=>h!==self).length,
    analytics:{since:activitySince,commands:commandCount,ignored:ignoredCount,
      users:[...activity.values()].filter(u=>!window.DZVCommandText?.ignored(ignoreNicks,u.name,u.username)).map(({name,messages})=>({name,messages})).sort((a,b)=>b.messages-a.messages).slice(0,250)},
    socketState:socket?.readyState??window.wss?.readyState??window.__SUI_CTX?.roomSocket?.readyState??null,
    signedIn:!!account(users.get(self)),settingsReady,paused,...chat?.snapshot()
  })};
  }catch(error){
    boot.phase='failed';boot.error=String(error?.message||error).slice(0,160);
    console.error('[dayzview bot] initialization failed:',boot.error);
  }
})();
