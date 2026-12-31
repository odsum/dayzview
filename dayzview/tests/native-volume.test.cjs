// Uses native.js directly, with a simulated native room and adopted videos.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../native.js'),'utf8');
function fixture({saved={},exposed=false,room=80}={}){
 const values=new Map([['BroadcastVolume',JSON.stringify(saved)],['RoomVolume',String(room)]]);
 const users=new Map([['1',{username:'Alice',guest:0}],['2',{username:'Bob',guest:'0'}],['3',{username:'guest',guest:1}],['4',{username:'guest',guest:'1'}],['5',{username:'Visitor123',guest:1}],['self',{username:'Self',guest:0}]]);
 const video=owner=>({owner,video:{volume:room/100}});
 const cams=new Map([...users.keys()].map(h=>[h,video(h)]));
 const nativeMap=new Map(),tempMap=new Map(),events=new Map();
 const document={getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],documentElement:{}};
 const ctx={users,cams,selfHandle:'self',clamp:v=>Math.max(0,Math.min(100,Number(v))),
  store:{get:(k,d=null)=>values.get(k)??d,set:(k,v)=>values.set(k,String(v)),json:k=>JSON.parse(values.get(k)||'{}')},
  onCleanup(){},subscribe:(k,f)=>events.set(k,f),emit:k=>events.get(k)?.()
 };
 const window={__SUI_CTX:ctx};
 if(exposed)window.StumbleChat={Chat:{Settings:{RoomVolume:room,BroadcastVolume:nativeMap,TempBroadcastVolume:tempMap}},Userlist:{User:users,Broadcast:new Map()},Self:{handle:'self'}};
 vm.runInNewContext(code,{window,document,PointerEvent:class{constructor(type,opts){this.type=type;Object.assign(this,opts);}},CSS:{escape:String},MutationObserver:class{observe(){}disconnect(){}},HTMLMediaElement:class{}});
 return {ctx,window,document,values,cams,nativeMap,tempMap};
}
test('registered per-user mute, unmute restores volume and survives master volume changes',()=>{
 const {ctx,values,cams}=fixture({saved:{ALICE:37,BOB:65}});
 assert.equal(ctx.userVolume('1'),37);assert.equal(ctx.userVolume('2'),65);
 ctx.toggleUserMuted('1');assert.equal(ctx.userVolume('1'),0);assert.equal(cams.get('1').video.volume,0);
 assert.equal(ctx.userVolume('2'),65);assert.equal(cams.get('2').video.volume,.8,'unrelated video untouched');
 ctx.toggleUserMuted('1');assert.equal(ctx.userVolume('1'),37);assert.equal(cams.get('1').video.volume,.296);
 values.set('RoomVolume','0');ctx.applyCameraVolumes();
 assert.equal(cams.get('1').video.volume,0);assert.equal(ctx.userVolume('1'),37);assert.equal(ctx.userVolume('2'),65);
 values.set('RoomVolume','50');ctx.applyCameraVolumes();assert.equal(cams.get('1').video.volume,.185);assert.equal(cams.get('2').video.volume,.325);
 assert.equal(cams.get('self').video.volume,.8,'own broadcast is not changed');
});
test('guest preferences work with a closure-private native room, isolate guests, never persist',()=>{
 const {ctx,values,cams}=fixture();
 ctx.setUserVolume('3',42);ctx.toggleUserMuted('3');
 assert.equal(ctx.userVolume('3'),0);assert.equal(cams.get('3').video.volume,0);
 assert.equal(ctx.userVolume('4'),100);assert.equal(ctx.userVolume('5'),100);
 ctx.toggleUserMuted('3');assert.equal(ctx.userVolume('3'),42);
 assert.equal(values.get('BroadcastVolume'),'{}');
 ctx.users.delete('3');ctx.emit('roster');
 ctx.users.set('3',{username:'guest',guest:1});assert.equal(ctx.userVolume('3'),100);
 ctx.setUserVolume('4',0);ctx.emit('reset');assert.equal(ctx.userVolume('4'),100);
});
test('native Map bracket properties and actual Map entries are both supported',()=>{
 const {ctx,nativeMap,tempMap}=fixture({exposed:true});
 nativeMap.ALICE='35';nativeMap.set('BOB',65);tempMap.VISITOR123='25';
 assert.equal(ctx.userVolume('1'),35);assert.equal(ctx.userVolume('2'),65);assert.equal(ctx.userVolume('5'),25);
 ctx.setUserVolume('5',0);assert.equal(tempMap.VISITOR123,0);assert.equal(tempMap.get('VISITOR123'),0);
 tempMap.VISITOR123='80';assert.equal(ctx.userVolume('5'),80);
});
test('invalid/missing volumes and stale handle aliases never falsely mute another account',()=>{
 const {ctx,values}=fixture({saved:{ALICE:'',BOB:-1,'4':0,'5':0,'self':0,OTHER:0}});
 assert.equal(ctx.userVolume('1'),100);assert.equal(ctx.userVolume('2'),100);assert.equal(ctx.userVolume('4'),100);assert.equal(ctx.userVolume('5'),100);
 ctx.setUserVolume('1','');assert.equal(ctx.userVolume('1'),100);
 ctx.setUserVolume('2',0);assert.equal(ctx.userVolume('2'),0);
 values.set('BroadcastVolume',JSON.stringify({BOB:83}));assert.equal(ctx.userVolume('2'),83);
 values.set('BroadcastVolume','{}');assert.equal(ctx.userVolume('2'),100);
 ctx.setUserVolume('1',0);ctx.users.set('1',{username:'Different',guest:0});assert.equal(ctx.userVolume('1'),100);
});

