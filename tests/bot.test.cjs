const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../bot-policy.js');
const fsWire=require('node:fs').readFileSync(require.resolve('../private-wire.js'),'utf8');
test('prefix is exact, ordinary text and unknown commands are ignored',()=>{
  assert.equal(P.command('!hustle accept 5','!'),'?hustle accept 5');
  assert.equal(P.command('!bank withdraw 20','!'),'?bank withdraw 20');
  for(const cmd of ['skills','grow','plant 1','harvest 7','grow abandon 4'])assert.equal(P.command('!'+cmd,'!'),'?'+cmd);
  assert.equal(P.command('!more','!'),null);
  assert.equal(P.command('hi !help','!'),null);
  assert.equal(P.command('!youtube','!'),null);
  assert.equal(P.command('!join '+ 'a'.repeat(200),'!'),null);
});
test('UTF-8 pages remain bounded and preserve command prefix',()=>{
  const pages=P.pages('?help '+ '👩‍💻🎮 '.repeat(70)+'a'.repeat(400),'!');
  assert.ok(pages.length>3);
  assert.ok(pages.every(x=>P.bytes(x)<=P.LIMIT));
  assert.match(pages[0],/!help/);
  assert.ok(pages.every(p=>!p.endsWith('!more')));
  assert.deepEqual(P.pages('one\ntwo\nthree\nfour','!'),['🎮 one · two · three','🎮 four']);
  assert.doesNotMatch(pages.at(-1),/!more$/);
});
test('queue prioritizes replies, enforces gap and rolling minute cap',()=>{
  let now=0;const q=P.queue(()=>now);
  q.push({text:'news'});q.push({text:'reply',priority:true});
  assert.equal(q.take().text,'reply');assert.equal(q.take(),null);
  now=3000;assert.equal(q.take().text,'news');
  for(let i=0;i<10;i++){now+=3000;q.push({text:'x'});assert.ok(q.take());}
  now+=3000;q.push({text:'limited'});assert.equal(q.take(),null);
  now=60000;assert.ok(q.take());
});
test('queue has bounded capacity and drops expired entries',()=>{
  let now=0;const q=P.queue(()=>now);
  for(let i=0;i<P.MAX_QUEUE;i++)assert.ok(q.push({text:'x'}));
  assert.equal(q.push({text:'overflow'}),false);
  now=361000;assert.equal(q.take(),null);
});

