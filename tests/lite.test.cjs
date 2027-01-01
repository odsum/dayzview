const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const source=fs.readFileSync(require.resolve('../lite.js'),'utf8'),rpc=fs.readFileSync(require.resolve('../room-rpc.js'),'utf8'),composer=fs.readFileSync(require.resolve('../native-composer.js'),'utf8');
const origin='https://stumblechat.com',pathname='/room/alpha';
function harness({late=false,storageBlocked=false,unjoined=false,off=false,guest=false,noIdentity=false,artError=false,nativePublicBroken=false}={}){
  const sent=[],requests=[],notices=[],nativeAttempts=[],timers=new Map(),intervals=new Map(),listeners=new Map();
  let seq=0;
  class Socket{
    constructor(){this.readyState=1;this.ls=new Map();}
    addEventListener(k,f){if(!this.ls.has(k))this.ls.set(k,new Set());this.ls.get(k).add(f);}
    removeEventListener(k,f){this.ls.get(k)?.delete(f);}
    emit(m){for(const f of this.ls.get('message')??[])f({data:JSON.stringify(m)});}
    close(){this.readyState=3;for(const f of this.ls.get('close')??[])f();}
    send(...args){sent.push({socket:this,args});return 'native-result';}
  }
  const oldSend=Socket.prototype.send;
  class Element{
    constructor(tag='div',attrs={}){this.tag=tag;this.attrs=attrs;this.style={};this.children=[];this.isConnected=false;this.textContent='';if(tag==='input')this.value='';}
    getAttribute(k){return this.attrs[k]??null;}
    hasAttribute(k){return k in this.attrs;}
    matches(s){if(s.startsWith('textarea,input'))return this.tag==='input'||this.tag==='textarea'||this.isContentEditable;if(s==='[role="dialog"],dialog')return this.tag==='dialog';if(s==='form')return this.tag==='form';if(s.startsWith('button,')||s.startsWith('button[type='))return this.tag==='button';return false;}
    closest(s){for(let x=this;x;x=x.parentElement)if(x.matches(s))return x;return null;}
    querySelectorAll(s){return this.children.flatMap(x=>[...(x.matches(s)?[x]:[]),...x.querySelectorAll(s)]);}
    append(n){n.isConnected=true;n.parentElement=this;this.children.push(n);if(n.textContent)notices.push(n.textContent);}
    dispatchEvent(){}
    attachShadow(){return this.shadow=new Element();}
    remove(){this.isConnected=false;if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(n=>n!==this);}
    get childElementCount(){return this.children.length;}
    get firstElementChild(){return this.children[0];}
  }
  const documentElement=new Element(),document={documentElement,createElement:()=>new Element(),querySelectorAll:s=>documentElement.querySelectorAll(s)};
  const form=new Element('form',{id:'chat-form'}),input=new Element('input',{id:'chat-input'}),sendButton=new Element('button',{id:'sendmsg'});sendButton.type='submit';form.append(input);form.append(sendButton);input.form=form;sendButton.form=form;documentElement.append(form);
  const pm=new Element('form',{id:'privmsg-window'}),privateInput=new Element('input',{name:'message'});pm.append(privateInput);documentElement.append(pm);
  const search=new Element('input',{placeholder:'Search'});documentElement.append(search);
  const socket=new Socket();socket.send=socket.send.bind(socket);const boundSend=socket.send;
  const storage=(initial={})=>{const values=new Map(Object.entries(initial));return {getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};};
  const local=storage({'dayzview.gamePrefix':'!'}),session=storage({'dzv.self':'stale-account'});
  const window={WebSocket:Socket,wss:socket,document,localStorage:local,sessionStorage:session,
    addEventListener(k,f){if(!listeners.has(k))listeners.set(k,new Set());listeners.get(k).add(f);},
    removeEventListener(k,f){listeners.get(k)?.delete(f);},
    postMessage(d){
      if(d.dayzview==='bot-settings-request')return deliver({dayzview:'bot-settings',value:{prefix:'!',playerMode:true}});
      if(d.dayzview!=='req')return;
      requests.push(d);
      const res=d.op==='enter'?off?{off:true}:{city:'Alpha',cursor:0,joined:!unjoined}:d.op==='events'?{cursor:1,events:[]}:d.op==='leave'?{} :
        {reply:{ok:true,text:d.payload.text.startsWith('?join')?'Welcome':'Private game reply: '+d.payload.text}};
      deliver({dayzview:'res',id:d.id,res});
    }};
  function deliver(data){for(const f of listeners.get('message')??[])f({source:window,origin,data});}
  const row={handle:7,username:guest?'guest':'Alice',nick:'Alice'};
  if(late)window.__SUI_PRESERVED={roomPath:pathname,socket,selfHandle:'7',users:[['7',row]]};
  else if(!noIdentity)window.StumbleChat={Self:{handle:7},Userlist:{User:new Map([[7,row]])}};
  if(artError)window.DZVArt={primary(){throw Error('art not available');}};
  if(storageBlocked){
    Object.defineProperty(window,'sessionStorage',{get(){throw new Error('storage denied');}});
    Object.defineProperty(window,'localStorage',{get(){throw new Error('storage denied');}});
  }
  const sandbox=vm.createContext({window,document,crypto,location:{origin,pathname},console,Date,Event:class{},
    setTimeout:f=>{timers.set(++seq,f);return seq;},clearTimeout:id=>timers.delete(id),
    setInterval:f=>{intervals.set(++seq,f);return seq;},clearInterval:id=>intervals.delete(id)});
  vm.runInContext(fs.readFileSync(require.resolve('../command-prefix.js'),'utf8'),sandbox);vm.runInContext(fs.readFileSync(require.resolve('../native-chat.js'),'utf8'),sandbox);vm.runInContext(composer,sandbox);vm.runInContext(rpc,sandbox);vm.runInContext(source,sandbox);
  const settle=async()=>{for(let i=0;i<5;i++)await new Promise(setImmediate);};
  const runTick=async()=>{for(const f of intervals.values())f();await settle();};
  const frame=(text,stumble='msg')=>JSON.stringify({stumble,text});
  function event(type,target,extra={}){
    const e={target,key:'Enter',...extra,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},composedPath(){return [target];}};
    for(const f of listeners.get(type)??[]){f(e);if(e.stopped)break;}
    return e;
  }
  function submit(text,{field=input,type='keydown',extra={}}={}){
    field.value=text;event('focusin',field);const e=event(type,type==='submit'?form:type==='click'?sendButton:field,extra);
    if(type==='keydown')event('keyup',field);
    if(!e.prevented){nativeAttempts.push({field,text});if(!(nativePublicBroken&&field===input))socket.send(frame(text,field===privateInput?'privmsg':'msg'));else field.value='';}
    return e;
  }
  return {window,socket,sent,requests,notices,nativeAttempts,document,oldSend,Socket,boundSend,deliver,settle,runTick,frame,session,submit,privateInput,search,input,sendButton,form,event,local};
}
test('ordinary text and unknown prefixes are sent directly, PMs stay native, and recognized commands are local',async()=>{
  const h=harness({artError:true});
  assert.equal(h.window.WebSocket,h.Socket);assert.equal(h.Socket.prototype.send,h.oldSend);assert.equal(h.socket.send,h.boundSend);
  assert.equal(h.submit('Hello room').prevented,true);
  assert.equal(h.submit('?not-a-game-command').prevented,true);
  assert.equal(h.submit('!help',{field:h.privateInput}).prevented,undefined);
  assert.equal(h.submit('!help',{field:h.search}).prevented,undefined);
  assert.equal(h.submit('!help',{extra:{shiftKey:true}}).prevented,undefined);
  assert.equal(h.submit('!help').prevented,true);
  await h.settle();assert.equal(h.input.value,'');assert.equal(h.sent.length,5);
  assert.equal(h.requests.find(r=>r.op==='enter').payload.username,'alice');
  assert.equal(h.requests.filter(r=>r.op==='command').length,1);
  assert.equal(h.requests.find(r=>r.op==='command').payload.text,'?help');
  assert.ok(h.notices.some(n=>n.includes('Private game reply')));
  assert.match(h.document.documentElement.children.at(-1).style.cssText,/pointer-events:none/);
  assert.equal(h.window.DZV_LITE.snapshot().connected,true);
  assert.equal(h.window.DZV_LITE.snapshot().composerFound,true);
  h.deliver({dayzview:'bot-settings',value:{prefix:'!!',playerMode:true}});
  h.submit('!!skills');await h.settle();assert.equal(h.requests.at(-1).payload.text,'?skills');
  assert.equal(h.submit('!skills').prevented,true);
});
test('late layout switch uses confirmed roster, auto-joins once, handles submit and click, then removes listeners',async()=>{
  const h=harness({late:true,unjoined:true});
  h.submit('!grow',{type:'submit'});h.submit('!skills',{type:'click'});await h.settle();
  assert.deepEqual(h.requests.map(r=>r.op),['enter','command','command','command']);
  assert.equal(h.requests[1].payload.text,'?join');
  assert.deepEqual(h.requests.slice(2).map(r=>r.payload.text).sort(),['?grow','?skills']);
  assert.equal(h.sent.length,0);
  h.window.DZV_SWITCH=true;h.window.DZV_LITE.destroy();
  assert.equal(h.window.WebSocket,h.Socket);assert.equal(h.Socket.prototype.send,h.oldSend);
  assert.equal(h.window.__SUI_PRESERVED.socket,h.socket);
  assert.equal(h.submit('!help').prevented,undefined);
  assert.equal(h.sent.length,1);assert.equal(h.requests.filter(r=>r.op==='leave').length,0);
});
test('storage denied, missing identity, unknown and binary native frames never interrupt the site',async()=>{
  const h=harness({storageBlocked:true,noIdentity:true});
  for(const data of ['not JSON','null',h.frame('hello'),new Uint8Array([3])])assert.equal(h.socket.send(data),'native-result');
  assert.equal(h.sent.length,4);
  await h.runTick();assert.equal(h.requests.length,0,'stale storage is not a signed-in account');
  h.socket.emit({stumble:'joined',self:{handle:7},userlist:[{handle:7,username:'Alice',nick:'Alice'}]});await h.runTick();
  assert.equal(h.window.DZV_LITE.snapshot().signedIn,true);
  h.window.DZV_LITE.destroy();
});
test('disconnected game fails visibly, commands stay private, and plain chat still sends directly',async()=>{
  const h=harness({off:true});
  h.submit('!bank');await h.settle();
  assert.equal(h.requests.filter(r=>r.op==='command').length,0);
  assert.ok(h.notices.some(n=>n.includes('not configured')));
  assert.equal(h.sent.length,0);
  assert.equal(h.submit('regular chat still works').prevented,true);assert.equal(h.sent.length,1);
});
test('guest reconnect never reuses previous account',async()=>{
  const h=harness();await h.runTick();assert.equal(h.window.DZV_LITE.snapshot().connected,true);
  h.socket.close();const next=new h.window.WebSocket();h.window.wss=next;
  h.window.StumbleChat={Self:{handle:8,username:'guest'},Userlist:{User:new Map()}};
  await h.runTick();h.submit('!me');await h.settle();
  assert.equal(h.requests.filter(r=>r.op==='command').length,0);
  assert.equal(h.window.DZV_LITE.snapshot().signedIn,false);
  assert.equal(h.submit('hello again').prevented,undefined);
});
test('sidebar work completion is visible only for the current player and respects notifications setting',async()=>{
  const h=harness();await h.runTick();
  const notice=username=>h.deliver({dayzview:'game-notice',username,reply:{ok:true,action:'job.work',text:'Shift completed'}});
  notice('bob');assert.ok(!h.notices.includes('Shift completed'));
  notice('alice');assert.ok(h.notices.includes('Shift completed'));
  const count=h.notices.length;h.local.setItem('dayzview.gameNotifications','false');notice('alice');assert.equal(h.notices.length,count);
});

