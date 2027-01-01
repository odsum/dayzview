const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const source=fs.readFileSync(require.resolve('../room-rpc.js'),'utf8'),origin='https://stumblechat.com';
function setup(){
  let sequence=0;
  const listeners=new Set(),requests=[],timers=new Map();
  const window={
    addEventListener:(type,fn)=>type==='message'&&listeners.add(fn),
    removeEventListener:(type,fn)=>type==='message'&&listeners.delete(fn),
    postMessage:(message,target)=>requests.push({message,target})
  };
  const schedule=(fn,delay)=>{const id=++sequence;timers.set(id,{fn,delay});return id;};
  const cancel=id=>timers.delete(id);
  const context=vm.createContext({window,location:{origin},crypto,setTimeout,clearTimeout});
  vm.runInContext(source,context);
  const deliver=(data,event={})=>{for(const fn of listeners)fn({source:window,origin,...event,data});};
  return {window,listeners,requests,timers,schedule,cancel,deliver};
}

test('correlates responses by request ID and ignores messages from other sources or origins',async()=>{
  const h=setup(),rpc=h.window.DZVRoomRPC.create('player',{schedule:h.schedule,cancel:h.cancel});
  let firstResult,secondResult;
  const first=rpc.ask('enter',{username:'alice'}).then(value=>{firstResult=value;});
  const second=rpc.ask('events',{username:'alice'}).then(value=>{secondResult=value;});
  const [a,b]=h.requests.map(x=>x.message);
  assert.equal(h.requests[0].target,origin);
  assert.match(a.id,/^player-/);assert.notEqual(a.id,b.id);
  h.deliver({dayzview:'res',id:a.id,res:{ok:true}},{origin:'https://other.example'});
  h.deliver({dayzview:'res',id:a.id,res:{ok:true}},{source:{}});
  h.deliver({dayzview:'res',id:b.id,res:{cursor:4}});
  await second;
  assert.equal(secondResult.cursor,4);assert.equal(firstResult,undefined);
  h.deliver({dayzview:'res',id:a.id,res:{ok:true}});
  await first;
  assert.equal(firstResult.ok,true);assert.equal(h.timers.size,0);
  rpc.close();
});

test('timeout resolves with the extension-unavailable error and clears its timer',async()=>{
  const h=setup(),rpc=h.window.DZVRoomRPC.create('lite',{timeout:1200,schedule:h.schedule,cancel:h.cancel});
  const pending=rpc.ask('events',{username:'alice'});
  const [{fn,delay}]=h.timers.values();
  assert.equal(delay,1200);
  fn();
  assert.equal((await pending).error,'No answer from the extension');
  assert.equal(h.timers.size,0);
  rpc.close();
});

test('closing removes the listener, resolves pending calls, and returns off for later calls',async()=>{
  const h=setup(),rpc=h.window.DZVRoomRPC.create('player',{schedule:h.schedule,cancel:h.cancel});
  const pending=rpc.ask('command',{username:'alice'});
  assert.equal(h.listeners.size,1);
  rpc.close({off:true});
  assert.equal((await pending).off,true);
  assert.equal(h.listeners.size,0);assert.equal(h.timers.size,0);
  assert.equal((await rpc.ask('events',{})).off,true);
  assert.equal(h.requests.length,1);
});
