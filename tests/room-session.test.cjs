const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('room observer recovers signed-in identity without reconnecting, tracks roster changes and discards closed state',()=>{
 class WS{constructor(){this.readyState=1;this.events=new Map();this.sent=[];}addEventListener(k,f){this.events.set(k,f);}send(p){this.sent.push(p);}frame(m){this.events.get('message')?.({data:JSON.stringify(m)});}close(){this.readyState=3;this.events.get('close')?.();}}
 const location={pathname:'/room/alpha'},window={WebSocket:WS,dispatchEvent(){}};
 const code=fs.readFileSync(require.resolve('../room-session.js'),'utf8');
 vm.runInNewContext(code,{window,location,Event:class{}});
 const a=new window.WebSocket();a.frame({stumble:'joined',self:{handle:1},userlist:[{handle:1,username:'alice',mod:0},{handle:2,username:'bob',avatar:1}]});
 let s=window.DZVRoomSession.snapshot();assert.equal(s.selfHandle,'1');assert.equal(new Map(s.users).get('1').username,'alice');
 a.frame({stumble:'role',handle:1,type:'operator'});a.frame({stumble:'nick',handle:2,nick:'DJ'});
 a.frame({stumble:'pvtmsg',handle:2,text:'secret'});s=window.DZVRoomSession.snapshot();
 assert.equal(new Map(s.users).get('1').mod,1);assert.equal(new Map(s.users).get('2').nick,'DJ');assert.ok(!JSON.stringify(s.users).includes('secret'));
 a.frame({stumble:'quit',handle:2});assert.equal(new Map(window.DZVRoomSession.snapshot().users).has('2'),false);
 assert.equal(a.sent.length,0);vm.runInNewContext(code,{window,location,Event:class{}});assert.equal(window.DZVRoomSession.snapshot().socket,a);
 a.close();assert.equal(window.DZVRoomSession.snapshot(),null);
});