test('recycled camera does not carry the previous account mute into a new owner',()=>{
 const {ctx,cams,values}=fixture();
 ctx.setUserVolume('1',0);const cam=cams.get('1');
 assert.equal(cam.video.volume,0);
 cam.owner='new';ctx.users.set('new',{username:'new',guest:0});
 ctx.applyCameraVolumes();assert.equal(cam.video.volume,.8);
 // If the native page already adjusted the recycled stream, do not overwrite it.
 cam.owner='1';ctx.applyCameraVolumes();assert.equal(cam.video.volume,0);
 cam.owner='new';cam.video.volume=.24;ctx.applyCameraVolumes();assert.equal(cam.video.volume,.24);
 cam.owner='1';ctx.applyCameraVolumes();assert.equal(cam.video.volume,0);
 values.set('BroadcastVolume','{}');ctx.applyCameraVolumes();
 assert.ok(Math.abs(cam.video.volume-.24)<1e-9);
});

test('kick/ban confirm the specified target and cancel without dispatch; closing a camera remains immediate',()=>{
 const {ctx,window,document}=fixture();
 let confirmed=false,prompts=[],dispatched=[],target;
 const menu={querySelectorAll:()=>['kick','ban','close'].map(action=>({getAttribute:()=>action,dispatchEvent:e=>dispatched.push({action,target,type:e.type})})),setAttribute:(k,v)=>target=v};
 document.querySelector=()=>menu;
 ctx.canModerateRoles=()=>true;
 window.confirm=msg=>{prompts.push(msg);return confirmed;};
 assert.equal(ctx.native.moderationAction('1','kick'),false);
 assert.equal(ctx.native.moderationAction('1','ban'),false);
 assert.equal(dispatched.length,0);assert.match(prompts[0],/Kick Alice/);assert.match(prompts[1],/Ban Alice/);
 confirmed=true;assert.equal(ctx.native.moderationAction('1','ban'),true);
 assert.deepEqual(dispatched,[{action:'ban',target:'1',type:'pointerup'}]);
 assert.equal(ctx.native.moderationAction('1','close'),true);assert.equal(prompts.length,3);
 ctx.canModerateRoles=()=>false;assert.equal(ctx.native.moderationAction('1','kick'),false);assert.equal(prompts.length,3);
});
