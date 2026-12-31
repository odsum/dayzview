'use strict';
(async()=>{
  const get=id=>document.getElementById(id);
  const say=text=>{get('bot-status').textContent=text;};
  let cfg=await chrome.storage.local.get(['botEnabled','botRoom','botKey','serverUrl','enabled']);
  const input=get('bot-enabled'), room=get('bot-room'), key=get('bot-key');
  input.checked=!!cfg.botEnabled;
  room.value=DZVMode.normalizeRoom(cfg.botRoom)??cfg.botRoom??'';
  key.placeholder=cfg.botKey?'Saved key (leave blank to keep)':'Server-issued key';
  const aliasBox=get('city-alias-box');
  async function aliasAuthority(){
    const cfg=await chrome.storage.local.get(['botRoom','botKey','serverUrl']);
    const connection=DZVMode.botConnection({...cfg,botEnabled:true});
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!connection||DZVMode.roomOf(tab?.url)!==connection.room)return null;
    try{const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>window.__SUI_CTX?.selfRole==='owner'||Number(window.__SUI_CTX?.users?.get(String(window.__SUI_CTX?.selfHandle))?.mod)===4});return result?connection:null;}catch{return null;}
  }
  aliasAuthority().then(c=>{if(aliasBox)aliasBox.hidden=!c;});
  get('save-city-alias')?.addEventListener('click',async()=>{
    const c=await aliasAuthority(),name=get('city-alias').value.trim();if(!c||!name)return say('Open your owned room with a saved game room key.');
    try{const res=await fetch(c.url+'/city-alias',{method:'POST',headers:{authorization:'Bearer '+c.token,'content-type':'application/json'},body:JSON.stringify({name}),signal:AbortSignal.timeout(10000)});const data=await res.json();say(res.ok?'City name saved: '+data.name:data.error||'City name could not be saved');}catch{say('Game server unavailable');}
  });
  let authResult=null,authConnection=null,verifying=false,repairAttempt=null;
  async function status(){
    cfg=await chrome.storage.local.get(['botEnabled','botRoom','botKey','serverUrl','enabled']);
    input.checked=!!cfg.botEnabled;
    if(!cfg.botEnabled)return say('Off. Normal extension play is available.');
    if(!DZVMode.ready(cfg))return say('Host mode is on; configure the room/server/key, or switch off to play.');
    if(cfg.enabled===false)return say('Master switch is off.');
    const current=DZVMode.botConnection(cfg);
    if(authConnection&&(!current||current.url!==authConnection.url||current.token!==authConnection.token))authResult=null;
    if(verifying)return say('Checking saved room authentication…');
    if(authResult?.status===401)return say('Engine rejected the saved key for '+(authResult.room||DZVMode.normalizeRoom(cfg.botRoom))+'.');
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(DZVMode.roomOf(tab?.url)!==DZVMode.normalizeRoom(cfg.botRoom))return say((authResult?.authenticated?'Room key verified. Open ':'Host mode configured for ')+DZVMode.normalizeRoom(cfg.botRoom)+' to start the bot.');
    try{
      const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>({status:window.DZV_BOT?.status??null,observer:!!window.DZV_HOST_VIEW,customView:!!window.SUI})});
      const relayStatus=typeof result==='string'?result:result?.status;
      if(!relayStatus){
        const label=result?.observer?'Observer view only · bot not attached':'Bot script not attached';
        const attempt=tab.id+':'+tab.url+':'+current.url;
        if(repairAttempt!==attempt){
          repairAttempt=attempt;say(label+' — recovering…');
          const repair=await chrome.runtime.sendMessage({op:'sync-mode'});
          if(repair?.error)return say(label+' · '+repair.error);
          return;
        }
        return say(label+'. Use Reload room to retry.');
      }
      repairAttempt=null;
      if(authResult?.authenticated&&/invalid room bot key/i.test(relayStatus||''))return say('Room key verified · relay reconnect required. Reload the room.');
      say(relayStatus);
    }catch{say('Reload this room to start bot mode.');}
  }
  async function verify(){
    if(verifying)return;
    const current=await chrome.storage.local.get(['botEnabled','botRoom','botKey','serverUrl','enabled']);
    if(current.enabled===false||!DZVMode.ready(current)){authResult=null;return status();}
    authConnection=DZVMode.botConnection(current);
    verifying=true;say('Checking saved room authentication…');
    try{authResult=await chrome.runtime.sendMessage({op:'operator-authenticate'});}
    catch{authResult={error:'Could not verify engine connection'};}
    finally{verifying=false;}
    if(authResult?.authenticated)say('Room key verified · '+authResult.room);
    else say(authResult?.error||'Unable to verify room key');
  }
  let saving=false;
  async function save(){
    if(saving)return;
    saving=true;input.disabled=true;authResult=null;
    try{
      const latest=await chrome.storage.local.get(['botKey','serverUrl']);
      const botEnabled=input.checked, botRoom=DZVMode.normalizeRoom(room.value)||room.value.trim().toLowerCase(), botKey=key.value.trim()||latest.botKey?.trim()||'';
      if(botEnabled&&(!latest.serverUrl||!DZVMode.slug(botRoom)||botKey.length<32)){
        input.checked=!!cfg.botEnabled;
        return say('Connect the game server, enter the room slug and a key (32+ characters), then switch on.');
      }
      // Disabling is unconditional; preserve the configured room/key for the next enable.
      await chrome.storage.local.set({botEnabled,botRoom,botKey});
      key.value='';key.placeholder=botKey?'Saved key (leave blank to keep)':'Server-issued key';
      const res=await chrome.runtime.sendMessage({op:'sync-mode'});
      if(res?.error)return say('Mode saved, but activation failed: '+res.error+'. Reload the extension.');
      if(botEnabled)await verify();else await status();
    }catch(e){say('Could not apply mode: '+e.message);}
    finally{input.disabled=false;saving=false;}
  }
  input.addEventListener('change',()=>void save());
  get('bot-verify')?.addEventListener('click',()=>void verify());
  get('bot-form').addEventListener('submit',e=>{e.preventDefault();void save();});
  get('bot-reload').addEventListener('click',async()=>{
    const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
    if(!DZVMode.roomOf(tab?.url))return say('Open a StumbleChat room first.');
    await chrome.runtime.sendMessage({op:'sync-mode'}).catch(()=>{});
    // A clean-document requirement is precisely what this button resolves.
    // Do not let a stale-mode repair error prevent the user's requested reload.
    await chrome.tabs.reload(tab.id);
    say('Room reloading…');
  });
  await status();
  if(cfg.botEnabled&&DZVMode.ready(cfg))void verify();
  setInterval(()=>{if(!saving)void status().catch(()=>{});},2000);
})();
