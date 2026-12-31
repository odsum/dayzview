const {test}=require('node:test'),assert=require('node:assert/strict');
const {reason}=require('../availability.js');
const now=50000,commands=[
  {name:'bank.withdraw',aliases:['bank withdraw','withdraw'],allowedStates:['active'],parameters:{amount:{type:'integer'}}},
  {name:'shop.buy',aliases:['buy'],allowedStates:['active'],parameters:{item:{type:'string'},quantity:{type:'integer',optional:true}}},
  {name:'city.travel',aliases:['travel','go'],allowedStates:['active'],parameters:{district:{type:'string'}}},
  {name:'heist.plan',aliases:['heist plan'],allowedStates:['active'],parameters:{}},
  {name:'heist.join',aliases:['heist join'],allowedStates:['active'],parameters:{}},
  {name:'job.work',aliases:['work'],allowedStates:['active'],parameters:{}},
  {name:'estate.buy',aliases:['property buy'],allowedStates:['active'],parameters:{property_id:{type:'integer'}}},
];
const items=[{key:'coffee',name:'Double Espresso 2',shortcut:12,meta:{heal:10}},{key:'coat',name:'Coat',shortcut:13,meta:{slot:'armour',level:4}}];
function state(overrides={},profile={},extra={}){
  return {now,commands,items,district:'downtown',districts:[{slug:'downtown',name:'Downtown',shortcut:1}],
    properties:[{id:1,price:500,level:1,active:true}],
    summary:{updatedAt:now-1000,profile:{status:'active',level:2,wallet:50,bank:100,health:80,crew:null,...profile},
      availability:{district:'downtown',goods:[{key:'coffee',stock:4,price:20},{key:'coat',stock:1,price:60}],inventory:[],atBank:true,heistLeader:null,heistJoined:false,jobKey:'courier',career:'hourly',cooldowns:{},rules:{maxActiveMissions:1},...overrides}},...extra};
}
test('checks real item price, stock, level, quantity and quoted names',()=>{
  const s=state();
  assert.equal(reason('buy 12',s),'');
  assert.equal(reason('buy "Double Espresso 2" 3',s),'Insufficient wallet funds');
  assert.equal(reason('buy coffee 5',s),'Out of stock');
  assert.equal(reason('buy coat',s),'Requires level 4');
  assert.equal(reason('buy "Double Espresso 2"',s),'');
  assert.equal(reason('buy coffee',state({goods:[]})),'Not sold here');
});
test('aliases, cooldowns, jail, heist state and property funds',()=>{
  assert.equal(reason('bank withdraw 101',state()),'Insufficient funds');
  assert.equal(reason('go "1"',state()),'Already here');
  assert.equal(reason('work',state({cooldowns:{'job.work':20}})),'Cooldown active');
  assert.equal(reason('work',state({}, {status:'jailed'})),'In jail');
  assert.equal(reason('work',state({}, {status:'hospitalized'})),'Recovering in hospital');
  assert.equal(reason('heist plan',state()),'');
  assert.equal(reason('heist plan',state({heistLeader:false})),'Heist already planned');
  assert.equal(reason('heist join',state()),'No heist planned');
  assert.equal(reason('property buy 1',state()),'Insufficient bank funds');
});
test('unavailable or stale metadata does not make up an action restriction',()=>{
  assert.equal(reason('work',{}),'');
  const s=state();s.summary.stale=true;assert.equal(reason('buy coat',s),'');
});
test('home security controls check the selected deed, bank and real patrol expiry',()=>{
  const s=state({}, {bank:500});
  s.summary.home={home:{here:false,vault:100,security:{alarm:false,alarmCost:120,patrolCost:100,patrolUntil:null}}};
  assert.equal(reason('home alarm',s),'');assert.equal(reason('home police',s),'');
  s.summary.home.home.security.alarm=true;
  assert.equal(reason('home alarm',s),'Alarm already installed');
  s.summary.home.home.security.patrolUntil=new Date(now+1000).toISOString();
  assert.equal(reason('home police',s),'Police detail active');
  s.now=now+2000;
  assert.equal(reason('home police',s),'');
  s.summary.profile.bank=20;
  assert.equal(reason('home patrol',s),'Insufficient bank funds');
  assert.equal(reason('vault deposit 50',s),'Travel home');
  s.summary.home.home=null;
  assert.equal(reason('home police',s),'No home base');
});
test('street market checks inventory quantity, reservation, funds and location without treating price caps as costs',()=>{
  const s=state({inventory:[{key:'coffee',name:'Double Espresso 2',code:12,quantity:3}]});
  s.commands.push({name:'market.sell',aliases:['sell'],allowedStates:['active'],parameters:{item:{type:'string'},price:{type:'integer'},quantity:{type:'integer',optional:true}}},{name:'market.buy',aliases:['market buy'],parameters:{offer_id:{type:'integer'}}},{name:'market.take',aliases:['market take'],parameters:{item:{type:'string'},max_price:{type:'integer',optional:true}}});
  s.summary.market={listings:[{code:1,key:'coffee',price:20,mine:false},{code:2,key:'coffee',price:80,mine:false},{code:3,key:'coffee',price:15,mine:true}]};
  assert.equal(reason('sell #12 420.22 3',s),'');
  assert.equal(reason('sell #12 420.22 4',s),'Not enough in inventory');
  assert.equal(reason('market buy 2',s),'Insufficient wallet funds');
  assert.equal(reason('market buy 3',s),'Your listing');
  assert.equal(reason('market take coffee 100',s),'');
  s.summary.availability.inventory[0].saleCode=4;
  assert.equal(reason('sell #12 420.22',s),'Already on sale');
  s.district='market';assert.equal(reason('market buy 1',s),'Visit Street Market');
});
test('luxury vault and pawn buttons check ownership, location, equipment and reservations',()=>{
  const s=state({inventory:[{key:'gold-watch',name:'Gold Watch',code:31,quantity:1,valuable:true,equipped:true}]});
  s.items=[...items,{key:'gold-watch',name:'Gold Watch',shortcut:31,meta:{slot:'accessory',valuable:true}}];
  s.summary.home={home:{here:true,valuables:[]},gear:{items:[{key:'gold-watch',name:'Gold Watch',slot:'accessory',code:31,equipped:true}]}};
  assert.equal(reason('vault store 31',s),'Unequip first');
  s.summary.availability.inventory[0].equipped=false;
  assert.equal(reason('vault store 31',s),'');
  s.summary.home.home.here=false;assert.equal(reason('vault store 31',s),'Travel home');
  s.summary.home.home.here=true;s.summary.home.home.valuables=[{key:'gold-watch',name:'Gold Watch',code:31}];
  assert.equal(reason('vault take 31',s),'Already carrying this item');
  s.summary.availability.inventory=[];assert.equal(reason('vault take 31',s),'');
  s.summary.availability.inventory=[{key:'gold-watch',name:'Gold Watch',quantity:1,equipped:false}];
  s.district='market';s.summary.availability.district='market';assert.equal(reason('pawn 31',s),'Visit Diamond Pawn or Street Market');
});
test('energy works at normal full HP but cannot stack; food remains capped',()=>{
  const s=state({inventory:[{key:'rush-energy',name:'Rush Energy',quantity:2},{key:'coffee',name:'Double Espresso 2',quantity:1}]},{health:100,maxHealth:100});
  s.items=[...items,{key:'rush-energy',name:'Rush Energy',shortcut:36,meta:{energyDrink:true,heal:12}}];
  assert.equal(reason('use 36',s),'');
  assert.equal(reason('use coffee',s),'Already at full health');
  s.summary.availability.effect={blocked:true};assert.equal(reason('use 36',s),'Effect still active');
  s.summary.availability.effect=null;s.summary.profile.health=120;assert.equal(reason('use 36',s),'Energy reserve full');
});
test('no-home bag limits, vault equip and carry are consistent with server rules',()=>{
  const s=state({goods:[{key:'gold-watch',stock:1,price:20},{key:'bat',stock:3,price:10}],inventory:[{key:'chain',name:'Chain',quantity:1,valuable:true},{key:'a',name:'A',quantity:1,slot:'weapon'},{key:'b',name:'B',quantity:1,slot:'weapon'}]}, {wallet:1000});
  s.items=[...items,{key:'gold-watch',name:'Gold Watch',shortcut:31,meta:{slot:'accessory',valuable:true}},{key:'bat',name:'Bat',meta:{slot:'weapon'}}];
  s.summary.home={home:null};
  assert.match(reason('buy 31',s),/one luxury/);assert.match(reason('buy bat',s),/two weapons/);
  s.summary.home={home:{here:true,valuables:[{key:'gold-watch',name:'Gold Watch',code:31,quantity:1}]},carrier:{used:0,capacity:0}};
  assert.equal(reason('equip 31',s),'');assert.match(reason('vault take 31',s),/carrier/);
  s.summary.home.carrier.capacity=1;assert.equal(reason('vault take 31',s),'');
  assert.match(reason('buy 31',s),/Already owned/);
});

