// Shared StumbleChat private transport for the inbox and operator relay.
(() => {
  'use strict';
  const TYPES = new Set(['pvtmsg','privmsg','pm','pms','pvt','pvts','privatemsg','privatemessage','whisper']);
  const isPrivate = frame => TYPES.has(String(frame?.stumble ?? '').toLowerCase());
  const id = value => (typeof value === 'string' || typeof value === 'number') && String(value).length && String(value).length <= 128 ? String(value) : null;
  const field = (frame, keys) => keys.map(k => id(frame[k])).find(v => v !== null) ?? null;
  const content = frame => [frame.text,frame.message,frame.msg].find(v => typeof v === 'string');
  const normalize = text => String(text ?? '').replace(/ +/g,' ');
  const wireText = text => normalize(text).replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const displayText = text => normalize(text).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
  const packet = (frame, self) => {
    if (!isPrivate(frame) || self == null || typeof content(frame) !== 'string') return null;
    const own = String(self);
    const from = field(frame,['fromHandle','from_handle','senderHandle','sender_handle','from']);
    const to = field(frame,['toHandle','to_handle','recipientHandle','recipient_handle','to','recipient','targetHandle','target']);
    const handle = field(frame,['handle','userHandle','user_handle','user']);
    const sender = from ?? handle;
    if (!sender) return null;
    if (sender === own) { const target=to??(from===own?handle:null);return target && target !== own ? {handle:target,out:true,text:content(frame)} : null; }
    // Explicit sender-self frames can also carry the target in handle.
    if (to && to !== own) return null;
    return {handle:sender,out:false,text:content(frame)};
  };
  const envelope = (handle,text) => ({stumble:'pvtmsg',handle:String(handle),text:wireText(text)});
  function enabled(){
    try {
      return window.StumbleChat?.Chat?.Settings?.PrivateMessageEnabled!==false &&
        localStorage.getItem('PrivateMessageEnabled')!=='false';
    } catch { return true; }
  }
  const api={isPrivate,packet,wireText,displayText,field,id,envelope,enabled};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.DZVPrivateWire=api;
})();
