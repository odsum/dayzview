// Session-only private conversations. PMs never enter the public chat, game
// engine, diagnostic frame history, or persistent extension/page storage.
(() => {
  'use strict';
  const W=typeof module!=='undefined'&&module.exports?require('./private-wire.js'):window.DZVPrivateWire;
  const {isPrivate,packet,id,field,wireText,displayText}=W;
  const MAX_TEXT = 500, MAX_THREADS = 80, MAX_MESSAGES = 100;
  const bannedLink = text => /\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)*tinychats\.com\b/i.test(text);
  const account = peer => typeof peer?.username === 'string' && peer.username.toLowerCase() !== 'guest' && Number(peer.guest) !== 1 ? peer.username.toLowerCase() : null;
  const label = (peer, handle) => String(peer?.nick || peer?.username || handle);
  function create({self, lookup, online, enabled=()=>true, ignored=()=>false, socket, change=()=>{}, now=()=>Date.now(), limit=()=>MAX_TEXT}){
    const threads = new Map(), seen = new Map(), drafts = new Map();
    let active = null, visible = false, sequence = 0, lastSend = -Infinity;
    const notify = () => change();
    function remove(h){threads.delete(h);drafts.delete(h);if(active===h)active=null;}
    function close(handle){const h=id(handle);if(!h||!threads.has(h))return false;remove(h);notify();return true;}
    function touch(handle, createNew=true){
      const h=id(handle);if(!h || self()==null || h===String(self()))return null;
      const peer=lookup(h), previous=threads.get(h);
      if(previous && peer && previous.account && account(peer)!==previous.account){remove(h);}
      const existing=threads.get(h);
      if(existing){if(peer){existing.name=label(peer,h);existing.peer={...peer};}return existing;}
      if(!createNew||!peer||!online(h))return null;
      if(threads.size>=MAX_THREADS){
        const order=[...threads.values()].sort((a,b)=>a.updated-b.updated);
        const evict=order.find(t=>!t.unread&&t.handle!==active)||order.find(t=>t.handle!==active);
        if(!evict)return null;remove(evict.handle);
      }
      const thread={handle:h,name:label(peer,h),account:account(peer),peer:{...peer},unread:0,updated:now(),revision:0,messages:[]};
      threads.set(h,thread);return thread;
    }
    function add(thread, text, out, confirmed=false){
      thread.messages.push({id:++sequence,text:displayText(text).slice(0,4000),wire:displayText(text).slice(0,4000),out,confirmed,at:now()});
      if(thread.messages.length>MAX_MESSAGES)thread.messages.splice(0,thread.messages.length-MAX_MESSAGES);
      if(!out && !(visible&&active===thread.handle))thread.unread++;
      thread.updated=now();thread.revision++;notify();
    }
    function receive(frame){
      const p=packet(frame,self());
      if(!p || !enabled() || ignored(p.handle) || !p.text.trim() || bannedLink(p.text))return false;
      const peer=lookup(p.handle);
      if(!peer||!online(p.handle))return false;
      const key=field(frame,['messageId','message_id','msgId']);
      const k=key?p.handle+':'+p.out+':'+key:null;
      if(k&&seen.has(k))return false;
      const t=touch(p.handle,!p.out);if(!t)return false;
      if(k){seen.set(k,now());while(seen.size>512)seen.delete(seen.keys().next().value);}
      if(p.out){
        const prior=t.messages.find(m=>m.out&&!m.confirmed&&m.wire===displayText(p.text)&&now()-m.at<30000);
        if(prior){prior.confirmed=true;t.revision++;notify();return true;}
        // Only user-initiated sidebar sends are shown as outgoing. In host
        // mode the relay's automated private replies never become inbox rows.
        return false;
      }
      add(t,p.text,false,true);return true;
    }
    function select(handle){
      if(handle==null){active=null;notify();return true;}
      const t=touch(handle);if(!t)return false;active=t.handle;
      if(visible)t.unread=0;notify();return true;
    }
    function setVisible(value){
      visible=!!value;const t=threads.get(active);
      if(visible&&t?.unread){t.unread=0;notify();}
    }
    function send(handle, raw){
      const h=id(handle), t=threads.get(h), peer=lookup(h), ws=socket();
      const text=String(raw??'').trim();
      if(!text)return {ok:false,error:'Enter a message.'};
      if(text.length>Math.min(MAX_TEXT,Math.max(1,limit())))return {ok:false,error:'Message is too long.'};
      if(!enabled())return {ok:false,error:'Private messages are disabled in StumbleChat.'};
      if(!t||self()==null||h===String(self())||!peer||!online(h)||(t.account&&t.account!==account(peer)))return {ok:false,error:'This person is no longer available.'};
      if(!ws||ws.readyState!==1)return {ok:false,error:'Room disconnected. Your draft is kept.'};
      if(now()-lastSend<500)return {ok:false,error:'Please wait a moment before sending again.'};
      // Native room.js uses this exact envelope. Never switch to a public msg
      // or the game-command transport even when the text begins with a prefix.
      try{ws.send(JSON.stringify(W.envelope(h,text)));}
      catch{return {ok:false,error:'Could not send. Your draft is kept.'};}
      lastSend=now();drafts.delete(h);add(t,wireText(text),true);return {ok:true};
    }
    function reset(){threads.clear();seen.clear();drafts.clear();active=null;lastSend=-Infinity;notify();}
    function disconnected(handle){
      if(handle==null)return notify();
      const h=String(handle);if(threads.has(h))notify();
    }
    function peerJoined(handle){
      const h=String(handle),t=threads.get(h),peer=lookup(h);
      // Guests have no stable identity. Never reuse their previous history
      // when a handle is assigned to a newly joined user.
      if(t&&(!t.account||t.account!==account(peer)))remove(h);
      notify();
    }
    return {threads, drafts, receive, select, close, send, reset, disconnected, peerJoined, setVisible,
      get active(){return active;}, get total(){return [...threads.values()].reduce((n,t)=>n+t.unread,0);},
      get list(){for(const [h,t] of threads){const p=lookup(h);if(p&&online(h)&&(!t.account||t.account===account(p))){t.name=label(p,h);t.peer={...p};}}return [...threads.values()].sort((a,b)=>Number(!!b.unread)-Number(!!a.unread)||b.updated-a.updated);},
      get current(){return threads.get(active)??null;}};
  }
  const api={create,isPrivate,packet,wireText,displayText,MAX_TEXT};
  if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
  const ctx=window.__SUI_CTX;
  const privateEnabled=()=>window.StumbleChat?.Chat?.Settings?.PrivateMessageEnabled!==false && ctx.store.get('PrivateMessageEnabled','true')!=='false';
  const departed=new Set();
  const online=h=>ctx.users.has(String(h))&&!departed.has(String(h));
  const maxLength=()=>{const n=document.getElementById('textarea')?.maxLength;return Number.isInteger(n)&&n>0?Math.min(n,MAX_TEXT):MAX_TEXT;};
  const ignored=h=>{
    const peer=ctx.users.get(h), name=String(peer?.username??'').toUpperCase();
    const saved=ctx.store.json('IgnoredList',[]), native=window.StumbleChat?.Chat?.Settings;
    return ctx.ignoredUsers?.has(h)||[saved,native?.IgnoredList,native?.TempIgnoredList].some(list=>Array.isArray(list)&&list.includes(name));
  };
  const pm=ctx.pm=create({self:()=>ctx.selfHandle,lookup:h=>ctx.users.get(h),online,enabled:privateEnabled,ignored,socket:()=>ctx.roomSocket,limit:maxLength,change:()=>ctx.emit('private')});
  pm.online=online;pm.enabled=privateEnabled;pm.limit=maxLength;
  ctx.subscribe('reset',()=>{departed.clear();pm.reset();});
  pm.peerQuit=h=>{departed.add(String(h));pm.disconnected(h);};
  pm.peerJoin=h=>{departed.delete(String(h));pm.peerJoined(h);};
  ctx.subscribe('connection',()=>pm.disconnected());
  ctx.onCleanup(()=>{pm.reset();departed.clear();});
})();
