const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
class Node{
  constructor(){this.children=[];this.dataset={};this.listeners={};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(k,f){this.listeners[k]=f;}
  get text(){return (this.textContent||'')+this.children.map(n=>n.text).join('');}
  setAttribute(k,v){this[k]=v;}
}
test('operator panel only requests read-only dashboard, renders safe fields, and can stop hosting',async()=>{
  const ids=[...read('operator.html').matchAll(/id="([^"]+)"/g)].map(m=>m[1]);
  const nodes=Object.fromEntries(ids.map(id=>[id,new Node()]));
  let cfg={botEnabled:true,botRoom:'alpha',prefix:'!',enabled:true};
  const ops=[],writes=[];
  const chrome={storage:{local:{get:async()=>({...cfg}),set:async v=>{writes.push(v);Object.assign(cfg,v);}},onChanged:{addListener(){}}},
    runtime:{getURL:p=>'chrome-extension://ext/'+p,sendMessage:async m=>{
      ops.push(m.op);if(m.op==='operator-repair')return {room:'alpha',transport:{connected:false,status:'Waiting for room socket',socketState:null,signedIn:false}};return {registered:true,city:{name:'Port Vale',worldStatus:'active'},relay:{active:true,operator:'host'},transport:{connected:true,members:4,privateReady:false},stats:{players:2,activePlayers:1,npcs:1},districts:[{name:'Market',slug:'market',players:2,npcs:1,security:50,economy:80}],players:[{name:'Alice',active:true,wallet:91234,inventory:'SECRET'}],npcs:[{name:'Sal',role:'Clerk',status:'active',district:'Market'}],publicNews:[{text:'Market opened',at:'2026-12-24T10:00:00Z',privateText:'SECRET'}]};
    }}};
  const document={createElement:()=>new Node(),getElementById:id=>nodes[id],addEventListener(){},hidden:false};
  const context=vm.createContext({window:{DZVCommandText:require('../command-prefix.js')},chrome,document,setInterval:()=>{},Date});
  vm.runInContext(read('operator.js'),context);
  await new Promise(setImmediate);
  assert.deepEqual(ops,['operator-dashboard']);
  assert.equal(nodes['city-name'].textContent,'Port Vale');
  assert.match(nodes['player-list'].text,/AliceActive/);
  assert.match(nodes['npc-list'].text,/Sal/);
  assert.match(nodes['news-list'].text,/Market opened/);
  assert.ok(!Object.values(nodes).map(n=>n.text).join(' ').match(/SECRET|91234/));
  assert.equal(nodes['private-replies'].checked,true);
  assert.equal(nodes.prefix,undefined);assert.match(nodes['prefix-label'].textContent,/! · Change in the toolbar popup/);
  nodes['private-replies'].checked=false;nodes['private-replies'].listeners.change();
  await new Promise(setImmediate);assert.equal(cfg.botPrivateReplies,false);
  await nodes['repair-relay'].listeners.click();await new Promise(setImmediate);
  assert.match(nodes['repair-status'].textContent,/Bot attached.*Waiting for room socket/);
  assert.equal(ops.includes('operator-repair'),true);
  await nodes['player-mode'].listeners.click();
  assert.equal(cfg.botEnabled,false);assert.deepEqual(ops,['operator-dashboard','operator-repair','operator-dashboard','sync-mode']);
});
test('panel router does not load player UI when hosting, and redirects back when stopped',async()=>{
  for(const [panel,host,wanted] of [['player',true,'operator.html'],['operator',false,'sidepanel.html']]){
    const urls=[],scripts=[];
    const document={body:{dataset:{panelRole:panel},hidden:true},head:{append:s=>scripts.push(s)},createElement:()=>({})};
    const chrome={storage:{local:{get:async()=>({botEnabled:host})},onChanged:{addListener(){}}},runtime:{getURL:p=>'chrome-extension://ext/'+p}};
    const location={replace:url=>urls.push(url)};
    await vm.runInNewContext(read('panel-role.js'),{chrome,document,location});
    assert.deepEqual(urls,['chrome-extension://ext/'+wanted]);assert.deepEqual(scripts,[]);
  }
});
