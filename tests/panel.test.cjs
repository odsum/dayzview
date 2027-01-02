// Minimal DOM + Chrome-API contract test for the actual sidepanel.js event wiring.
// Not a browser rendering test; no live server or extension installation needed.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
class Node{
  constructor(tag,id){this.tag=tag;this.id=id;this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.disabled=false;this.style={setProperty:(k,v)=>this.style[k]=v,removeProperty:k=>delete this.style[k]};this.classList={toggle:()=>{}};this.listeners={};}
  append(...kids){this.children.push(...kids);}
  replaceChildren(...kids){this.children=kids;}
  setAttribute(k,v){this.attrs[k]=v;}
  querySelector(tag){return this.children.find(n=>n?.tag===tag);}
  get text(){return (this.textContent??'')+this.children.map(n=>typeof n==='string'?n:n?.text??'').join('');}
  closest(tag){return this.tag===tag?this:null;}
  addEventListener(name,fn){this.listeners[name]=fn;}
}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
test('side panel reads server district, renders live market art and preserves district after item purchase',async()=>{
  const head=new Node('header','hud'),where=new Node('h1','where'),city=new Node('span','city'),status=new Node('p','status'),security=new Node('div','security'),map=new Node('div','map');
  security.append(new Node('b'));const playerSummary=new Node('div','player-summary');const atlas=new Node('div','travel-atlas');atlas.hidden=true;atlas.append(map);head.append(where,city,status,security,playerSummary,atlas);
  const focus=new Node('div','focus'),focusArt=new Node('div','focus-art'),focusName=new Node('b','focus-name');focus.append(focusArt,focusName);
  const main=new Node('main'),nav=new Node('nav'),reply=new Node('div','reply'),body=new Node('body');
  const roomStatus=new Node('section','room-status'),gameSetup=new Node('section','game-setup'),gameServer=new Node('input','game-server'),setupState=new Node('p','game-setup-state'),connectionHeader=new Node('header','connection-header');const setupForm=new Node('form','game-setup-form'),setupButton=new Node('button'),setupFeedback=new Node('p','game-setup-status');setupForm.append(gameServer,setupButton,setupFeedback);gameSetup.append(setupForm,setupState);
  body.append(head,focus,main,nav,reply,roomStatus,gameSetup,connectionHeader);
  const descendants=n=>[n,...(n.children??[]).filter(x=>typeof x==='object').flatMap(descendants)];
  const listeners={};
  const document={body,createElement:tag=>new Node(tag),getElementById:id=>descendants(body).find(n=>n.id===id),
    querySelector:sel=>descendants(body).find(n=>n.tag===sel),
    querySelectorAll:sel=>sel==='nav button'?nav.children:descendants(body).filter(n=>n.dataset.cmd),
    addEventListener:(k,f)=>listeners[k]=f};
  const at=Date.now(),seat={username:'player',room:'alpha',city:'Port Vale',url:'https://engine.example/v1/rooms/alpha',enteredAt:at-100,district:{slug:'market',name:'Little Italy'}};
  let logs=[{text:'?look',reply:'📍 Little Italy\n🏪 Sal’s Bodega\n👥 Mama Rosalia, Officer Kline, Sal the Clerk',ok:true,action:'city.look',visual:{district:seat.district},at}];
  let storageHook,botEnabled=false,serverCatalog,marketState={},newsEvents=[],activeUrl='https://stumblechat.com/room/alpha',serverUrl='https://engine.example',apiCalls=0,grants=[],healthCalls=[];const commands=[];
  const chrome={storage:{local:{get:async()=>({enabled:true,serverUrl,botEnabled}),set:async update=>{if(update.serverUrl!==undefined)serverUrl=update.serverUrl;}},session:{get:async()=>({'tab:1':seat,'log:1':logs})},onChanged:{addListener:f=>storageHook=f}},
    permissions:{request:async x=>{grants.push(x);return true;}},tabs:{query:async()=>[{id:1,url:activeUrl}],onActivated:{addListener(){}},onUpdated:{addListener(){}}},
    runtime:{sendMessage:async({op,payload})=>{apiCalls++;if(op==='events'){const events=newsEvents;newsEvents=[];return{events,cursor:events.at(-1)?.id??0};}
      if(op==='profile-avatar'){assert.equal(payload.tabId,1);assert.equal(payload.username,'player');assert.equal(payload.size,'large');return{data:'data:image/webp;base64,UklGRg=='};}
      if(op==='catalog')return {catalog:serverCatalog};
      if(op==='player-summary')return {profile:{name:'Game Name',reputation:25,level:4,experience:360,nextLevelAt:800,bank:1234},updatedAt:Date.now(),
        home:{home:{name:'Market Loft',district:'market',districtName:'Little Italy',here:true,vault:200,security:{alarm:false,alarmCost:120,patrolCost:100,patrolSeconds:1800,patrolUntil:null}},bag:[{key:'coffee',name:'Double Espresso',quantity:1}],gear:{items:[]},incidents:[]},...marketState};
      const text=payload.text;commands.push(text);let visual,action,reply;
      if(text==='?shop'){action='shop.list';visual={goods:[{key:'coffee',name:'Server Espresso',shop:'Sal’s Bodega',shopKey:'grocery',price:19,stock:3}]};reply='🛒 For sale here\n☕ Server Espresso (coffee) · 💵 19 · 3 left · Sal’s Bodega';}
      else if(text==='?buy coffee'){action='shop.buy';visual={primary:{kind:'item',key:'coffee'}};reply='🛍️ Bought 1× Server Espresso for 19';}
      else if(text==='?go docks'){action='city.travel';seat.district={slug:'docks',name:'The Docks'};visual={district:seat.district};reply='🚶 You arrived at The Docks';}
      else{action='city.look';visual={district:seat.district};reply='📍 '+seat.district.name;}
      logs.unshift({text,action,visual,reply,ok:true,silent:payload.notify===false,at:Math.max(Date.now(),logs[0].at+1)});storageHook({},'session');return{reply:{text:reply,action,visual,ok:true}};
    }}};
  const win={};const sandbox=vm.createContext({window:win,document,chrome,crypto:require('node:crypto').webcrypto,URL,AbortSignal,fetch:async url=>{healthCalls.push(url);return{ok:true,json:async()=>({ok:true})};},location:{protocol:'chrome-extension:',href:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/sidepanel.html'},console,setTimeout,clearTimeout,setInterval:()=>0});
  for(const file of ['command-prefix.js','data.js','visuals.js','cardstub.js','game.js'])vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),sandbox);
  serverCatalog={...win.DZV,JOBS:win.DZV.JOBS.map(j=>j.key==='dj'?{...j,title:'Live DJ',pay:999}:j)};
  win.__SUI_CTX.icon=()=>new Node('svg');
  vm.runInContext(fs.readFileSync(path.join(root,'sidepanel.js'),'utf8'),sandbox);
  await pause(180);
  assert.equal(where.textContent,'Little Italy');
  assert.match(head.style['--district-art'],/districts\/market.webp/);
  assert.equal(status.hidden,true);assert.equal(playerSummary.hidden,false);
  assert.match(playerSummary.text,/Level4Experience360\/800Bank\$1,234/);
  assert.doesNotMatch(playerSummary.text,/wallet|health|job|crew/i);
  const toggle=descendants(playerSummary).find(n=>n.className==='travel-toggle');
  assert.equal(atlas.hidden,true);toggle.onclick();assert.equal(atlas.hidden,false);toggle.onclick();assert.equal(atlas.hidden,true);
  assert.ok(nav.children.every(n=>n.attrs['aria-label']&&n.children.every(x=>x.tag==='svg')));

  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Jobs')});
  assert.match(main.text,/Live DJ/);assert.match(main.text,/\$999/);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Market')});
  const button=cmd=>descendants(body).find(n=>n.dataset.cmd===cmd);
  await listeners.click({target:button('shop')});await pause(160);
  assert.ok(main.text.includes('Server Espresso'));assert.ok(main.text.includes('$19'));assert.ok(main.text.includes('3 in stock'));
  assert.doesNotMatch(main.text,/Street Market/);
  assert.ok(descendants(main).some(n=>n.src?.endsWith('items/coffee.webp')));
  await listeners.click({target:button('buy coffee')});await pause(160);
  assert.ok(reply.text.includes('Server Espresso'));assert.equal(focusName.textContent,'Double Espresso');assert.equal(where.textContent,'Little Italy');
  await listeners.click({target:button('go docks')});await pause(160);
  assert.equal(where.textContent,'The Docks');assert.match(head.style['--district-art'],/districts\/docks.webp/);
  assert.deepEqual(commands,['?hustle','?shop','?buy coffee','?shop','?go docks','?shop']);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Home')});await pause(160);
  assert.match(main.text,/HOUSE VAULT/);assert.match(main.text,/Basic alarm/);assert.match(main.text,/Police detail/);
  assert.ok(button('home alarm'));assert.ok(button('home police'));assert.ok(button('vault deposit 50'));
  marketState.home={home:{id:1,name:'Market Loft',district:'market',districtName:'Little Italy',here:true,vault:200,valuables:[],capacity:12},
    garage:{owned:[{code:7,key:'city-sport',name:'Owned Roadster',property:'Market Loft'}],catalog:[{key:'city-compact',name:'Unowned Commuter',price:500,level:1,security:1,stock:2}],shop:{name:'Motor Row',district:'docks'}},
    bag:[],gear:{items:[]},incidents:[],vaults:[]};
  storageHook({},'session');await pause(180);
  const garage=descendants(main).find(n=>n.dataset.section==='Home:Garage');
  assert.ok(garage);assert.match(garage.text,/Owned Roadster/);assert.ok(button('car park 7'));assert.ok(button('car sell 7'));
  assert.doesNotMatch(garage.text,/Motor Row|Unowned Commuter|Buy/);
  marketState.home={...marketState.home,garage:{...marketState.home.garage,owned:[]}};storageHook({},'session');await pause(180);
  const emptyGarage=descendants(main).find(n=>n.dataset.section==='Home:Garage');
  assert.match(emptyGarage.text,/Garage · 0/);assert.equal(emptyGarage.children[1].children.length,0);
  marketState.home={home:{id:1,name:'Market Loft',district:'market',districtName:'Little Italy',here:false,vault:200,valuables:[],capacity:12},carrier:{used:0,capacity:1},gear:{items:[]},incidents:[],vaults:[
    {code:1,name:'Market Loft',district:'market',here:false,home:true,used:0,capacity:12,items:[]},
    {code:2,name:'Harbour Storage Unit',district:'docks',here:true,home:false,used:1,capacity:12,items:[{key:'bat',name:'Louisville Slugger',code:5,slot:'weapon',quantity:1,condition:74}]}]};
  storageHook({},'session');await pause(180);
  assert.match(main.text,/Property storage · 1\/24/);assert.match(main.text,/Harbour Storage Unit · 1\/12/);
  assert.ok(button('equip 5'));assert.ok(button('vault take 5'));

  // Live board, group purchase and registered avatar stay within their intended tabs.
  marketState={market:{here:true,listings:[{code:21,key:'coffee',name:'Double Espresso',quantity:2,price:20,condition:100,seller:'Ricky',mine:false},{code:22,key:'coffee',name:'Double Espresso',quantity:1,price:20,condition:80,seller:'Other',mine:false},{code:23,key:'jacket',name:'Kevlar Trench',quantity:1,price:100,condition:70,upgrade:'lining',seller:'player',mine:true}]},availability:{district:'downtown',inventory:[{key:'coffee',name:'Double Espresso',quantity:3,condition:100,code:1},{key:'jacket',name:'Kevlar Trench',quantity:1,condition:70,saleCode:23,code:10}]},roomAvatars:{ricky_account:{avatar:1,online:true}},people:[{name:'Ricky',username:'ricky_account',npc:false,level:3},{name:'Offline',username:'offline_account',npc:false,level:3},{name:'Game Name',username:'player',self:true,npc:false,level:4}]};
  seat.district={slug:'downtown',name:'Downtown'};storageHook({},'session');await pause(180);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Market')});
  assert.match(main.text,/Street Market/);assert.match(main.text,/2 sellers/);assert.match(main.text,/70% condition · lining/);
  assert.ok(button('market take coffee 20'));assert.ok(button('market buy 21'));assert.ok(button('market cancel 23'));
  assert.ok(descendants(main).some(n=>n.src?.endsWith('businesses/street-market.webp')));
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='You')});
  assert.match(main.text,/Attack/);assert.match(main.text,/Defence/);assert.match(main.text,/ReputationRespected/);assert.ok(descendants(main).some(n=>n.src==='https://stumblechat.com/profile/player/cached/large_avatar.webp'));assert.match(main.text,/Inventory/);assert.ok(button('pawn 1'));
  const profileAccordion=descendants(main).find(n=>n.dataset.section==='You:Profile');assert.ok(profileAccordion.open);profileAccordion.open=false;profileAccordion.ontoggle();
  const inventoryAccordion=descendants(main).find(n=>n.dataset.section==='You:Inventory');
  assert.ok(inventoryAccordion.open);inventoryAccordion.open=false;inventoryAccordion.ontoggle();
  const bankAccordion=descendants(main).find(n=>n.dataset.section==='You:Bank');
  assert.equal(bankAccordion.open,false);bankAccordion.open=true;bankAccordion.ontoggle();
  const selfAvatar=descendants(main).find(n=>n.src==='https://stumblechat.com/profile/player/cached/large_avatar.webp');
  await selfAvatar.onerror();assert.match(selfAvatar.src,/^data:image\/webp/);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Home')});
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='You')});
  assert.equal(descendants(main).find(n=>n.dataset.section==='You:Inventory').open,false);
  assert.equal(descendants(main).find(n=>n.dataset.section==='You:Profile').open,false);
  assert.equal(descendants(main).find(n=>n.dataset.section==='You:Bank').open,true);
  assert.ok(descendants(main).some(n=>n.src==='data:image/webp;base64,UklGRg=='));
  const price=descendants(main).find(n=>n.attrs['aria-label']==='Asking price for Double Espresso'),qty=descendants(main).find(n=>n.attrs['aria-label']==='Quantity for Double Espresso');
  price.value='420.22';qty.value='2';price.oninput();assert.ok(button('sell 1 420 2'));
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='People')});
  assert.ok(descendants(main).some(n=>n.src==='https://stumblechat.com/profile/ricky_account/cached/large_avatar.webp'));assert.ok(descendants(main).some(n=>n.src==='https://stumblechat.com/profile/offline_account/cached/large_avatar.webp'));assert.ok(descendants(main).some(n=>n.src==='data:image/webp;base64,UklGRg=='));
  marketState.home={home:null,incidents:[],alerts:[{type:'crime.mugged',text:'You were robbed of 30 credits.',at},{type:'home.raid.alert',text:'Your vault was targeted.',at}]};storageHook({},'session');await pause(180);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Home')});assert.match(main.text,/Pinned personal alerts/);assert.match(main.text,/You were robbed of 30 credits/);assert.match(main.text,/Your vault was targeted/);assert.match(main.text,/You do not have a home base yet/);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Alerts')});
  assert.match(main.text,/Your activity/);assert.match(main.text,/You were robbed of 30 credits/);assert.match(main.text,/Server Espresso/);
  const activity=descendants(main).find(n=>n.dataset.section==='Alerts:Activity');assert.ok(activity.open);activity.open=false;activity.ontoggle();
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Streets')});
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Alerts')});assert.equal(descendants(main).find(n=>n.dataset.section==='Alerts:Activity').open,false);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='Streets')});
  assert.ok(!descendants(main).some(n=>n.src?.includes('/profile/ricky_account/')));
  const npc=win.DZV.NPCS[0];
  newsEvents=[
    {id:1,type:'city.life',text:'A community event at the market',at},
    {id:2,type:'npc.economy',text:npc.name+' is building a business',at},
    {id:3,type:'police.arrest',text:'Police made an arrest',at},
    {id:4,type:'npc.economy',private:true,text:'Private transaction should not appear',at}
  ];
  storageHook({},'session');await pause(180);
  await listeners.click({target:nav.children.find(n=>n.dataset.tab==='News')});
  const portrait=descendants(document.getElementById('summary')).find(n=>n.className==='news-story news-portrait');
  assert.ok(portrait);assert.match(portrait.text,/building a business/);
  assert.ok(descendants(portrait).some(n=>n.src?.includes('/npcs/')));
  assert.ok(descendants(document.getElementById('news')).some(n=>n.className==='news-story news-district'));
  assert.match(document.getElementById('police').text,/Police made an arrest/);
  assert.doesNotMatch(main.text,/Private transaction/);
  const callsBefore=apiCalls;
  activeUrl='https://example.com';storageHook({},'session');await pause(150);
  assert.equal(roomStatus.hidden,false);assert.equal(gameSetup.hidden,true);assert.equal(connectionHeader.hidden,false);assert.equal(apiCalls,callsBefore);assert.equal(body.dataset.room,'false');
  serverUrl='';storageHook({serverUrl:{newValue:''}},'local');await pause(150);
  assert.equal(gameSetup.hidden,true);assert.equal(gameServer.value,'');
  activeUrl='https://stumblechat.com/room/alpha';storageHook({},'session');await pause(150);
  assert.equal(roomStatus.hidden,true);assert.equal(gameSetup.hidden,false);assert.equal(gameServer.value,'');assert.equal(apiCalls,callsBefore);
  gameServer.value='https://engine.example';
  await setupForm.listeners.submit({preventDefault(){},target:setupForm});await pause(150);
  assert.equal(serverUrl,'https://engine.example');assert.equal(healthCalls[0],'https://engine.example/v1/health');assert.equal(grants[0].origins[0],'https://engine.example/*');assert.equal(gameSetup.hidden,true);
  botEnabled=true;storageHook({botEnabled:{newValue:true}},'local');await pause(150);
  assert.equal(playerSummary.hidden,true);assert.equal(playerSummary.text,'');
});
