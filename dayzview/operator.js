'use strict';
(() => {
  const $=id=>document.getElementById(id);
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const controls={'accept':'botAcceptCommands','announce':'botAnnounce','public-news':'botPublicNews','private-replies':'botPrivateReplies'};
  const keys=['enabled','botEnabled','botRoom','prefix','botIgnoreNicks',...Object.values(controls)];
  let busy=false,last=0,room='',settingsReady=false,lastSnapshot=null, prefix='?';
  const fmt=n=>Number.isFinite(n)?n.toLocaleString():'—';
  const tm=t=>{const d=new Date(t);return t&&!isNaN(d)?d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'';};
  function status(message){$('status').textContent=message||'';$('status').hidden=!message;}
  function connection(message,live=false){$('connection-status').textContent=message;$('connection-dot').dataset.live=String(live);}
  function list(id,rows,render,empty){$(id).replaceChildren(...(rows.length?rows.map(render):[el('p',empty,'muted')]));}
  function render(data={}){
    const s=data.stats||{},t=data.transport;
    $('city-name').textContent=data.city?.name||'City dashboard';
    $('world-status').textContent=data.city?.worldStatus?'World: '+data.city.worldStatus:'';
    $('operator-name').textContent=data.relay?.operator?'Host: '+data.relay.operator:'No active host';
    $('updated').textContent=data.updatedAt?'Updated '+tm(data.updatedAt):'';
    $('metrics').replaceChildren(...[
      ['Active players',s.activePlayers],['Registered players',s.players],['NPCs',s.npcs],['Room members',t?.members],
      ['Open businesses',s.businesses],['Available missions',s.availableMissions],['Active missions',s.activeMissions],['Public events / hr',s.publicEventsLastHour],['Commands / min',data.relay?.commandsLastMinute]
    ].map(([label,n])=>{const card=el('div',null,'metric');card.append(el('strong',fmt(n)),el('span',label));return card;}));
    const analytics=t?.analytics??{}, chatters=analytics.users??[];
    const total=chatters.reduce((n,x)=>n+x.messages,0);
    $('analytics-metrics').replaceChildren(...[['Players online',s.activePlayers],['Registered',s.players],['Chat participants',chatters.length],['Chat messages',total],['Command-like lines excluded',analytics.commands],['Ignored messages',analytics.ignored],['Events / hour',s.publicEventsLastHour],['Commands / min',data.relay?.commandsLastMinute]].map(([label,n])=>{const card=el('div',null,'metric');card.append(el('strong',fmt(n)),el('span',label));return card;}));
    $('analytics-since').textContent=analytics.since?'Room chat counters since '+tm(analytics.since)+' · reset on reconnect. No messages stored.':'Connect the room relay to observe activity.';
    list('chat-leaders',chatters,p=>{const line=el('div',null,'list-row');line.append(el('b',p.name),el('small',fmt(p.messages)+' messages'));return line;},'No counted chat yet.');
    list('district-analytics',data.districts||[],d=>{const line=el('div',null,'list-row');line.append(el('b',d.name),el('small',fmt(d.players)+' players · '+fmt(d.npcs)+' NPCs'));return line;},'No districts yet.');
    list('districts',data.districts||[],d=>{
      const card=el('div',null,'district-card'),info=el('div',null,'district-info');
      const art=['downtown','market','docks','industrial'].includes(d.slug)?d.slug:'downtown';
      const img=el('img');img.src=chrome.runtime.getURL('assets/districts/'+art+'.webp');img.alt='';
      info.append(el('b',d.name),el('small',fmt(d.players)+' players · '+fmt(d.npcs)+' NPCs','district-pop'),
        el('small','Security '+fmt(Number(d.security))+' · Economy '+fmt(Number(d.economy))));
      card.append(img,info);return card;
    },'Districts are not available yet.');
    list('rank-list',data.power?.top||[],p=>{const row=el('div',null,'list-row');row.append(el('b','#'+p.rank+' '+p.name+' · '+p.title),el('small','Lv '+p.level+' · '+fmt(p.xp)+' XP'+(p.job?' · '+p.job:'')));return row;},'No public rankings yet.');
    list('career-list',data.power?.leaders||[],p=>{const row=el('div',null,'list-row');row.append(el('b',p.skill.name+' · '+p.name),el('small',fmt(p.skill.xp)+' skill XP'));return row;},'No career champions yet.');
    $('mayor').textContent='Mayor: '+(data.election?.mayor??'Vacant');
    list('candidate-list',data.election?.candidates||[],name=>el('p',name,'list-row'),'No candidates in this round.');
    list('player-list',data.players||[],p=>{
      const row=el('div',null,'list-row'),line=el('div',null,'rowline');
      line.append(el('b',p.name),el('span',p.active?'Active':'Inactive','pill'+(p.active?' live':'')));row.append(line);return row;
    },'No players to show.');
    list('npc-list',data.npcs||[],p=>{
      const row=el('div',null,'list-row'),line=el('div',null,'rowline');
      line.append(el('b',p.name),el('span',p.status||'Unknown','pill'));
      row.append(line,el('small',[p.role||'NPC',p.level?'Lv '+p.level:'',p.district,p.crew,p.goal,p.activity,p.properties? p.properties+' properties':null,p.equipped?p.equipped+' equipped':null].filter(Boolean).join(' · ')));return row;
    },'No NPCs to show.');
    list('news-list',data.publicNews||[],e=>{
      const row=el('div',null,'list-row');row.append(el('p',window.DZVCommandText.display(e.text,prefix),'news-text'),el('small',tm(e.at)));return row;
    },'No recent public news.');
  }
  async function updateRoomLink(){
    const link=$('active-room-link');if(!link||!chrome.tabs?.query)return;
    try{const [active]=await chrome.tabs.query({active:true,currentWindow:true});link.hidden=/^https:\/\/stumblechat\.com\/room\/[^/?#]+/.test(active?.url??'');}catch{link.hidden=false;}
  }
  chrome.tabs?.onActivated?.addListener(updateRoomLink);
  chrome.tabs?.onUpdated?.addListener((_id,change,tab)=>{if(change.url&&tab?.active)void updateRoomLink();});
  void updateRoomLink();
  async function refresh(force=false){
    if(busy||document.hidden||!force&&Date.now()-last<9500)return;
    busy=true;last=Date.now();$('refresh').disabled=true;
    try{
      const cfg=await chrome.storage.local.get(keys);
      prefix=cfg.prefix||'?';
      if(cfg.botEnabled!==true){render();return;}
      if(room!==cfg.botRoom){room=cfg.botRoom||'';lastSnapshot=null;render();$('room').textContent=room?'ROOM / '+room:'CITY CONTROL';}
      if(cfg.enabled===false){lastSnapshot=null;render();connection('Extension disabled');status('Enable DAYZVIEW in the toolbar.');return;}
      const data=await chrome.runtime.sendMessage({op:'operator-dashboard'});
      if(!data||data.error||data.off){
        if(data?.off||data?.status===401)lastSnapshot=null;
        render(lastSnapshot||{});
        if(lastSnapshot)$('updated').textContent+=' · stale';
        if(data?.authenticated===true){
          connection('Room key verified · dashboard unavailable');
          status('Authentication succeeded for '+(data.room||room)+'. The engine could not return city data: '+(data.error||'Unknown error')+'.');
        }else if(data?.status===401&&data.relayVerified){
          connection('Relay authenticated · dashboard rejected');
          status('The live bot was authenticated recently, but the dashboard returned HTTP 401. Keep the existing key; check the engine version and reverse proxy routing/Authorization for the dashboard.');
        }else if(data?.status===401){
          connection('Host configured · authentication failed');
          status('The engine rejected authentication for '+(data.room||room)+' (HTTP 401). The saved key must match the room configured by the engine. Check the engine startup line showing configured bot rooms.');
        }else if(data?.status===404){
          connection('Dashboard endpoint not found');
          status('Update/restart the matching engine and check the configured server URL.');
        }else{
          connection('Dashboard unavailable');status(data?.error||'Check the engine connection.');
        }
        return;
      }
      lastSnapshot=data;render(data);
      const relay=data.relay,t=data.transport;
      if(t?.tabFound===false){connection('Room key verified · room not open');status('Open '+(data.room||room)+' in StumbleChat and sign in as the host, then press Repair relay.');}
      else if(t?.inspectionFailed){connection('Room key verified · inspection failed');status(t.status+' · Press Repair relay.');}
      else if(t?.missing){connection('Room key verified · bot not attached');status(t.status+' · Press Repair relay.');}
      else if(!data.registered){connection('Room key verified · city not initialized');status('The room key is accepted. Sign in to the configured StumbleChat room with bot mode enabled; the engine creates its city when the relay starts.');}
      else if(!relay?.active){connection('Room key verified · relay not active');status((t?.status||'City statistics are available. Sign in to the configured room.')+' · Press Repair relay to check the connection.');}
      else if(!t?.connected){connection('Host lease active · local socket waiting');status((t?.status||'Open the hosting tab.')+' · Press Repair relay.');}
      else{
        connection('Hosting · '+(cfg.botAcceptCommands===false?'commands paused':cfg.botPrivateReplies===false?'public only':t.privateReady?'PM ready':'PM unavailable'),true);
        status(cfg.botPrivateReplies===false?'Private replies disabled. Public gameplay stays available; personal commands are paused.':!t.privateReady?'Private replies are unavailable. Make sure PMs are enabled in the StumbleChat client settings and the host is signed in.':'');
      }
    }catch{render(lastSnapshot||{});if(lastSnapshot)$('updated').textContent+=' · stale';connection('Dashboard unavailable');status('Check the engine and room connection.');}
    finally{busy=false;$('refresh').disabled=false;}
  }
  async function setup(){
    const cfg=await chrome.storage.local.get(keys);
    for(const [id,key] of Object.entries(controls))$(id).checked=cfg[key]!==false;
    prefix=cfg.prefix||'?';
    $('prefix-label').textContent='Command prefix: '+prefix+' · Change in the toolbar popup.';
    if($('ignore-nicks'))$('ignore-nicks').value=(cfg.botIgnoreNicks??[]).join(', ');
    settingsReady=true;
  }
  async function save(values){
    try{await chrome.storage.local.set(values);$('settings-status').textContent='Saved.';}
    catch{$('settings-status').textContent='Could not save setting.';}
  }
  for(const [id,key] of Object.entries(controls))$(id).addEventListener('change',()=>{if(settingsReady)void save({[key]:$(id).checked});});
  $('ignore-nicks')?.addEventListener('change',()=>{if(settingsReady)void save({botIgnoreNicks:window.DZVCommandText.ignoreNames($('ignore-nicks').value)});});
  $('player-mode').addEventListener('click',async()=>{
    $('player-mode').disabled=true;
    try{await chrome.storage.local.set({botEnabled:false});await chrome.runtime.sendMessage({op:'sync-mode'});}
    catch{$('player-mode').disabled=false;$('settings-status').textContent='Could not stop hosting. Use the toolbar toggle.';}
  });
  $('sections').addEventListener('click',e=>{
    const target=e.target.closest('button[data-section]');if(!target)return;
    for(const b of $('sections').querySelectorAll('button[data-section]')){
      const active=b===target;b.setAttribute('aria-current',String(active));$(b.dataset.section).hidden=!active;
    }
  });
  $('repair-relay').addEventListener('click',async()=>{
    const button=$('repair-relay'),notice=$('repair-status');
    if(button.disabled)return;
    button.disabled=true;notice.hidden=false;notice.textContent='Checking the configured room and relay scripts…';
    try{
      const res=await chrome.runtime.sendMessage({op:'operator-repair'});
      if(res?.error){notice.textContent=res.error;return;}
      const t=res?.transport;
      if(!t){notice.textContent='No relay inspection result.';return;}
      notice.textContent=t.connected?'Relay connected.':'Bot attached · '+t.status+' · '+(t.socketState===1?'socket open':'socket not ready')+' · '+(t.signedIn?'host recognized':'host not recognized');
      if(!t.connected&&!t.paused)notice.textContent+=' · waiting for connection';
    }catch(error){notice.textContent='Repair failed: '+String(error.message||error).slice(0,160);}
    finally{button.disabled=false;last=0;void refresh(true);}
  });
  $('refresh').addEventListener('click',()=>{if(Date.now()-last>=3000)void refresh(true);});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if(area!=='local')return;
    for(const [id,key] of Object.entries(controls))if(changes[key])$(id).checked=changes[key].newValue!==false;
    if(changes.prefix){prefix=changes.prefix.newValue||'?';$('prefix-label').textContent='Command prefix: '+prefix+' · Change in the toolbar popup.';if(lastSnapshot)render(lastSnapshot);}
    if(changes.botRoom||changes.botKey||changes.serverUrl||changes.enabled){lastSnapshot=null;render();room='';last=0;void refresh(true);}
  });
  render();void setup();void refresh(true);
  setInterval(()=>void refresh(),10000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
})();
