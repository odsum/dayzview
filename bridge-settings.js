// Operator transport settings only; never pass keys, tokens or dashboard/player data into the page.
(() => {
  if(window.__dzvBotSettings)return;window.__dzvBotSettings=true;
  const keys=['botAcceptCommands','botAnnounce','botPublicNews','botPrivateReplies','prefix','enabled','botEnabled','customUI','botIgnoreNicks'];
  let revision=0;
  async function share(){
    const current=++revision,v=await chrome.storage.local.get(keys);
    if(current!==revision)return;
    const prefix=typeof v.prefix==='string'&&/^[!?$#%~^.:;@+_-]{1,3}$/.test(v.prefix)?v.prefix:'?';
    window.postMessage({dayzview:'bot-settings',value:{
      prefix,playerAllowed:v.enabled!==false&&v.botEnabled!==true,playerMode:v.enabled!==false&&v.botEnabled!==true&&v.customUI===false,hostMode:v.enabled!==false&&v.botEnabled===true,acceptCommands:v.botAcceptCommands!==false,announce:v.botAnnounce!==false,
      publicNews:v.botPublicNews!==false,privateReplies:v.botPrivateReplies!==false,ignoreNicks:Array.isArray(v.botIgnoreNicks)?v.botIgnoreNicks.slice(0,100):typeof v.botIgnoreNicks==='string'?v.botIgnoreNicks.split(/[,\n]/).slice(0,100):[],
    }},location.origin);
  }
  window.addEventListener('message',e=>{
    if(e.source===window&&e.origin===location.origin&&e.data?.dayzview==='bot-settings-request')void share();
  });
  chrome.storage.onChanged.addListener((c,area)=>{if(area==='local'&&keys.some(k=>c[k]))void share();});
  void share();
})();