test('bot routes confirmed native PMs immediately, gives throttled help, enrolls, and preserves page audiences',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
  let now=100000,tick,news=[];
  class Clock extends Date {static now(){return now;}}
  const callbacks=new Map(),sent=[],requests=[];
  class WS {
    constructor(){this.listeners={};this.readyState=1;this.bufferedAmount=0;}
    addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
    send(data){sent.push(JSON.parse(data));}
    emit(m){for(const f of this.listeners.message??[])f({data:JSON.stringify(m)});}
  }
  const window={WebSocket:WS,DZVCommandText:require('../command-prefix.js'),DZVBotPolicy:{...P,queue:()=>P.queue(()=>now)},addEventListener:(k,f)=>callbacks.set(k,f),removeEventListener:()=>{},
    postMessage(d){
      if(d.dayzview==='bot-settings-request'){callbacks.get('message')({source:window,origin:'https://stumblechat.com',data:{dayzview:'bot-settings',value:{prefix:'?',acceptCommands:true,announce:true,publicNews:true,privateReplies:true,ignoreNicks:['bob']}}});return;}
      if(d.dayzview!=='req')return;
      requests.push(d);
      const cmd=d.payload.text;
      const secret=['?help','?bank','?bag','?me'].includes(cmd);
      const res=d.op==='bot-start'?{cursor:0}:d.op==='bot-events'?{cursor:1,events:news.splice(0)}:
        secret&&d.payload.publicOnly?{error:'private replies unavailable',status:400}:
        cmd==='?shop'?{reply:{text:'Goods:\ncoffee\nmedkit\nparts\njacket',private:false}}:
        cmd==='?look'?{reply:{text:'Market',private:false}}:
        {reply:{private:secret,text:cmd==='?help'?'secret full guide':cmd==='?bank'?'Wallet 50 · Bank 20':cmd==='?bag'?'Bag: secret item':'Welcome to town!'}};
      callbacks.get('message')({source:window,origin:'https://stumblechat.com',data:{dayzview:'res',id:d.id,res}});
    }};
  const sandbox=vm.createContext({window,crypto,Date:Clock,location:{origin:'https://stumblechat.com'},localStorage:{getItem:()=>'?'},
    setInterval:f=>(tick=f,1),clearInterval:()=>{},setTimeout,clearTimeout});
  const ws=window.wss=new WS();
  vm.runInContext(fsWire+'\n'+fs.readFileSync(require.resolve('../bot.js'),'utf8'),sandbox);
  ws.emit({stumble:'joined',self:{handle:1,username:'bot'},userlist:[{handle:2,username:'alice'},{handle:3,username:'guest'},{handle:4,username:'bob'}]});
  async function step(ms=0){now+=ms;await tick();await new Promise(setImmediate);await tick();}
  const emit=(text,handle=2,stumble='msg')=>ws.emit({stumble,handle,text,messageId:crypto.randomUUID()});
  await step();assert.equal(requests[0].op,'bot-start');assert.equal(requests[0].payload.operator,'bot');assert.equal(sent[0].stumble,'msg');assert.match(sent[0].text,/join or \?hustle to join/);
  // Native operator sends are untouched, and the bot never executes its own messages.
  assert.equal(window.WebSocket,WS);assert.equal(ws.send,WS.prototype.send);
  emit('hello room');emit('!othergame');emit('ordinary bot text',4);
  const observed=window.DZV_BOT.snapshot().analytics;assert.equal(observed.users[0].messages,1);assert.equal(observed.commands,1);assert.equal(observed.ignored,1);
  const beforeHost=sent.length;
  ws.send(JSON.stringify({stumble:'msg',text:'Welcome everyone'}));
  ws.send(JSON.stringify({stumble:'msg',text:'?help'}));
  assert.equal(sent.length,beforeHost+2);assert.equal(sent.at(-1).text,'?help');
  assert.ok(!requests.some(x=>x.payload.username==='bot'));

  emit('?help');await step(4000);assert.match(sent.at(-1).text,/secret full guide/);assert.equal(sent.at(-1).stumble,'pvtmsg');
  assert.equal(window.DZV_BOT.snapshot().privateReady,true);
  emit('?bank');await step(4000);
  assert.deepEqual(sent.at(-1),{stumble:'pvtmsg',handle:'2',text:'🎮 Wallet 50 · Bank 20'});
  emit('?hustle');await step(4000);assert.match(sent.at(-1).text,/@alice:.*Welcome to town/);
  emit('?look',4);await step(4000);assert.equal(sent.at(-1).stumble,'msg');assert.match(sent.at(-1).text,/@bob:.*Market/);
  emit('?help',2,'pvtmsg');await step(4000);assert.equal(sent.at(-1).stumble,'pvtmsg');
  await step(60000);
  emit('?shop',4);await step(4000);assert.match(sent.at(-1).text,/@bob:.*Goods/);assert.doesNotMatch(sent.at(-1).text,/\?more/);
  await step(4000);assert.match(sent.at(-1).text,/@bob:.*jacket/);
  emit('?look',2,'pvtmsg');await step(4000);assert.equal(sent.at(-1).stumble,'pvtmsg');assert.match(sent.at(-1).text,/Market/);
  emit('?bag');await step(4000);assert.equal(sent.at(-1).stumble,'pvtmsg');assert.match(sent.at(-1).text,/secret item/);
  // News toggle never changes direct replies or redirects scheduled news to PMs.
  const changeNews=(enabled)=>callbacks.get('message')({source:window,origin:'https://stumblechat.com',data:{dayzview:'bot-settings',value:{prefix:'?',acceptCommands:true,announce:false,publicNews:enabled,privateReplies:true}}});
  const count=sent.length;changeNews(false);
  news.push({room:true,text:'NPC arrested'},{room:false,to:['alice'],text:'Private automatic news'});
  await step(12000);assert.equal(sent.length,count);
  emit('?look',4);await step(4000);assert.equal(sent.at(-1).stumble,'msg');assert.match(sent.at(-1).text,/Market/);
  changeNews(true);news.push({room:true,text:'City alert'},{room:false,to:['alice'],text:'Private automatic news'});
  await step(60000);assert.ok(sent.some(x=>x.stumble==='msg'&&x.text.includes('City alert')));
  assert.ok(!sent.some(x=>/NPC arrested|Private automatic news/.test(x.text)));
  const validBefore=requests.filter(x=>x.op==='bot-command').length;
  ws.emit({stumble:'pvtmsg',fromHandle:'1',handle:'2',text:'?bank'});
  ws.emit({stumble:'pvtmsg',handle:'2',toHandle:'4',text:'?bank'});
  emit('ordinary private hello',4,'pvtmsg');
  emit('?me',1);emit('?me',3);await step(4000);
  assert.equal(requests.filter(x=>x.op==='bot-command').length,validBefore);

  assert.ok(!requests.some(x=>['guest','bot'].includes(x.payload.username)));
  assert.ok(!sent.some(x=>x.stumble==='msg'&&/Wallet|secret full guide|secret item/.test(x.text)));
  callbacks.get('message')({source:window,origin:'https://stumblechat.com',data:{dayzview:'bot-settings',value:{prefix:'?',acceptCommands:true,announce:false,publicNews:true,privateReplies:false}}});
  const prior=requests.length;emit('?bank');await step(4000);assert.equal(requests.slice(prior).find(x=>x.payload.text==='?bank').payload.publicOnly,true);
  emit('?hustle');await step(4000);assert.equal(requests.findLast(x=>x.payload.text==='?hustle').payload.publicOnly,true);
  emit('?look',4);await step(4000);assert.equal(sent.at(-1).stumble,'msg');assert.match(sent.at(-1).text,/@bob:.*Market/);
  assert.equal(window.DZV_BOT.snapshot().privateReady,false);
  window.DZV_BOT.destroy();
});

