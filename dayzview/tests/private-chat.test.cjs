const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../private-chat.js'), F=require('../member-filter.js');
function setup(){
  const users=new Map([['1',{username:'self',nick:'Me'}],['2',{username:'alice',nick:'Alice'}],['3',{username:'bob',nick:'Bob'}],['4',{username:'guest',nick:'Guest',guest:1}]]);
  const state={self:'1',allow:true,ignore:new Set(),now:1000},frames=[],ws={readyState:1,send(x){frames.push(JSON.parse(x));}};
  const pm=P.create({self:()=>state.self,lookup:h=>users.get(h),online:h=>users.has(h),enabled:()=>state.allow,ignored:h=>state.ignore.has(h),socket:()=>ws,now:()=>state.now,limit:()=>500});
  const receive=(h,text,more={})=>pm.receive({stumble:'pvtmsg',handle:h,text,...more});
  return {pm,receive,users,state,frames,ws};
}
test('private inbox routes native pvtmsg exactly, including prefix text, without public or game dispatch',()=>{
  const {pm,frames,state}=setup();
  assert.equal(pm.select('1'),false);assert.equal(pm.select('99'),false);assert.equal(pm.select('2'),true);
  assert.equal(pm.send('2','!bank <hi>').ok,true);
  assert.deepEqual(frames,[{stumble:'pvtmsg',handle:'2',text:'!bank &lt;hi&gt;'}]);
  assert.equal(pm.current.messages[0].text,'!bank <hi>');
  assert.equal(pm.current.messages[0].out,true);
  assert.equal(pm.current.messages[0].confirmed,false);
  assert.equal(pm.send('2','another').ok,false);state.now+=600;
  assert.ok(pm.send('2','another').ok);assert.equal(frames.length,2);
});
test('unread counts follow visible conversation, not selection in collapsed rail; inbox is unread-first',()=>{
  const {pm,receive,state}=setup();
  receive('2','first');receive('2','second');state.now++;receive('3','bob');
  assert.equal(pm.total,3);assert.equal(pm.threads.get('2').unread,2);assert.equal(pm.list[0].handle,'3');
  pm.select('2');assert.equal(pm.total,3,'collapsed selection does not read');
  pm.setVisible(true);assert.equal(pm.total,1);receive('2','while visible');assert.equal(pm.total,1);
  pm.setVisible(false);receive('2','while collapsed');assert.equal(pm.total,2);
  pm.select(null);pm.setVisible(true);receive('2','in inbox');assert.equal(pm.total,3);
  pm.select('2');assert.equal(pm.total,1);pm.select('3');assert.equal(pm.total,0);
});
test('incoming PM envelope validation, ignoring disabled PMs and duplicate IDs; bot/self echoes never create new conversations',()=>{
  const {pm,receive,state}=setup();
  assert.equal(pm.receive({stumble:'msg',handle:'2',text:'public'}),false);
  assert.equal(receive('2','not for me',{to:'3'}),false);
  assert.equal(receive('99','unknown'),false);assert.equal(receive('1','self'),false);
  state.ignore.add('2');assert.equal(receive('2','ignored'),false);state.ignore.clear();
  state.allow=false;assert.equal(receive('2','disabled'),false);state.allow=true;
  assert.equal(receive('2','ok',{messageId:'one'}),true);assert.equal(receive('2','ok',{messageId:'one'}),false);
  assert.equal(pm.receive({stumble:'pvtmsg',fromHandle:'1',toHandle:'3',text:'automated private result'}),false);
  assert.equal(pm.threads.has('3'),false);
  pm.select('2');assert.ok(pm.send('2','reply').ok);
  assert.ok(pm.receive({stumble:'pvtmsg',fromHandle:'1',handle:'2',text:'reply'}));
  assert.equal(pm.threads.get('2').messages.length,2);assert.equal(pm.threads.get('2').messages.at(-1).confirmed,true);
  assert.equal(receive('2','https://tinychats.com'),false);
});
test('drafts survive failed sends and remain local; stale handles, offline peers and new session cannot leak PMs',()=>{
  const {pm,receive,users,ws,state,frames}=setup();
  pm.select('2');pm.drafts.set('2','keep');ws.readyState=3;
  assert.equal(pm.send('2','keep').ok,false);assert.equal(pm.drafts.get('2'),'keep');
  ws.readyState=1;ws.send=()=>{throw Error('failed')};assert.equal(pm.send('2','keep').ok,false);assert.equal(pm.drafts.get('2'),'keep');
  users.delete('2');assert.equal(pm.send('2','keep').ok,false);
  users.set('2',{username:'newperson',nick:'New person'});assert.equal(pm.send('2','keep').ok,false);
  pm.peerJoined('2');assert.equal(pm.threads.has('2'),false);assert.equal(pm.drafts.has('2'),false);
  pm.select('4');receive('4','guest');pm.peerJoined('4');assert.equal(pm.threads.has('4'),false);
  state.self='new';pm.reset();assert.equal(pm.total,0);assert.equal(pm.threads.size,0);assert.equal(pm.drafts.size,0);assert.equal(frames.length,0);
});
test('member role/muted filters retain original ranking and never alter the order',()=>{
  const order=['owner','alice','muted','mod','guest','admin','operator','self','super'],roles={owner:'owner',mod:'mod',admin:'admin',operator:'operator',super:'super',self:'owner'};
  const opts={exists:h=>h!=='guest',role:h=>roles[h],volume:h=>h==='muted'||h==='self'?0:100,isSelf:h=>h==='self'};
  assert.deepEqual(F.filter(order,opts).list,order.filter(h=>h!=='guest'));
  assert.deepEqual(F.filter(order,{...opts,choice:'muted'}).list,['muted']);
  assert.deepEqual(F.filter(order,{...opts,choice:'owner'}).list,['owner','self']);
  assert.deepEqual(F.filter(order,{...opts,choice:'member'}).list,['alice','muted']);
  assert.deepEqual(F.filter(order,{...opts,choice:'admin'}).list,['admin']);
  assert.equal(F.filter(order,{...opts,choice:'mod'}).ranks.get('mod'),3);
  assert.equal(order.length,9);assert.equal(F.filter(order,{...opts,choice:'unknown'}).choice,'ranked');
});
test('room socket routes private frames solely to the inbox; other sockets and generic diagnostics cannot receive them',()=>{
  class Socket{
    constructor(){this.readyState=1;this.events=new Map();}
    addEventListener(k,f){this.events.set(k,f);}
    send(){}
    emit(m){this.events.get('message')?.({data:JSON.stringify(m)});}
  }
  const received=[],generic=[],events=[];
  const ctx={users:new Map(),SUI:{frames:[]},selfHandle:null,roomSocket:null,seen:{},outSeen:{},listeners:new Set([m=>generic.push(m)]),activity:new Map(),usersVersion:0,statsOf(){},emit:(...a)=>events.push(a),onCleanup(){},pm:{receive:m=>received.push(m),peerJoin(){},peerQuit(){}}};
  const window={__SUI_CTX:ctx,WebSocket:Socket};
  const fakeDoc={querySelector:()=>null,querySelectorAll:()=>[],documentElement:{}};
  const sandbox=vm.createContext({window,document:fakeDoc,MutationObserver:class{observe(){}disconnect(){}},setTimeout:()=>1,clearTimeout(){},WebSocket:Socket,Date,console});
  vm.runInContext(fs.readFileSync(require.resolve('../socket.js'),'utf8'),sandbox);
  const room=new window.WebSocket(),other=new window.WebSocket();
  room.emit({stumble:'joined',self:{handle:'1',username:'me'},userlist:[{handle:'2',username:'alice'}]});
  room.emit({stumble:'pvtmsg',handle:'2',text:'secret'});
  other.emit({stumble:'pvtmsg',handle:'2',text:'another secret'});
  room.emit({stumble:'private-message',handle:'2',text:'unknown envelope'});
  room.emit({stumble:'msg',handle:'2',text:'public text'});
  assert.deepEqual(received.map(m=>m.text),['secret','unknown envelope']);
  assert.ok(!JSON.stringify(ctx.SUI.frames).includes('secret'));assert.ok(!JSON.stringify(ctx.SUI.frames).includes('unknown envelope'));
  assert.ok(!JSON.stringify(generic).includes('secret'));assert.ok(!JSON.stringify(generic).includes('unknown envelope'));
  assert.equal(events.filter(a=>a[0]==='chat').length,1);
});

test('closing a conversation clears only its local history, unread badge and draft; duplicate frames cannot resurrect it',()=>{
 const {pm,receive,frames}=setup();
 receive('2','one',{messageId:'a'});receive('3','other',{messageId:'b'});pm.select('2');pm.drafts.set('2','unsent');
 assert.equal(pm.close('2'),true);assert.equal(pm.current,null);assert.equal(pm.drafts.has('2'),false);assert.equal(pm.total,1);assert.equal(pm.threads.has('3'),true);
 assert.equal(receive('2','one',{messageId:'a'}),false);assert.equal(pm.threads.has('2'),false);
 assert.equal(pm.close('2'),false);assert.equal(frames.length,0);
 assert.equal(receive('2','new',{messageId:'c'}),true);assert.equal(pm.threads.get('2').messages.length,1);assert.equal(pm.total,2);
});
