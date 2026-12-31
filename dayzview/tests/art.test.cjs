// No browser or external dependencies: test the same catalog and art resolver used by the extension.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const win = {};
const document = { createElement(tag) {return {tag,children:[],style:{},append(...kids){this.children.push(...kids)},replaceWith(){},remove(){}};} };
const context = vm.createContext({window:win,document,URL,location:{protocol:'chrome-extension:',href:'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/sidepanel.html'}});
for(const f of ['command-prefix.js','data.js','visuals.js','cardstub.js','game.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context,{filename:f});
const {DZV:C,DZVArt:A,__SUI_CTX:ctx}=win;
const same = (got,want)=>assert.deepEqual(JSON.parse(JSON.stringify(got)),want);
test('all 77 art files and job/mission mappings resolve to shipped WebP assets',()=>{
  const maps={district:C.DISTRICTS,item:C.ITEMS,business:C.BUSINESSES,npc:C.NPCS,job:C.JOBS,mission:C.MISSIONS};
  const unique=new Set();
  for(const [kind,list] of Object.entries(maps))for(const e of list){
    const key=kind==='npc'?A.slug(e.name):e.slug??e.key;
    const p=A.path(A.ref(kind,key));assert.ok(p,kind+':'+key);
    assert.ok(fs.existsSync(path.join(root,'assets',p)),p);
    unique.add(p);
  }
  assert.equal(unique.size,90);
});
test('server IDs take precedence over text; never accept a URL or unknown kind',()=>{
  same(A.primary({rows:['Coffee'],visual:{primary:{kind:'item',key:'medkit'}}}),{kind:'item',key:'medkit'});
  assert.equal(A.url({kind:'item',key:'../../foo'}),null);
  assert.equal(A.ref('__proto__','bogus'),null);
  assert.equal(A.url({kind:'item',key:'https://foo.example/a.png'}),null);
});
test('district changes only on confirmed location and accepts legacy names',()=>{
  same(A.districtFrom({command:'go',rows:['🚶 You arrived at 🍝 Little Italy'],ok:true}),{slug:'market',name:'Little Italy'});
  same(A.districtFrom({command:'look',rows:['📍 Industrial'],ok:true}),{slug:'industrial',name:'The Foundry'});
  same(A.districtFrom({command:'map',rows:['🗺️ Port Vale','▫️ market','📍 Downtown (downtown): bank'],ok:true}),{slug:'downtown',name:'Downtown'});
  assert.equal(A.districtFrom({command:'go',rows:['📍 You are already there'],ok:false}),null);
  assert.equal(A.districtFrom({command:'shop',rows:['Buy at Downtown'],ok:true}),null);
});
test('notifications use canonical art and do not choose emoji collisions',()=>{
  same(A.primary({label:'Hustle',rows:['#7 ☕ Morning Sit-Down (Mama Rosalia): espresso']}),{kind:'mission',key:'coffee_run'});
  same(A.primary({label:'Shop',rows:['🛍️ Bought 1× Trauma Kit for 40']}),{kind:'item',key:'medkit'});
  same(A.primary({label:'Crime',rows:['🥊 You beat Nina "Razor"']}),{kind:'npc',key:'nina-razor'});
  assert.equal(A.primary({label:'Crime',rows:['🧪 Unrecognized result']}),null);
});
test('hustle notifications include actual mission ID controls',()=>{
  const v=ctx.game.view({command:'hustle',parsed:{label:'Hustle',ok:true,rows:['💼 Hustles','#43 ☕ Morning Sit-Down (Mama Rosalia): 3× espresso · 💵 90','#88 Extra Padding (Iron Mae): jacket · ⏳ yours']}});
  const all=(nodes)=>nodes.flatMap(n=>[n,...all(n.children??[])]);
  const buttons=all(v.nodes).filter(n=>n.tag==='button');
  assert.ok(buttons.some(b=>b.textContent==='Accept #43'));
  assert.ok(buttons.some(b=>b.textContent==='Deliver #88'));
});

test('grow commands are recognized and ready locally-owned plots receive harvest controls',()=>{
  for(const text of ['?skills','?grow','?plant 1','?harvest 5','?grow abandon 7'])assert.ok(ctx.game.commandOf(text),text);
  assert.equal(A.path(A.ref('item','seeds')),'items/greenleaf.webp');
  const v=ctx.game.view({command:'grow',parsed:{label:'Grow',ok:true,rows:['🌱 Grow plots 3/3','#8 ✅ Ready · Room / The Foundry · 2× Kush · here','#9 ⏳ 30s · Room / The Foundry · 2× Kush · here','#10 ✅ Ready · Other Room / The Foundry · 2× Kush']}});
  const all=nodes=>nodes.flatMap(n=>[n,...all(n.children??[])]);
  const labels=all(v.nodes).filter(n=>n.tag==='button').map(n=>n.textContent);
  assert.ok(labels.includes('Harvest #8'));assert.ok(!labels.includes('Harvest #9'));assert.ok(!labels.includes('Harvest #10'));
});

test('living-city buttons use configured prefix and server gig IDs',()=>{
  const old=ctx.F;ctx.F=()=>({gamePrefix:'!'});
  try{
    for(const text of ['!gig 42','!talk Mama Rosalia','!news','!patrol 4','!grow start 1','!help full'])assert.ok(ctx.game.commandOf(text),text);
    assert.equal(ctx.game.commandOf('?gig 42'),null);
    const view=ctx.game.view({command:'hustle',parsed:{label:'Hustle',ok:true,rows:['💼 Hustles · ?gig <id>','#42 Block Party Poster (Mae): Quick gig · ?gig 42']}});
    const nodes=ns=>ns.flatMap(n=>[n,...nodes(n.children??[])]);
    const button=nodes(view.nodes).find(n=>n.textContent==='Do gig #42');
    assert.ok(button);
    let chosen;ctx.pick=cmd=>chosen=cmd;button.onclick();assert.equal(chosen,'!gig 42');delete ctx.pick;
    assert.equal(ctx.wire.labelOf('npc.crime'),'News');
  }finally{ctx.F=old;}
});

test('power cards use the configured prefix, with a one-click candidate ballot and challenge',()=>{
  const old=ctx.F;ctx.F=()=>({gamePrefix:'!!'});
  try{
    for(const text of ['!!ranks','!!career','!!event','!!challenge','!!election','!!campaign','!!vote Alice'])assert.ok(ctx.game.commandOf(text));
    assert.equal(ctx.game.commandOf('?ranks'),null);
    const flat=ns=>ns.flatMap(n=>[n,...flat(n.children??[])]);
    const election=ctx.game.view({command:'election',parsed:{label:'Power',ok:true,rows:['City election','• Councillor Ava · ?vote Councillor Ava']}});
    const nodes=flat(election.nodes), button=nodes.find(n=>n.tag==='button'&&n.textContent==='Vote Councillor Ava');assert.ok(button);
    let picked;ctx.pick=cmd=>picked=cmd;button.onclick();assert.equal(picked,'!!vote Councillor Ava');
    assert.ok(nodes.some(n=>n.textContent?.includes('!!vote Councillor Ava')));
    const event=ctx.game.view({command:'event',parsed:{label:'Power',ok:true,rows:['City event','✨ 45 XP · ?challenge to participate']}});
    const claim=flat(event.nodes).find(n=>n.tag==='button'&&n.textContent==='Participate');assert.ok(claim);claim.onclick();assert.equal(picked,'!!challenge');
  }finally{ctx.F=old;delete ctx.pick;}
});

test('title and the matching original wordmark are packaged and resolve from the extension',()=>{
 for(const [file,url] of [['title-screen.webp',A.titleUrl()],['hustle-wordmark.webp',A.wordmarkUrl()]]) {
  assert.ok(fs.existsSync(path.join(root,'assets/ui',file)));
  assert.ok(url.endsWith('/assets/ui/'+file));
 }
});

test('academy, estate and hospital cards use complete numbered commands and configured prefix',()=>{
  const old=ctx.F;ctx.F=()=>({gamePrefix:'$'});
  const all=ns=>ns.flatMap(n=>[n,...all(n.children??[])]);
  try{
    const button=(label,rows,name)=>all(ctx.game.view({parsed:{label,rows,ok:true}}).nodes).find(n=>n.tag==='button'&&n.textContent===name);
    let chosen;ctx.pick=cmd=>chosen=cmd;
    button('Property',['Portfolio','#1 Market Loft · 650 bank · ?property buy 1'],'Buy #1').onclick();
    assert.equal(chosen,'$property buy 1');
    button('Property',['Portfolio','#1 Market Loft · Owned · ?property sell 1'],'Sell #1').onclick();
    assert.equal(chosen,'$property sell 1');
    button('Skills',['Academy','?go 92 to attend workshops','Creative · ?train creative'],'Travel to Academy').onclick();
    assert.equal(chosen,'$go 92');
    assert.ok(!button('Skills',['Academy','?go 92 to attend workshops','Creative · ?train creative'],'train creative'));
    button('Skills',['Academy','Creative · ?train creative'],'train creative').onclick();assert.equal(chosen,'$train creative');
    button('Hospital',['🏥 Recovery · ?treat 91 or ?treat 94 once'],'Treat · 94').onclick();assert.equal(chosen,'$treat 94');
    for(const command of ['$academy','$properties','$hospital','$court','$train conditioning','$treat 21'])assert.ok(ctx.game.commandOf(command));
  }finally{ctx.F=old;delete ctx.pick;}
});

test('all four database boutique additions use their own packaged WebP and appear in Gilded',()=>{
 const gilded=C.BUSINESSES.find(x=>x.key==='gilded');
 for(const key of ['pearl-necklace','gemstone-earrings','silk-clutch','boutique-sunglasses']){
  assert.equal(A.path(A.ref('item',key)),'items/'+key+'.webp');
  assert.ok(gilded.sells.includes(key));const file=fs.readFileSync(path.join(root,'assets/items',key+'.webp'));
  assert.equal(file.toString('ascii',8,12),'WEBP');assert.ok(file.length>1000);
 }
});
