// Shared player/host role and room transport selection.
(() => {
  'use strict';
  const slug=value=>typeof value==='string'&&/^[a-z0-9_.-]{1,64}$/.test(value)?value:null;
  function roomOf(url){
    const match=/^https:\/\/stumblechat\.com\/room\/([^/?#]+)/.exec(url||'');
    try{return match?slug(decodeURIComponent(match[1]).toLowerCase()):null;}catch{return null;}
  }
  const normalizeRoom=value=>typeof value==='string'?(roomOf(value.trim())||slug(value.trim().toLowerCase())):null;
  function botConnection(cfg){
    const room=normalizeRoom(cfg.botRoom),key=typeof cfg.botKey==='string'?cfg.botKey.trim():'';
    if(!cfg.botEnabled||!room||key.length<32||typeof cfg.serverUrl!=='string'||!cfg.serverUrl.trim())return null;
    return {room,token:key,url:cfg.serverUrl.trim().replace(/\/+$/,'')+'/v1/rooms/'+encodeURIComponent(room)+'/bot'};
  }
  const ready=cfg=>!!botConnection(cfg);
  const playerAllowed=cfg=>cfg.enabled!==false&&cfg.botEnabled!==true;
  const isBotRoom=(cfg,room)=>cfg.enabled!==false&&ready(cfg)&&room===normalizeRoom(cfg.botRoom);
  const forRoom=(cfg,room)=>{
    if(cfg.enabled===false)return 'off';
    if(cfg.botEnabled===true){
      if(isBotRoom(cfg,room))return cfg.customUI===false?'bot':'bot-full';
      return cfg.customUI===false?'native':'observer';
    }
    return cfg.customUI===false?'lite':'full';
  };
  function patterns(cfg){
    if(!ready(cfg))return [];
    const base='https://stumblechat.com/room/'+normalizeRoom(cfg.botRoom);
    return [base,base+'?*',base+'/*'];
  }
  const relaySettings=cfg=>({acceptCommands:cfg.botAcceptCommands!==false,announce:cfg.botAnnounce!==false,
    publicNews:cfg.botPublicNews!==false,privateReplies:cfg.botPrivateReplies!==false});
  const api={roomOf,ready,forRoom,patterns,slug,normalizeRoom,botConnection,playerAllowed,isBotRoom,relaySettings};
  if(typeof module!=='undefined')module.exports=api;else globalThis.DZVMode=api;
})();
