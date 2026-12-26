'use strict';
(async()=>{
  const panel=document.body.dataset.panelRole;
  const file=host=>host?'operator.html':'sidepanel.html';
  let navigating=false;
  function route(host){
    if((panel==='operator')===host)return false;
    if(!navigating){navigating=true;document.body.hidden=true;location.replace(chrome.runtime.getURL(file(host)));}
    return true;
  }
  chrome.storage.onChanged.addListener((c,area)=>{
    if(area==='local'&&c.botEnabled)route(c.botEnabled.newValue===true);
  });
  const {botEnabled}=await chrome.storage.local.get('botEnabled');
  if(route(botEnabled===true))return;
  const files=panel==='operator'?['command-prefix.js','operator.js']:['command-prefix.js','cardstub.js','icons.js','data.js','visuals.js','game.js','availability.js','sidepanel.js'];
  for(const file of files){
    if(navigating)return;
    await new Promise((resolve,reject)=>{
      const script=document.createElement('script');script.src=chrome.runtime.getURL(file);script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
  }
  if(!navigating)document.body.hidden=false;
})().catch(error=>{document.body.hidden=false;document.body.textContent='Panel could not load. Reload the extension. '+error.message;});