test('bot recovers a confirmed custom-view socket even without native globals',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
  let tick,listener;const requests=[];
  class WS {
    constructor(){this.readyState=1;this.bufferedAmount=0;}
    addEventListener(){}
    send(){}
  }
  const socket=new WS(),window={
    WebSocket:WS,DZVBotPolicy:P,__SUI_CTX:{roomSocket:socket,selfHandle:'1',users:new Map([['1',{handle:1,username:'host'}],['2',{handle:2,username:'alice'}]])},
    addEventListener(k,f){if(k==='message')listener=f;},removeEventListener(){},
    postMessage(d){
      if(d.dayzview==='bot-settings-request')listener({source:window,origin:'https://stumblechat.com',data:{dayzview:'bot-settings',value:{prefix:'$',hostMode:true,acceptCommands:true}}});
      if(d.dayzview==='req'){requests.push(d);listener({source:window,origin:'https://stumblechat.com',data:{dayzview:'res',id:d.id,res:{cursor:1}}});}
    }
  };
  const sandbox=vm.createContext({window,crypto,Date,console,location:{origin:'https://stumblechat.com'},localStorage:{getItem(){throw new Error('blocked');}},setInterval:f=>(tick=f,1),clearInterval(){},setTimeout,clearTimeout});
  vm.runInContext(fsWire+'\n'+fs.readFileSync(require.resolve('../bot.js'),'utf8'),sandbox);
  await tick();await new Promise(setImmediate);
  assert.equal(window.DZV_BOT.snapshot().connected,true);
  assert.equal(window.DZV_BOT.snapshot().signedIn,true);
  assert.equal(window.DZV_BOT.snapshot().socketState,1);
  assert.equal(requests[0].op,'bot-start');assert.equal(requests[0].payload.operator,'host');
  assert.equal(window.DZV_BOT_BOOT.phase,'attached');
  window.DZV_BOT.destroy();
});
test('bot initialization failure records a safe diagnostic instead of disappearing silently',()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const window={WebSocket:class {}};
  vm.runInNewContext(fsWire+'\n'+fs.readFileSync(require.resolve('../bot.js'),'utf8'),{window,console:{error(){}}});
  assert.equal(window.DZV_BOT,undefined);
  assert.equal(window.DZV_BOT_BOOT.phase,'failed');
  assert.match(window.DZV_BOT_BOOT.error,/policy did not load/);
});