test('authoritative player mode and prefix control interception; disabled or operator settings leave every send native',async()=>{
  const h=harness();h.deliver({dayzview:'bot-settings',value:{prefix:'$',playerMode:false}});
  assert.equal(h.submit('$help').prevented,undefined);assert.equal(h.requests.length,0);
  h.deliver({dayzview:'bot-settings',value:{prefix:'$',playerMode:true}});
  h.deliver({dayzview:'prefix',value:'!'}); // stale site-local value, not authoritative
  assert.equal(h.submit('!help').prevented,true);
  assert.equal(h.submit('$help').prevented,true);await h.settle();
  assert.equal(h.requests.filter(r=>r.op==='command').length,1);
  h.deliver({dayzview:'bot-settings',value:{prefix:'$',playerMode:false}});
  assert.equal(h.submit('$work').prevented,undefined);
});

test('regression: broken original public send is replaced by exactly one real room frame for keyboard, submit and click',async()=>{
  const h=harness({nativePublicBroken:true});
  assert.equal(h.sent.length,0);
  const messages=['hello everyone','?help','?notacommand','ordinary text'];
  for(const [i,text] of messages.entries()){
    const e=h.submit(text,{type:['keydown','submit','click','keydown'][i]});
    assert.equal(e.prevented,true);assert.equal(h.input.value,'');
  }
  assert.deepEqual(h.sent.map(x=>JSON.parse(x.args[0])),messages.map(text=>({stumble:'msg',text})));
  assert.equal(h.nativeAttempts.length,0,'the broken original handler never ran');
  assert.equal(h.requests.length,0,'ordinary chat is not a game request');
  assert.equal(h.window.DZV_LITE.snapshot().chatSent,messages.length);
  // Game command is still local, not a second public frame.
  h.submit('!help');await h.settle();assert.equal(h.sent.length,messages.length);
  assert.equal(h.requests.filter(r=>r.op==='command').length,1);
  assert.equal(h.requests.find(r=>r.op==='command').payload.text,'?help');
});
test('native failures retain the ordinary draft and do not trigger the old handler or automatic retries',async()=>{
  const h=harness({nativePublicBroken:true});let tries=0;
  h.socket.send=()=>{tries++;throw Error('socket failed');};
  const e=h.submit('Keep this draft');assert.equal(e.prevented,true);
  assert.equal(tries,1);assert.equal(h.input.value,'Keep this draft');
  assert.equal(h.nativeAttempts.length,0);assert.equal(h.window.DZV_LITE.snapshot().chatFailed,1);
  assert.ok(h.notices.some(x=>x.includes('draft is still')));
  // Closing the socket must not fall back to a stale room socket or game calls.
  h.socket.close();h.window.wss=new h.Socket();h.window.wss.readyState=0;
  h.submit('Connecting draft');assert.equal(h.input.value,'Connecting draft');
  assert.equal(h.sent.length,0);assert.equal(h.window.DZV_LITE.snapshot().chatUnavailable,1);
});
test('direct public forwarding respects private composers, disabled send controls, and the active room socket',async()=>{
  const h=harness({nativePublicBroken:true});
  h.submit('private note',{field:h.privateInput});
  assert.equal(JSON.parse(h.sent.at(-1).args[0]).stumble,'privmsg');
  assert.equal(h.window.DZV_LITE.snapshot().chatSent,0);
  h.sendButton.disabled=true;
  assert.equal(h.submit('disabled public send').prevented,undefined);
  assert.equal(h.window.DZV_LITE.snapshot().chatSent,0);
  h.sendButton.disabled=false;
  const next=new h.Socket();h.window.wss=next;
  h.submit('new connection');
  assert.equal(h.sent.at(-1).socket,next);
  assert.equal(JSON.parse(h.sent.at(-1).args[0]).text,'new connection');
  assert.equal(h.window.DZV_LITE.snapshot().chatSent,1);
});

