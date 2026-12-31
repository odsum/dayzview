// Repair a missing local public-chat row only after the room echoes our send.
// The site's own message history and renderer are private; never replace them.
(() => {
  'use strict';
  const wireText=text=>String(text).replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/ +/g,' ');
  const displayText=text=>String(text).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&').replace(/ +/g,' ');
  const filtered=text=>/\b(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:tinychats|reopenchat)\.com\b/i.test(text);
  const back=()=>document.querySelector?.('#chat-position>#back');
  const privateView=()=>!!(back()?.classList?.contains('show')||document.querySelector?.('.privateMessages .selected'));
  const publicLog=()=>!privateView()&&(back()||document.getElementById?.('textarea'))?document.getElementById?.('chat-content')??null:null;
  const rows=log=>[...(log?.querySelectorAll?.('.content > .message.common')??[])];
  const nameOf=node=>node.closest?.('div.message')?.querySelector?.('.nickname')?.textContent??'';
  function install({active=()=>true}={}){
    const pending=[],claimed=new WeakSet(),jobs=new Set();
    let closed=false,chatPublicReceived=0,chatSelfReceived=0,chatEchoed=0,chatNativeRendered=0,chatRenderedFallback=0,chatUnconfirmed=0,chatRenderSkipped=0;
    function forget(ticket) {
      const i=pending.indexOf(ticket);if(i>=0)pending.splice(i,1);
      clearTimeout(ticket.timer);
    }
    function begin({text,ws,handle,nick}){
      if(closed||handle==null)return null;
      // Track transport even when a layout is not recognized. Only the exact
      // StumbleChat public log is eligible for a DOM repair.
      if(pending.length>=32){forget(pending[0]);chatUnconfirmed++;}
      const log=publicLog();
      const ticket={text:displayText(text),ws,handle:String(handle),nick:String(nick??''),log,before:new Set(rows(log).slice(-200))};
      ticket.timer=setTimeout(()=>{forget(ticket);chatUnconfirmed++;},15000);
      pending.push(ticket);return ticket;
    }
    function cancel(ticket){if(ticket)forget(ticket);}
    function frame(m,ws,selfHandle){
      if(closed||m?.stumble!=='msg'||typeof m.text!=='string')return;
      chatPublicReceived++;
      if(selfHandle==null||String(m.handle)!==String(selfHandle))return;
      chatSelfReceived++;
      const content=displayText(m.text);
      const ticket=pending.find(t=>t.ws===ws&&t.handle===String(selfHandle)&&t.text===content);
      if(!ticket)return;
      forget(ticket);chatEchoed++;
      if(!ticket.log||ticket.log!==publicLog()){chatRenderSkipped++;return;}
      // Let the original onmessage handler finish first. The send-time baseline
      // also works if the native handler was registered before this listener.
      const job=setTimeout(()=>{
        jobs.delete(job);
        if(closed||!active(ws,selfHandle)||!ticket.log||ticket.log!==publicLog()||filtered(m.text)||!ticket.nick){chatRenderSkipped++;return;}
        const log=ticket.log;
        const existing=rows(log).slice(-200).find(n=>!ticket.before.has(n)&&!claimed.has(n)&&nameOf(n)===ticket.nick&&(n.textContent===content||[...(n.querySelectorAll?.('a')??[])].some(a=>a.getAttribute('href')===content)));
        if(existing){claimed.add(existing);chatNativeRendered++;return;}
        try{
          const chat=document.getElementById('chat');
          const scroll=chat&&chat.scrollTop+chat.clientHeight+50>=chat.scrollHeight;
          const make=(tag,cls,value)=>{const e=document.createElement(tag);e.className=cls;if(value!==undefined)e.textContent=value;return e;};
          const row=make('div','message noavatar'), body=make('div','content');
          row.dataset.dzvChatFallback='true';
          const time=new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'numeric',second:'numeric',hour12:true});
          const label=make('span','nickname',ticket.nick);
          const message=make('span','message common',content);
          body.append(make('span','hidden-selectable','['+time+']'),make('span','timestamp',time),message);
          row.append(label,body);log.append(row);claimed.add(message);chatRenderedFallback++;
          if(scroll)chat.scrollTop=chat.scrollHeight;
        }catch{chatRenderSkipped++;}
      },0);
      jobs.add(job);
    }
    function reset(){for(const t of [...pending])forget(t);for(const j of jobs)clearTimeout(j);jobs.clear();}
    return {begin,cancel,frame,reset,snapshot:()=>({chatPublicReceived,chatSelfReceived,chatEchoed,chatNativeRendered,chatRenderedFallback,chatUnconfirmed,chatRenderSkipped,chatPending:pending.length}),destroy(){closed=true;reset();}};
  }
  // A score-excluded host is not an ignored native chat participant.
  // Remove only the signed-in user's own entry; leave everyone else's choices intact.
  function clearSelfIgnore(username,storage){
    if(!username)return false;
    try{
      storage=storage??window.localStorage;
      const key='IgnoredList',list=JSON.parse(storage.getItem(key)??'[]');
      if(!Array.isArray(list))return false;
      const own=String(username).toUpperCase(),next=list.filter(x=>String(x).toUpperCase()!==own);
      if(next.length===list.length)return false;
      storage.setItem(key,JSON.stringify(next));return true;
    }catch{return false;}
  }
  const api={install,privateView,publicLog,wireText,clearSelfIgnore};
  if(typeof module!=='undefined')module.exports=api;else window.DZVNativeChat=api;
})();