test('random recruitment is bounded to 60–80 minutes and each city invite fits a single native message',()=>{
  assert.equal(P.reminderDelay(()=>0),60*60000);
  assert.ok(P.reminderDelay(()=>0.9999999)<=80*60000);
  assert.ok(P.reminderDelay(()=>0.5)>P.REMINDER_MIN);
  const variants=new Set();
  for(const r of [0,0.25,0.5,0.75]){
    for(const label of ['newsecretsociety','x'.repeat(64),'🌆'.repeat(40)]){
      for(const repeat of [false,true]){
        const raw=P.recruitment(label,repeat,true,()=>r);
        const messages=P.pages(raw,'!!!');
        assert.equal(messages.length,1);
        assert.ok(P.bytes(messages[0])<=P.LIMIT);
        assert.match(messages[0],/City of /);
        assert.match(messages[0],/!!!join/);
        assert.match(messages[0],/!!!help/);
        if(label==='newsecretsociety'&&repeat)variants.add(messages[0]);
      }
    }
  }
  assert.equal(variants.size,4);
});

test('city recruitment is public, persists across reloads, and stops while announcements or commands are paused',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
  const code=fsWire+'\n'+fs.readFileSync(require.resolve('../bot.js'),'utf8');
  let now=10_000_000;const sent=[];
  const shared=new Map([['dayzview.gamePrefix','?']]); // stale page value must not win
  const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,String(v))});
  class Clock extends Date{static now(){return now;}}
  function launch(){
    let tick,listener,config={prefix:'!',acceptCommands:true,announce:true,publicNews:true,privateReplies:true};
    class WS{
      constructor(){this.readyState=1;this.bufferedAmount=0;this.listeners={};}
      addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
      send(text){sent.push({at:now,...JSON.parse(text)});}
      emit(m){for(const f of this.listeners.message??[])f({data:JSON.stringify(m)});}
    }
    const window={WebSocket:WS,DZVBotPolicy:{...P,queue:()=>P.queue(()=>now),reminderDelay:()=>P.REMINDER_MIN,recruitment:(c,r,p)=>P.recruitment(c,r,p,()=>0.5)},
      addEventListener(k,f){if(k==='message')listener=f;},removeEventListener(){},
      postMessage(d){
        if(d.dayzview==='bot-settings-request')return settings(config);
        if(d.dayzview==='req')listener({source:window,origin:'https://stumblechat.com',data:{dayzview:'res',id:d.id,res:{cursor:0,city:'newsecretsociety',events:[]}}});
      }};
    function settings(next){config={...config,...next};listener({source:window,origin:'https://stumblechat.com',data:{dayzview:'bot-settings',value:config}});}
    const ws=window.wss=new WS();
    vm.runInNewContext(code,{window,crypto,Date:Clock,console,location:{origin:'https://stumblechat.com',pathname:'/room/newsecretsociety'},localStorage:storage(shared),sessionStorage:storage(new Map()),setInterval:f=>(tick=f,1),clearInterval(){},setTimeout,clearTimeout});
    ws.emit({stumble:'joined',self:{handle:1,username:'host'},userlist:[]});
    return {window,ws,settings,step:async(ms=0)=>{now+=ms;await tick();await new Promise(setImmediate);await tick();await new Promise(setImmediate);},destroy:()=>window.DZV_BOT.destroy()};
  }
  const first=launch();
  await first.step();
  assert.equal(sent.length,1);
  assert.equal(sent[0].stumble,'msg');assert.match(sent[0].text,/City of newsecretsociety/);
  assert.match(sent[0].text,/!join or !hustle to join/);assert.match(sent[0].text,/!help/);
  const next=Number(shared.get('dayzview.nextRecruitment:newsecretsociety'));
  assert.equal(next,now+P.REMINDER_MIN);
  first.destroy();
  now+=30*60000;
  const second=launch();
  await second.step();assert.equal(sent.length,1,'no repeat after reload or second tab');
  await second.step(30*60000-1);assert.equal(sent.length,1);
  await second.step(1);assert.equal(sent.length,2);
  assert.equal(sent[1].stumble,'msg');assert.match(sent[1].text,/City of newsecretsociety/);
  assert.match(sent[1].text,/!join/);assert.match(sent[1].text,/!help/);
  assert.notEqual(sent[1].text,sent[0].text);
  second.settings({announce:false});
  await second.step(85*60000);assert.equal(sent.length,2);
  second.settings({announce:true,acceptCommands:false});
  await second.step(60*60000);assert.equal(sent.length,2);
  second.settings({acceptCommands:true,prefix:'$'});
  await second.step();assert.equal(sent.length,3,'only one overdue reminder when resumed');
  assert.match(sent[2].text,/\$join/);assert.match(sent[2].text,/\$help/);assert.doesNotMatch(sent[2].text,/\?join|\?help/);
  await second.step(15000);assert.equal(sent.length,3);
  second.ws.emit({stumble:'error',text:'flood limit'});
  await second.step(90*60000);assert.equal(sent.length,3,'no reminders after platform flood warning');
  second.destroy();
});

