const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=require('../mode.js');
test('valid bot configuration affects only the exact room; off restores player mode; incomplete bot config remains observer',()=>{
  const cfg={enabled:true,customUI:true,botEnabled:true,botRoom:'alpha',botKey:'a'.repeat(32),serverUrl:'https://engine.example'};
  assert.equal(M.forRoom(cfg,'alpha'),'bot-full');
  assert.equal(M.forRoom(cfg,'alphabet'),'observer');
  assert.equal(M.forRoom({...cfg,botKey:''},'alpha'),'observer');
  assert.equal(M.playerAllowed(cfg),false);
  assert.equal(M.forRoom({...cfg,customUI:false},'alpha'),'bot');
  assert.equal(M.forRoom({...cfg,customUI:false},'alphabet'),'native');
  assert.equal(M.forRoom({...cfg,botEnabled:false,customUI:false},'alpha'),'lite');
  assert.equal(M.forRoom({...cfg,enabled:false},'alpha'),'off');
  assert.equal(M.roomOf('https://stumblechat.com/room/alpha?x=1'),'alpha');
  assert.equal(M.roomOf('https://stumblechat.com/room/%ZZ'),null);
});
test('actual service worker registers scoped bot scripts, restores full/lite modes and keeps other rooms in observer mode',async()=>{
  let cfg={enabled:true,customUI:true,botEnabled:false,botRoom:'alpha',botKey:'k'.repeat(32),serverUrl:'https://engine.example'};
  let registered=[],message,listener,tabUpdated;const activated=[];
  const modes=new Map([[1,'full'],[2,'full']]);
  const tabs=[{id:1,url:'https://stumblechat.com/room/alpha'},{id:2,url:'https://stumblechat.com/room/alphabet'}];
  const chrome={
    storage:{local:{get:async k=>({...(Array.isArray(k)?{}:k),...cfg}),set:async v=>Object.assign(cfg,v)},onChanged:{addListener:f=>{listener=f}}},
    action:{setBadgeText:async()=>{},setBadgeBackgroundColor:async()=>{}},
    runtime:{id:'extension',getURL:f=>'chrome-extension://extension/'+f,onInstalled:{addListener(){}},onStartup:{addListener(){}},onMessage:{addListener:f=>message=f}},
    tabs:{query:async()=>tabs,get:async id=>tabs.find(t=>t.id===id),onUpdated:{addListener:f=>tabUpdated=f}},
    scripting:{
      getRegisteredContentScripts:async()=>registered,
      unregisterContentScripts:async({ids})=>{registered=registered.filter(x=>!ids.includes(x.id));},
      registerContentScripts:async scripts=>{registered.push(...scripts);},
      executeScript:async({target,func,args,files})=>{
        if(func&&!args)return [{result:modes.get(target.tabId)}];
        if(func){const next=args[0],current=modes.get(target.tabId);if(current!==next)modes.set(target.tabId,'off');return [{result:current}];}
        if(files[0]!=='bridge.js'){const mode=files.includes('bot.js')?(files.includes('main.js')?'bot-full':'bot'):files.includes('observer-mode.js')?'observer':files.includes('lite.js')?'lite':'full';modes.set(target.tabId,mode);activated.push([target.tabId,mode]);}
        return [];
      }
    }
  };
  const context=vm.createContext({chrome,console,modeOf:id=>modes.get(id),importScripts:(...files)=>{
    for(const file of files){if(file==='mode.js')vm.runInContext(fs.readFileSync(require.resolve('../mode.js'),'utf8'),context);else vm.runInContext('const roomOf=DZVMode.roomOf;async function engineRequest(){return {}};async function botRequest(){return {}};async function reconcileRole(){};async function operatorDashboard(){return {}};const operatorPage=(sender,files)=>sender.id===chrome.runtime.id&&files.some(f=>sender.url===chrome.runtime.getURL(f));async function inspectRoomTransport(tab){return {tabFound:true,connected:false,missing:!modeOf(tab.id).startsWith("bot"),status:modeOf(tab.id),signedIn:false}}',context);}
  }});
  vm.runInContext(fs.readFileSync(require.resolve('../background.js'),'utf8'),context);
  const sync=()=>new Promise(resolve=>message({op:'sync-mode'},{id:'extension'},resolve));
  assert.equal((await sync()).ok,true);
  assert.deepEqual([...registered.map(s=>s.id)].sort(),['dayzview-bridge','dayzview-page','dayzview-room-session']);
  const player=registered.find(s=>s.id==='dayzview-page');
  assert.ok(player.js.indexOf('room-rpc.js')<player.js.indexOf('play.js'));
  cfg.botEnabled=true;assert.equal((await sync()).ok,true);
  const bot=registered.find(s=>s.id==='dayzview-bot'),normal=registered.find(s=>s.id==='dayzview-page');
  assert.ok(bot);assert.deepEqual(Array.from(normal.excludeMatches),Array.from(bot.matches));
  assert.ok(bot.js.includes('main.js')&&!bot.js.includes('play.js')&&!bot.js.includes('room-rpc.js'));
  assert.ok(!normal.js.includes('room-rpc.js'));
  assert.ok(normal.js.includes('observer-mode.js')&&!normal.js.includes('play.js'));
  assert.equal(modes.get(1),'bot-full');assert.equal(modes.get(2),'observer');
  // A document whose literal URL missed the exact dynamic match is initially
  // observer-only. The onUpdated listener must repair it without a toggle.
  tabs[0].url='https://stumblechat.com/room/ALPHA';
  modes.set(1,'observer');
  tabUpdated(1,{status:'complete'},tabs[0]);
  await new Promise(setImmediate);
  assert.equal(modes.get(1),'bot-full');
  assert.equal(modes.get(2),'observer');
  // Encoded canonical slugs also recover. Unrelated rooms stay observers.
  tabs[0].url='https://stumblechat.com/room/%61lpha';
  modes.set(1,'observer');
  tabUpdated(1,{url:tabs[0].url},{...tabs[0],status:'complete'});
  await new Promise(setImmediate);
  assert.equal(modes.get(1),'bot-full');
  assert.equal(modes.get(2),'observer');
  // Reloading a correctly attached room must not start a duplicate bot.
  const activationCount=activated.length;
  tabUpdated(1,{status:'complete'},tabs[0]);
  await new Promise(setImmediate);
  assert.equal(activated.length,activationCount);
  // Direct extension dashboard tab is trusted; a room content script is not.
  modes.set(1,'observer');
  const repair=sender=>new Promise(resolve=>message({op:'operator-repair'},sender,resolve));
  assert.equal((await repair({id:'extension',tab:{id:1},url:tabs[0].url})).error,'Operator dashboard only');
  assert.equal(modes.get(1),'observer');
  const repaired=await repair({id:'extension',tab:{id:99},url:'chrome-extension://extension/operator.html',frameId:0});
  assert.equal(repaired.room,'alpha');assert.equal(repaired.transport.missing,false);
  assert.equal(modes.get(1),'bot-full');assert.equal(modes.get(2),'observer');
  cfg.botRoom='other';
  assert.match((await repair({id:'extension',url:'chrome-extension://extension/operator.html'})).error,/not open/);
  cfg.botRoom='alpha';
  cfg.botEnabled=false;assert.equal((await sync()).ok,true);
  assert.equal(modes.get(1),'full');assert.equal(modes.get(2),'full');assert.ok(!registered.some(s=>s.id==='dayzview-bot'));
  cfg.customUI=false;await sync();assert.equal(modes.get(1),'lite');assert.equal(modes.get(2),'lite');
  const lite=registered.find(s=>s.id==='dayzview-lite');
  assert.ok(lite.js.indexOf('room-rpc.js')<lite.js.indexOf('lite.js'));
  cfg.enabled=false;await sync();assert.equal(registered.length,0);assert.equal(modes.get(1),'off');
  cfg.enabled=true;cfg.customUI=true;await sync();assert.equal(modes.get(1),'full');
});
test('popup bot toggle immediately saves setting, turns off without credentials and preserves saved key',async()=>{
  const cfg={botEnabled:true,botRoom:'alpha',botKey:'k'.repeat(32),serverUrl:'https://engine.example'};
  const elements=new Map();
  for(const id of ['bot-enabled','bot-room','bot-key','bot-status','bot-form','bot-reload']){
    elements.set(id,{value:'',checked:false,addEventListener(k,fn){this[k]=fn;}});
  }
  const chrome={storage:{local:{get:async()=>({...cfg}),set:async v=>Object.assign(cfg,v)}},runtime:{sendMessage:async()=>({ok:true})},
    tabs:{query:async()=>[{id:1,url:'https://stumblechat.com/room/alpha'}]},scripting:{executeScript:async()=>[{result:'Bot active'}]}};
  const context=vm.createContext({chrome,DZVMode:M,document:{getElementById:id=>elements.get(id)},setInterval:()=>{},console});
  await vm.runInContext(fs.readFileSync(require.resolve('../popup-bot.js'),'utf8'),context);
  const toggle=elements.get('bot-enabled');
  toggle.checked=false;toggle.change();await new Promise(setImmediate);
  assert.equal(cfg.botEnabled,false);assert.equal(cfg.botKey,'k'.repeat(32));
  toggle.checked=true;toggle.change();await new Promise(setImmediate);
  assert.equal(cfg.botEnabled,true);
  cfg.serverUrl='';toggle.checked=false;toggle.change();await new Promise(setImmediate);
  assert.equal(cfg.botEnabled,false);
});
test('popup identifies observer-only configured room and attempts repair just once while bot remains missing',async()=>{
  const cfg={botEnabled:true,botRoom:'alpha',botKey:'k'.repeat(32),serverUrl:'https://engine.example'};
  const elements=new Map();
  for(const id of ['bot-enabled','bot-room','bot-key','bot-status','bot-form','bot-reload','bot-verify']){
    elements.set(id,{value:'',checked:false,addEventListener(){}});
  }
  let repairCount=0,poll;
  const chrome={
    storage:{local:{get:async()=>({...cfg})}},
    runtime:{sendMessage:async m=>{if(m.op==='sync-mode'){repairCount++;return {ok:true};}return {authenticated:true,room:'alpha'};}},
    tabs:{query:async()=>[{id:1,url:'https://stumblechat.com/room/ALPHA'}]},
    scripting:{executeScript:async()=>[{result:{observer:true,customView:true,status:null}}]}
  };
  const context=vm.createContext({chrome,DZVMode:M,document:{getElementById:id=>elements.get(id)},setInterval:f=>{poll=f},console});
  await vm.runInContext(fs.readFileSync(require.resolve('../popup-bot.js'),'utf8'),context);
  await new Promise(setImmediate);
  assert.equal(repairCount,1);
  poll();await new Promise(setImmediate);poll();await new Promise(setImmediate);
  assert.equal(repairCount,1);
  assert.match(elements.get('bot-status').textContent,/Observer view only.*bot not attached/);
});
test('master toggle remains bound if room inspection fails; off setting is persisted and actual state reflected',async()=>{
  const elements=Object.fromEntries(['version','enabled','custom','prefix','panel','status','location','hero'].map(id=>[id,{textContent:'v.%ver%',checked:false,value:'',dataset:{},lastElementChild:{},firstChild:{},addEventListener(k,f){this[k]=f;}}]));
  const cfg={enabled:true,customUI:false,prefix:'!',serverUrl:''};let fail=true,running=true;const sync=[];
  const chrome={runtime:{getManifest:()=>({version:'0.17.12'}),sendMessage:async m=>{sync.push(m.op);return {ok:true};}},storage:{local:{get:async defaults=>({...defaults,...cfg}),set:async v=>Object.assign(cfg,v)},session:{get:async()=>({})},onChanged:{addListener(){}}},
    tabs:{query:async()=>{if(fail)throw Error('no access');return [{id:1,url:'https://stumblechat.com/room/alpha'}];}},scripting:{executeScript:async()=>[{result:{running}}]}};
  const context=vm.createContext({document:{getElementById:id=>elements[id]},chrome,window:{DZVArt:{scene(){}}},console});
  vm.runInContext(fs.readFileSync(require.resolve('../popup.js'),'utf8'),context);await new Promise(setImmediate);
  assert.equal(typeof elements.enabled.change,'function');
  fail=false;elements.enabled.checked=false;await elements.enabled.change();
  assert.equal(cfg.enabled,false);assert.deepEqual(sync,['sync-mode']);assert.match(elements.status.lastElementChild.textContent,/scripts remain/);
  running=false;await elements.enabled.change();assert.equal(elements.status.lastElementChild.textContent,'Off in this room.');
});
test('switching away from a legacy or custom transport needs a clean document before native scripts are injected',async()=>{
  const cfg={enabled:true,customUI:false,botEnabled:false,botRoom:'alpha',botKey:'',serverUrl:'https://engine.example'};
  const tab={id:1,url:'https://stumblechat.com/room/alpha',status:'complete'};
  let page={},registered=[],injections=[];
  const chrome={
    storage:{local:{get:async defaults=>({...defaults,...cfg})},onChanged:{addListener(){}}},
    action:{setBadgeText:async()=>{},setBadgeBackgroundColor:async()=>{}},
    runtime:{id:'ext',getURL:p=>'chrome-extension://ext/'+p,onInstalled:{addListener(){}},onStartup:{addListener(){}},onMessage:{addListener(){}}},
    tabs:{query:async()=>[],onUpdated:{addListener(){}}},
    scripting:{getRegisteredContentScripts:async()=>registered,registerContentScripts:async s=>{registered=s;},unregisterContentScripts:async()=>{registered=[];},
      executeScript:async({func,args,files})=>{
        if(func){const result=vm.runInNewContext('('+func.toString()+')(...args)',{window:page,args:args??[]});return [{result,documentId:'one'}];}
        injections.push(files);if(files.includes('lite.js'))page.DZV_LITE={transport:'native-composer-v4',destroy(){delete page.DZV_LITE;}};
        return [];
      }}
  };
  const context=vm.createContext({chrome,console,importScripts:(...files)=>{
    for(const f of files)vm.runInContext(f==='mode.js'?fs.readFileSync(require.resolve('../mode.js'),'utf8'):'const roomOf=DZVMode.roomOf;async function reconcileRole(){};',context);
  }});
  vm.runInContext(fs.readFileSync(require.resolve('../background.js'),'utf8'),context);
  page.SUI={destroy(){delete page.SUI;}};
  await assert.rejects(context.applyToRoom(tab,cfg),/Reload current room/);
  assert.equal(page.SUI,undefined);assert.equal(page.DZV_NEEDS_NATIVE_RELOAD,true);assert.equal(injections.length,0);
  await assert.rejects(context.applyToRoom(tab,cfg),/Reload current room/);assert.equal(injections.length,0);
  page={}; // Chrome reload: a fresh document, no retained references.
  await context.applyToRoom(tab,cfg);assert.equal(page.DZV_LITE.transport,'native-composer-v4');
  assert.ok(injections.some(x=>x.includes('native-composer.js')));
});