test('closure-private native identity is learned from the first joined frame without polling or a second socket',async()=>{
  const h=harness({noIdentity:true});
  const next=new h.window.WebSocket();h.window.wss=next;
  assert.equal(next.send,h.oldSend);
  next.emit({stumble:'joined',self:{handle:9,username:'Alice',nick:'Alice',guest:0},userlist:[]});
  await h.settle();
  assert.equal(h.window.DZV_LITE.snapshot().connected,true);
  assert.equal(h.requests.filter(r=>r.op==='enter').length,1);
  assert.equal(h.requests.find(r=>r.op==='enter').payload.username,'alice');
  assert.equal(h.submit('hello early').prevented,true);
  assert.equal(h.sent.at(-1).socket,next);
  // A server echo is counted even if this simplified harness has no native log.
  next.emit({stumble:'msg',handle:'9',text:'hello early'});
  assert.equal(h.window.DZV_LITE.snapshot().chatEchoed,1);
  h.window.DZV_LITE.destroy();
  assert.equal(h.window.WebSocket,h.Socket);assert.equal(h.Socket.prototype.send,h.oldSend);
});

test('own-prefix typo goes to the engine for usage without public chat leakage',async()=>{
  const h=harness();h.submit('!gigg 33');await h.settle();
  assert.ok(h.requests.some(r=>r.op==='command'&&r.payload.text==='?gigg 33'));
  assert.equal(h.sent.length,0);
});