test('extension settings bridge supplies saved prefix and republishes it when changed',async()=>{
  const vm=require('node:vm'),fs=require('node:fs');
  const messages=[];let change;
  const stored={prefix:'!!',botKey:'PRIVATE',botAnnounce:true};
  const chrome={storage:{local:{get:async keys=>Object.fromEntries(keys.map(k=>[k,stored[k]]))},onChanged:{addListener:f=>change=f}}};
  const window={addEventListener(){},postMessage:m=>messages.push(m)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../bridge-settings.js'),'utf8'),{window,chrome,location:{origin:'https://stumblechat.com'}});
  await new Promise(setImmediate);
  assert.equal(messages.at(-1).value.prefix,'!!');
  assert.ok(!JSON.stringify(messages).includes('PRIVATE'));
  stored.prefix='#';change({prefix:{newValue:'#'}},'local');await new Promise(setImmediate);
  assert.equal(messages.at(-1).value.prefix,'#');
  stored.prefix='bad';change({prefix:{newValue:'bad'}},'local');await new Promise(setImmediate);
  assert.equal(messages.at(-1).value.prefix,'?');
});

test('native operator can use a bound native send after switching from player mode, but cannot play commands',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
  const sent=[],requests=[];let tick,listener;
  class WS{
    constructor(){this.readyState=1;this.bufferedAmount=0;this.send=this.send.bind(this);}
    addEventListener(){}
    send(data){sent.push(JSON.parse(data));return 'native';}
  }
  const ws=new WS(),original=ws.send,proto=WS.prototype.send,origin='https://stumblechat.com',pathname='/room/alpha';
  const window={WebSocket:WS,DZVBotPolicy:P,__SUI_PRESERVED:{roomPath:pathname,socket:ws,selfHandle:'1',users:[['1',{handle:1,username:'host'}],['2',{handle:2,username:'alice'}]]},
    addEventListener(k,f){if(k==='message')listener=f;},removeEventListener(){},
    postMessage(d){
      if(d.dayzview==='bot-settings-request')listener({source:window,origin,data:{dayzview:'bot-settings',value:{prefix:'!',acceptCommands:true,announce:false,publicNews:false,privateReplies:true}}});
      if(d.dayzview==='req'){requests.push(d);listener({source:window,origin,data:{dayzview:'res',id:d.id,res:{cursor:0,events:[]}}});}
    }};
  vm.runInNewContext(fsWire+'\n'+fs.readFileSync(require.resolve('../bot.js'),'utf8'),{window,crypto,Date,console,location:{origin,pathname},localStorage:{getItem:()=>null},setInterval:f=>(tick=f,1),clearInterval(){},setTimeout,clearTimeout});
  await tick();await new Promise(setImmediate);
  assert.equal(window.DZV_BOT.snapshot().connected,true);
  assert.equal(window.WebSocket,WS);assert.equal(WS.prototype.send,proto);assert.equal(ws.send,original);
  assert.equal(ws.send(JSON.stringify({stumble:'msg',text:'normal host chat'})),'native');
  ws.send(JSON.stringify({stumble:'msg',text:'!bank'}));
  ws.send(JSON.stringify({stumble:'pvtmsg',handle:'2',text:'ordinary PM'}));
  assert.equal(ws.send,original);
  assert.deepEqual(sent,[{stumble:'msg',text:'normal host chat'},{stumble:'msg',text:'!bank'},{stumble:'pvtmsg',handle:'2',text:'ordinary PM'}]);
  assert.equal(window.DZV_BOT.snapshot().privateReady,true);
  assert.equal(requests.some(r=>r.op==='bot-command'),false);
  window.DZV_BOT.destroy();
  assert.equal(ws.send(JSON.stringify({stumble:'msg',text:'!bank'})),'native');
});