test('secondary property vaults expose carried limits, storage capacity and local retrieval',()=>{
 const s=state({inventory:[{key:'a',name:'A',quantity:1,slot:'weapon',equipped:true},{key:'b',name:'B',quantity:1,slot:'weapon'}]},{wallet:1000,level:7});
 s.items=[...items,{key:'bat',name:'Bat',shortcut:5,meta:{slot:'weapon'}},{key:'gold-watch',name:'Gold Watch',shortcut:31,meta:{slot:'accessory',valuable:true}}];
 const stored={key:'bat',name:'Bat',code:5,slot:'weapon',quantity:1};
 s.summary.home={home:{here:false,valuables:[]},carrier:{used:0,capacity:0,luxuryUsed:0},vaults:[
 {name:'Loft',here:false,used:12,capacity:12,items:[]},
 {name:'Storage Unit',here:true,used:1,capacity:12,items:[stored]}]};
 assert.equal(reason('equip 5',s),'');
 assert.match(reason('vault take 5',s),/two weapons/);
 s.summary.availability.inventory.pop();assert.equal(reason('vault take 5',s),'');
 s.summary.home.vaults[1].here=false;assert.equal(reason('vault take 5',s),'Travel home');
 s.summary.home.vaults[1].here=true;s.summary.home.vaults[1].used=12;
 s.summary.availability.inventory[0].equipped=false;
 assert.match(reason('vault store a',s),/vaults are full/);
 s.summary.home={home:null,carrier:{luxuryUsed:0,capacity:1,used:0}};
 s.summary.availability.inventory=[{key:'purse',name:'Purse',valuable:true,equipped:true,quantity:1}];
 s.summary.availability.goods=[{key:'gold-watch',stock:1,price:20}];
 assert.equal(reason('buy 31',s),'');
});

test('working carrier exposes one reserve slot and old engine fallback remains compatible',()=>{
 const s=state({goods:[{key:'bat',stock:3,price:10}],inventory:[{key:'knife',name:'Knife',quantity:1,slot:'weapon'}]}, {wallet:1000});
 s.items=[...items,{key:'bat',name:'Bat',meta:{slot:'weapon'}}];
 s.summary.home={home:null,carrier:{combatCapacity:1}};
 assert.match(reason('buy bat',s),/Equip a carrier/);
 s.summary.home.carrier.combatCapacity=2;
 assert.equal(reason('buy bat',s),'');
});
