// Native player layout: send recognized commands to the engine and ordinary public chat to the existing room socket.
(() => {
  'use strict';
  if (window.DZV_LITE) return;
  const {attempt:parsePrefixed,valid:validPrefix,display:displayText,template}=window.DZVCommandText;
  const read = (store,key) => {try{return window[store]?.getItem(key)??null;}catch{return null;}};
  const write = (key,value) => {try{if(value)window.sessionStorage.setItem(key,value);else window.sessionStorage.removeItem(key);}catch{}};
  const account = value => {const n=String(value??'').trim().toLowerCase();return /^[a-z0-9_.-]{2,32}$/.test(n)&&n!=='guest'?n:null;};
  const waiting=new Map(), observers=new Map(), roster=new Map();
  let commandsSeen=0,repliesSeen=0,chatSent=0,chatFailed=0,chatUnavailable=0,settingsReady=false,playerMode=false,lastSettings=-Infinity;
  let destroyed=false, user=null, nick='', selfHandle=null, roomSocket=null, entered=null, cursor=0,
      epoch=0, entering=null, busy=false, status='Waiting for a signed-in room account', retryAt=0;
  let prefix=read('localStorage','dayzview.gamePrefix');
  if(!validPrefix(prefix))prefix='?';

  let entryQueued=false, restoreObserver=()=>{};
  const chat=window.DZVNativeChat?.install({active:(ws,h)=>!destroyed&&playerMode&&ws===roomSocket&&String(h)===selfHandle});
  function kickEnter(){
    if(entryQueued||destroyed||!settingsReady||!playerMode||!user)return;
    entryQueued=true;Promise.resolve().then(()=>{entryQueued=false;void ensureEntered().catch(()=>{});});
  }

  function ask(op,payload){
    if(destroyed)return Promise.resolve({off:true});
    return new Promise(resolve=>{
      const id='lite-'+crypto.randomUUID();
      const done=res=>{clearTimeout(timer);waiting.delete(id);resolve(res??{error:'No answer from the extension'});};
      const timer=setTimeout(()=>done(),25000);
      waiting.set(id,done);
      window.postMessage({dayzview:'req',id,op,payload},location.origin);
    });
  }
  const onMessage=e=>{
    if(e.source!==window||e.origin!==location.origin)return;
    const d=e.data;
    if(d?.dayzview==='bot-settings'&&validPrefix(d.value?.prefix)){
      prefix=d.value.prefix;settingsReady=true;playerMode=d.value.playerMode===true;
      if(!playerMode){window.DZVTitle?.hide();entered=null;entering=null;epoch++;retryAt=0;chat?.reset();}
      else kickEnter();
    }
    if(d?.dayzview==='res')waiting.get(d.id)?.(d.res);
    if(d?.dayzview==='game-notice'&&playerMode&&read('localStorage','dayzview.gameNotifications')!=='false'&&user&&d.username===user&&d.reply?.ok&&typeof d.reply.text==='string'){
      toast(d.reply.text,{visual:d.reply.visual,label:labelOf(d.reply.action)});
    }
    if(d?.dayzview==='bot-reconnect'){entered=null;entering=null;epoch++;retryAt=0;kickEnter();}
  };
  window.addEventListener('message',onMessage);
  window.postMessage({dayzview:'bot-settings-request'},location.origin);

  // The toast overlay is transparent to all pointer interaction, including the native composer.
  const host=document.createElement('div');
  host.style.cssText='position:fixed;left:12px;bottom:70px;z-index:2147483647;width:280px;pointer-events:none';
  const root=host.attachShadow({mode:'open'});
  const labelOf=action=>({power:'Power',job:'Job',hustle:'Hustle',city:'City',shop:'Shop',bank:'Bank',grow:'Grow',street:'Street',player:'Join',police:'Police',crime:'Crime',heist:'Heist',crew:'Crew'}[String(action).split('.')[0]]??'Game');
  function toast(text,options={}){
    if(destroyed||!document.documentElement)return;
    try{
      if(!host.isConnected)document.documentElement.append(host);
      const n=document.createElement('div'), value=displayText(text,prefix);
      let img;try{const art=window.DZVArt?.primary({rows:String(text).split('\n'),visual:options.visual,command:options.command,label:options.label});
      img=window.DZVArt?.image(art,'game-art');}catch{}
      n.style.cssText='display:flex;align-items:flex-start;gap:9px;color:#eee7d8;background:#191a18;border:1px solid #504738;border-left:3px solid #eeb94b;border-radius:7px;padding:10px;margin-top:7px;font:12px/1.4 system-ui,sans-serif;white-space:pre-line;overflow-wrap:anywhere;box-shadow:0 3px 8px #0006;pointer-events:none';
      if(img){img.style.cssText='width:44px;height:44px;object-fit:cover;border-radius:4px;flex:none';n.append(img);}
      const body=document.createElement('span');body.textContent=value;n.append(body);root.append(n);
      while(root.childElementCount>5)root.firstElementChild.remove();
      setTimeout(()=>n.remove(),9000);
    }catch{} // Artwork or notification errors must never interfere with chat.
  }

  function add(u,h=u?.handle){if(u&&h!=null)roster.set(String(h),{...roster.get(String(h)),...u,handle:String(h)});}
  function identity(ws,handle,name,display){
    const next=account(name), h=handle==null?null:String(handle);
    if(roomSocket!==ws||selfHandle!==h||user!==next){
      epoch++;entered=null;entering=null;cursor=0;retryAt=0;chat?.reset();
      status=next?'Connecting to the game…':'Sign in to a StumbleChat account to play';
    }
    roomSocket=ws;selfHandle=h;user=next;nick=String(display??'');write('dzv.self',user);window.DZVNativeChat?.clearSelfIgnore?.(user);
    kickEnter();
  }
  function watch(ws){
    // Socket inspection is optional. It must not throw into the native send path.
    if(destroyed||!ws||observers.has(ws)||typeof ws.addEventListener!=='function')return;
    const message=e=>{
      if(destroyed)return;
      try{
        const m=JSON.parse(e.data);
        if(m?.stumble==='joined'&&m.self?.handle!=null){
          roster.clear();
          if(Array.isArray(m.userlist))m.userlist.forEach(u=>add(u));
          const old=roster.get(String(m.self.handle));
          const name=m.self.username||old?.username,display=m.self.nick||old?.nick;
          add({...m.self,username:name,nick:display});
          identity(ws,m.self.handle,Number(m.self.guest??old?.guest)===1?null:name,display);

        }else if(ws===roomSocket){
          if(m?.stumble==='msg')chat?.frame(m,ws,selfHandle);
          if(m?.stumble==='join'||m?.stumble==='nick')add(m);
          if(m?.stumble==='quit')roster.delete(String(m.handle));
          const row=roster.get(selfHandle);
          if(row){const name=Number(row.guest)===1?null:row.username;
            if(account(name)!==user||String(row.nick??'')!==nick)identity(ws,selfHandle,name,row.nick);}
        }
      }catch{}
    };
    const close=()=>{
      if(!destroyed&&ws===roomSocket){roster.clear();identity(null,null,null,'');status='Waiting for room connection';}
      try{ws.removeEventListener('message',message);ws.removeEventListener('close',close);}catch{}
      observers.delete(ws);

    };
    try{ws.addEventListener('message',message);ws.addEventListener('close',close);observers.set(ws,{message,close});}catch{}
  }

  // Native room.js keeps its state inside an IIFE and exposes wss only on open.
  // Observe new sockets before its one-time joined packet. Leave all send
  // methods and event handlers untouched; never make a second connection.
  function observeNewSockets(){
    try{
      const Original=window.WebSocket;
      if(typeof Original!=='function')return;
      const Observed=new Proxy(Original,{construct(target,args,newTarget){
        const ws=Reflect.construct(target,args,newTarget===Observed?target:newTarget);
        try{watch(ws);}catch{}
        return ws;
      }});
      window.WebSocket=Observed;
      restoreObserver=()=>{try{if(window.WebSocket===Observed)window.WebSocket=Original;}catch{}};
    }catch{}
  }
  // Switching layouts after joining: reuse a confirmed room socket and roster instead
  // of waiting for a joined frame that already arrived. Never treat a stale session
  // storage username as proof of the currently signed-in account.
  function recover(){
    if(destroyed)return;
    try{
      let site=window.StumbleChat,nativeSocket=window.wss;
      // Site code may declare these as top-level let/const instead of window properties.
      try{if(typeof StumbleChat!=='undefined')site=StumbleChat;}catch{}
      try{if(typeof wss!=='undefined')nativeSocket=wss;}catch{}
      const p=window.DZVRoomSession?.snapshot?.()??(window.__SUI_PRESERVED?.roomPath===location.pathname?window.__SUI_PRESERVED:null);
      const ws=[nativeSocket,roomSocket,p?.socket].find(w=>[0,1].includes(w?.readyState))??null;
      if(ws)watch(ws);
      const self=site?.Self;
      if(self?.handle!=null && (!nativeSocket||ws)){
        const h=self.handle,map=site.Userlist?.User;
        const row=typeof map?.get==='function'?(map.get(h)??map.get(String(h))):map?.[h];
        if(typeof map?.forEach==='function')map.forEach((u,k)=>add(u,k));
        else if(map&&typeof map==='object')for(const [k,u] of Object.entries(map))add(u,k);
        const known=roster.get(String(h));
        const name=self.username||row?.username||(ws===roomSocket?known?.username:null);
        const display=self.nick||row?.nick||known?.nick;
        add({...row,...self,username:name,nick:display},h);
        identity(ws,h,Number(self.guest??row?.guest)===1?null:name,display);
      }else if(account(self?.username)&&(!nativeSocket||ws)){
        identity(ws,null,Number(self.guest)===1?null:self.username,self.nick);
      }else if(!user&&ws&&p?.socket===ws&&p.selfHandle!=null){
        for(const [h,u] of p.users??[])add(u,h);
        const row=roster.get(String(p.selfHandle));
        identity(ws,p.selfHandle,Number(row?.guest)===1?null:row?.username,row?.nick);
      }
    }catch{}
  }
  const still=(current,version)=>!destroyed&&user===current&&epoch===version;
  const nameOf=value=>String(value??'').replace(/[^A-Za-z0-9 _-]/g,'').replace(/^[^A-Za-z]+/,'').slice(0,20).trim();
  function ensureEntered(){
    if(destroyed||!settingsReady||!playerMode||!user||roomSocket?.readyState!==1)return Promise.resolve(false);
    if(entering)return entering;
    if(entered===user)return Promise.resolve(true);
    if(Date.now()<retryAt)return Promise.resolve(false);
    const current=user,version=epoch;
    const task=(async()=>{
      const res=await ask('enter',{username:current});
      if(!still(current,version))return false;
      if(res.error||res.off){
        status=res.error==='playing elsewhere'?'You are playing in '+res.room:res.error??'Game server is not configured. Connect in the toolbar.';
        retryAt=Date.now()+4000;return false;
      }
      cursor=res.cursor??0;entered=current;status='Connected';window.DZVTitle?.show();
      toast('You are in '+res.city);
      if(!res.joined){
        const joined=await ask('command',{username:current,nickname:nick,messageId:crypto.randomUUID(),text:'?join'});
        if(!still(current,version))return false;
        if(joined.reply?.ok){toast(joined.reply.text);return true;}
        toast(joined.reply?.text??joined.error??'Unable to join');
      }
      return true;
    })();
    entering=task;
    task.finally(()=>{if(entering===task)entering=null;}).catch(()=>{});
    return task;
  }
  async function command(text){
    commandsSeen++;recover();
    const current=user,version=epoch;
    if(!await ensureEntered()){if(still(current,version))toast(status);return;}
    if(!still(current,version)||!current||entered!==current)return;

    const res=await ask('command',{username:current,messageId:crypto.randomUUID(),nickname:nick,text});
    if(!still(current,version))return;
    repliesSeen++;
    if(res.error||res.off){entered=null;retryAt=0;status=res.error??'Game server is not configured.';}
    const verb=text.slice(1).split(/\s/)[0];
    toast(res.reply?.private&&!['INVALID_COMMAND','INVALID_ARGUMENT'].includes(res.reply.errorCode)&&res.reply.action!=='help.unknown'?'Personal result — open your game sidebar.':res.reply?.text??res.error??status,{visual:res.reply?.private?undefined:res.reply?.visual,command:verb,label:['go','travel','map','look'].includes(verb)?'City':undefined});
  }

  function parseCommand(value){
    if(!settingsReady||!playerMode||typeof value!=='string')return null;
    return parsePrefixed(value,prefix)?.wire??null;
  }
  // Same native message envelope as the working custom layout (core.js SUI.send).
  // The room socket is already authenticated with StumbleChat, not the engine.
  // Do not create a connection, change send methods, queue, or retry chat.
  function prepareChat(text){
    if(destroyed||!settingsReady||!playerMode)return null;
    recover();
    const ws=roomSocket;
    if(!user){
      chatUnavailable++;
      // Guests or unknown accounts keep the site's native handling.
      return null;
    }
    if(!ws||ws.readyState!==1||typeof ws.send!=='function')return ()=>{
      chatUnavailable++;
      toast('Room chat socket is unavailable. Your draft is still in the message box.');
      return false;
    };
    return ()=>{
      let ticket;
      try{
        if(destroyed||!playerMode||ws!==roomSocket||ws.readyState!==1||window.DZVNativeChat?.privateView())throw new Error('Room socket or public view is no longer available');
        const wire=window.DZVNativeChat?.wireText(text)??text;
        ticket=chat?.begin({text:wire,ws,handle:selfHandle,nick:nick||user});
        ws.send(JSON.stringify({stumble:'msg',text:wire}));
        chatSent++;
        return true;
      }catch{
        chat?.cancel(ticket);
        chatFailed++;
        toast('Chat message not sent. Check the room connection; your draft is still in the message box.');
        return false;
      }
    };
  }
  const composer=window.DZVNativeComposer?.install({parse:parseCommand,prepareChat,enabled:()=>settingsReady&&playerMode&&!destroyed,handle:text=>{
    // Immediate command feedback, even when account/engine discovery is pending.
    toast('Game · '+text);
    void command(text).catch(()=>toast('Game request failed. Check the server and reload.'));
  }});
  // A clean native page needs the joined event before its closure-only
  // identity can be discovered. Existing accessible site state needs no hook.
  recover();
  if(!window.StumbleChat?.Self)observeNewSockets();
  const discovery=setInterval(()=>{if(!destroyed&&(!user||roomSocket?.readyState!==1))recover();},250);
  async function tick(){
    if(destroyed||busy)return;
    if(!settingsReady&&Date.now()-lastSettings>=3000){lastSettings=Date.now();window.postMessage({dayzview:'bot-settings-request'},location.origin);}
    if(!playerMode)return;
    recover();if(!user)return;
    busy=true;const current=user,version=epoch;
    try{
      if(!entered||entering){await ensureEntered();return;}
      const res=await ask('events',{username:current,after:cursor,nickname:nick});
      if(!still(current,version))return;
      if(res.error||res.off){entered=null;status=res.error??'Game server is not configured.';retryAt=Date.now()+4000;return;}
      cursor=res.cursor??cursor;
      if(read('localStorage','dayzview.gameNotifications')!=='false')for(const ev of res.events??[])if(!ev.private||['home.raid.alert','trade.received'].includes(ev.type))toast(ev.text);
    }catch{}finally{busy=false;}
  }
  const timer=setInterval(()=>void tick(),4000), startup=setTimeout(()=>void tick(),500);
  window.DZV_LITE={transport:'native-composer-v4',snapshot:()=>({settingsReady,playerMode,signedIn:!!user,joinedHandlePresent:selfHandle!=null,connected:!!entered,socketState:roomSocket?.readyState??null,status,prefix,composerFound:composer?.found?.()??false,commandsSeen,repliesSeen,chatSent,chatFailed,chatUnavailable,...chat?.snapshot()}),destroy(){
    if(destroyed)return;
    if(entered&&!window.DZV_SWITCH)window.postMessage({dayzview:'req',id:'lite-leave',op:'leave',payload:{username:entered}},location.origin);
    if(roomSocket?.readyState===1)window.__SUI_PRESERVED={roomPath:location.pathname,socket:roomSocket,selfHandle,users:[...roster.entries()]};
    destroyed=true;epoch++;clearInterval(timer);clearInterval(discovery);clearTimeout(startup);composer?.destroy();chat?.destroy();restoreObserver();
    window.removeEventListener('message',onMessage);
    for(const done of waiting.values())done({off:true});
    for(const [ws,handlers] of observers){try{ws.removeEventListener('message',handlers.message);ws.removeEventListener('close',handlers.close);}catch{}}
    observers.clear();
    host.remove();window.DZVTitle?.hide();window.DZVArt?.stop?.();delete window.DZV_LITE;
  }};
})();