test('observer without native layout keeps transport untouched, ignores own commands, and honors site PM disable',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
  let now=100000,tick,listener;
  const sent=[],requests=[];
  class Clock extends Date{static now(){return now;}}
  class WS{
    constructor(){this.readyState=1;this.bufferedAmount=0;this.listeners={};}
    addEventListener(k,f){(this.listeners[k]??=[]).push(f);}
    removeEventListener(k,f){this.listeners[k]=(this.listeners[k]??[]).filter(x=>x!==f);}
    send(...args){sent.push(args);return 'native result';}
    emit(m){for(const f of this.listeners.message??[])f({data:JSON.stringify(m)});}
  }
  const ws=new WS(),unrelated=new WS(),nativeSend=WS.prototype.send,origin='https://stumblechat.com';
  const window={wss:ws,WebSocket:WS,DZVBotPolicy:{...P,queue:()=>P.queue(()=>now)},
    addEventListener(k,f){if(k==='message')listener=f;},removeEventListener(){},
    postMessage(d){if(d.dayzview==='bot-settings-request')listener({source:window,origin,data:{dayzview:'bot-settings',value:{prefix:'!',acceptCommands:true,announce:false,publicNews:false,privateReplies:true,hostMode:true}}});
      if(d.dayzview==='req'){requests.push(d);listener({source:window,origin,data:{dayzview:'res',id:d.id,res:{cursor:0,events:[]}}});}}};
  vm.runInNewContext(fsWire+'\n'+fs.readFileSync(require.resolve('../bot.js'),'utf8'),{window,crypto,Date:Clock,console,location:{origin,pathname:'/room/alpha'},localStorage:{getItem:()=>null},setInterval:f=>(tick=f,1),clearInterval(){},setTimeout,clearTimeout});
  ws.emit({stumble:'joined',self:{handle:1,username:'host'},userlist:[{handle:2,username:'alice'}]});
  await tick();await new Promise(setImmediate);
  assert.equal(window.WebSocket,WS);assert.equal(WS.prototype.send,nativeSend);assert.equal(ws.send,nativeSend);assert.equal(unrelated.send,nativeSend);
  const normal=JSON.stringify({stumble:'msg',text:'Hello'});
  assert.equal(ws.send(normal),'native result');assert.equal(sent.at(-1)[0],normal);
  ws.emit({stumble:'msg',handle:1,text:'!help'});
  await tick();assert.equal(requests.some(x=>x.op==='bot-command'),false);
  assert.equal(ws.send,nativeSend);
  assert.equal(ws.send(normal,'extra'),'native result');assert.deepEqual(sent.at(-1),[normal,'extra']);
  const pm=JSON.stringify({stumble:'pvtmsg',text:'hello',handle:'2'});
  assert.equal(ws.send(pm),'native result');assert.equal(sent.at(-1)[0],pm);
  assert.equal(window.DZV_BOT.snapshot().privateReady,true);
  window.StumbleChat={Chat:{Settings:{PrivateMessageEnabled:false}}};
  await tick();assert.equal(window.DZV_BOT.snapshot().privateReady,false);
  window.StumbleChat.Chat.Settings.PrivateMessageEnabled=true;
  await tick();assert.equal(window.DZV_BOT.snapshot().privateReady,true);
  window.DZV_BOT.destroy();assert.equal(ws.send,nativeSend);
});