test('sidebar refresh labels the installed build and requests a room reload only for a stale or overlapping layout',async()=>{
 const elements=Object.fromEntries(['version','enabled','custom','prefix','panel','status','location','hero'].map(id=>[id,{textContent:'v.%ver%',checked:false,value:'',dataset:{},lastElementChild:{},firstChild:{},addEventListener(k,f){this[k]=f;}}]));
 let result={running:true,customView:true,layout:null};
 const chrome={runtime:{getManifest:()=>({version:'0.17.29',version_name:'0.17.29 (rail layout)'})},
   storage:{local:{get:async defaults=>({...defaults,enabled:true,customUI:true,prefix:'!'}),set:async()=>{}},session:{get:async()=>({})},onChanged:{addListener(){}}},
   tabs:{query:async()=>[{id:1,url:'https://stumblechat.com/room/alpha'}]},scripting:{executeScript:async()=>[{result}]}};
 const context=vm.createContext({document:{getElementById:id=>elements[id]},chrome,window:{DZVArt:{scene(){}}},console});
 vm.runInContext(fs.readFileSync(require.resolve('../popup.js'),'utf8'),context);
 await new Promise(setImmediate);
 assert.match(elements.version.textContent,/0\.17\.29 \(rail layout\)/);
 assert.match(elements.status.lastElementChild.textContent,/Older room layout detected/);
 result.layout={revision:'sidebar-rail-5px-v3',gutter:5,active:true};
 await vm.runInContext('refreshStatus()',context);
 assert.equal(elements.status.lastElementChild.textContent,'Running in this room.');
 result.layout.overlap=true;
 await vm.runInContext('refreshStatus()',context);
 assert.match(elements.status.lastElementChild.textContent,/Room layout mismatch/);
 result.layout.overlap=false;
 result.layout.gutter=-10;
 await vm.runInContext('refreshStatus()',context);
 assert.match(elements.status.lastElementChild.textContent,/Room layout mismatch/);
 result={running:true,customView:false,layout:null};
 await vm.runInContext('refreshStatus()',context);
 assert.equal(elements.status.lastElementChild.textContent,'Running in this room.');
});
