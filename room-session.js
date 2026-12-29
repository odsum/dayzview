// Minimal in-document room identity observer. Installed before role-specific
// scripts; no second socket, network requests, chat history, or persistent credentials.
(()=>{
 'use strict';
 if(window.DZVRoomSession)return;
 let current=null;
 const watched=new WeakMap(), Original=window.WebSocket;
 const add=(s,u)=>{if(u?.handle!=null){const h=String(u.handle);s.users.set(h,{...s.users.get(h),...u,handle:h});}};
 function watch(ws){
  if(!ws||watched.has(ws)||typeof ws.addEventListener!=='function')return;
  const onMessage=e=>{
   let m;try{m=JSON.parse(e.data);}catch{return;}
   if(m?.stumble==='joined'&&m.self?.handle!=null){
    const s={roomPath:location.pathname,socket:ws,selfHandle:String(m.self.handle),users:new Map(),selfRole:null,joined:true};
    if(Array.isArray(m.userlist))m.userlist.forEach(u=>add(s,u));add(s,m.self);
    current=s;window.dispatchEvent?.(new Event('dzv-room-session'));return;
   }
   if(current?.socket!==ws)return;
   if(m?.stumble==='join'||m?.stumble==='nick')add(current,m);
   if(m?.stumble==='quit'){current.users.delete(String(m.handle));if(String(m.handle)===current.selfHandle)current=null;}
   if(m?.stumble==='role'){
    const mod=({operator:1,moderator:2,super:3,owner:4,revoke:0})[m.type];
    if(mod!==undefined)add(current,{handle:m.handle,mod,role:m.type==='revoke'?null:m.type});
   }
  };
  const close=()=>{if(current?.socket===ws){current=null;window.dispatchEvent?.(new Event('dzv-room-session'));}watched.delete(ws);};
  watched.set(ws,true);ws.addEventListener('message',onMessage);ws.addEventListener('close',close);
 }
 if(typeof Original==='function'){
  const Observed=new Proxy(Original,{construct(target,args,newTarget){const ws=Reflect.construct(target,args,newTarget===Observed?target:newTarget);try{watch(ws);}catch{}return ws;}});
  window.WebSocket=Observed;
 }
 try{watch(window.wss);}catch{}
 window.DZVRoomSession={snapshot(){
  if(current?.roomPath!==location.pathname||current?.socket?.readyState!==1)return null;
  const selfRole=({1:'operator',2:'mod',3:'super',4:'owner',5:'admin'})[Number(current.users.get(current.selfHandle)?.mod)]??null;
  return {...current,selfRole,users:[...current.users.entries()]};
 }};
})();
