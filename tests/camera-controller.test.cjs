// DOM model test: uses real controller + pure layout; no browser/RTC service needed.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(storage=new Map()){
 const cleanup=[],frames=new Map(),events=new Map(),volumes=new Map(),timers=new Map();let seq=0,discoveries=0;
 class Element {
   constructor(tag){this.tag=tag;this.children=[];this.attributes=new Map();this.dataset={};this.hidden=false;this.style={setProperty:(k,v)=>this.style[k]=v};this.classes=new Set();this.classList={toggle:(c,on)=>on?this.classes.add(c):this.classes.delete(c),contains:c=>this.classes.has(c),add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(...names)=>names.forEach(n=>this.classes.delete(n))};this.listeners={};this.captures=new Set();}
   get isConnected(){return this===body||this===canvas||!!this.parentNode?.isConnected;}
   get parentElement(){return this.parentNode;}
   getAttribute(n){return this.attributes.get(n)??null;}
   setAttribute(n,v){this.attributes.set(n,String(v));}
   removeAttribute(n){this.attributes.delete(n);}
   append(...nodes){for(const n of nodes){n.remove();n.parentNode=this;this.children.push(n);}}
   insertBefore(n,ref){n.remove();n.parentNode=this;this.children.splice(this.children.indexOf(ref),0,n);}
   replaceWith(n){this.parentNode.insertBefore(n,this);this.remove();}
   remove(){if(this.parentNode){this.parentNode.children.splice(this.parentNode.children.indexOf(this),1);this.parentNode=null;}}
   addEventListener(n,fn){this.listeners[n]=fn;}
   replaceChildren(...children){this.children.slice().forEach(n=>n.remove());this.append(...children);}
   closest(selector){const sel=selector.split(',');for(let n=this;n;n=n.parentNode){if(sel.some(s=>s.startsWith('.')?(n.className||'').split(' ').includes(s.slice(1))||n.classes.has(s.slice(1)):s===n.tag))return n;}return null;}
   getBoundingClientRect(){return {left:0,top:0};}
   setPointerCapture(id){this.captures.add(id);}
   hasPointerCapture(id){return this.captures.has(id);}
   releasePointerCapture(id){this.captures.delete(id);}

 }
 const body=new Element('body'),canvas=new Element('div');canvas.clientWidth=1280;canvas.clientHeight=800;
 let sources=[];const track={readyState:'live'};
 for(let i=0;i<12;i++){
   const wrapper=new Element('div'),video=new Element('video');
   video.setAttribute('video-id',String(i));
   video.srcObject={id:'stream'+i,active:true,getTracks:()=>[track],getAudioTracks:()=>[]};
   wrapper.append(video);body.append(wrapper);sources.push({video,wrapper,stream:video.srcObject});
 }
 const document={body,hidden:false,createElementNS:(_ns,tag)=>new Element(tag),createComment:()=>new Element('comment'),querySelectorAll(sel){
   assert.equal(sel,'video');discoveries++;return sources.filter(x=>x.video.parentNode===x.wrapper).map(x=>x.video);
 }};
 const users=new Map(sources.map((_,i)=>[String(i),{nick:'User '+i,username:'user'+i,guest:0}]));
 const ctx={users,cams:new Map(),order:[...users.keys()],usersVersion:1,ui:{cams:canvas},cameraQuality:'performance',selfHandle:'0',cameraVotes:new Map(),hiddenUsers:new Set(),
   F:()=>({gamePrefix:'$'}),nameOf:h=>users.get(h)?.nick,roleOf:()=>null,statsOf:()=>null,scoreOf:()=>0,
   el:(t,c,txt)=>Object.assign(new Element(t),{className:c,textContent:txt??''}),node:(tag,cls)=>Object.assign(new Element(tag),{className:cls}),
   icon:name=>Object.assign(new Element('svg'),{iconName:name}),iconButton:()=>new Element('button'),setIcon:(el,icon)=>el.dataset.icon=icon,setLabel:(el,label)=>el.title=label,
   userVolume:h=>volumes.get(String(h))??100,canModerateUser:()=>true,native:{selfHandle:()=>ctx.selfHandle},
   subscribe:(k,f)=>events.set(k,f),emit:(k,...args)=>events.get(k)?.(...args),listen:(target,n,fn)=>target.addEventListener?.(n,fn),onCleanup:f=>cleanup.push(f),
   createAvatar:()=>new Element('span'),store:{json:(k,d)=>storage.has(k)?JSON.parse(storage.get(k)):d,set:(k,v)=>storage.set(k,v)},roomPath:'/room/test',timeout:(fn)=>{timers.set(++seq,fn);return seq;},clear:id=>timers.delete(id),
   gamePresence:new Map(),privateMessage:h=>ctx.lastPm=h
 };
 const window={__SUI_CTX:ctx,devicePixelRatio:2};const sandbox={window,document,requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id),getComputedStyle:()=>({}),console};
 for(const name of ['camera-layout.js','camera-presence.js','fluid-layout.js','fluid-cams.js','cams.js'])vm.runInNewContext(fs.readFileSync(require.resolve('../'+name),'utf8'),sandbox);
 const flush=()=>{const pending=[...frames];frames.clear();pending.forEach(([,f])=>f());};
 return {ctx,window,document,sources,canvas,volumes,cleanup,frames,flush,storage,timers,discoveries:()=>discoveries};
}
test('adopt exactly one native video, coalesce layouts, respect hidden users, restore on cleanup',()=>{
 const {ctx,sources,canvas,cleanup,frames,flush,discoveries}=fixture();
 const now=Date.now();ctx.syncCams(now);
 assert.equal(ctx.cams.size,12);assert.equal(discoveries(),1);
 ctx.layoutCams();ctx.layoutCams();assert.equal(frames.size,1);flush();
 for(const [i,{video,stream,wrapper}] of sources.entries()){
   const cam=ctx.cams.get(video);assert.equal(cam.video,video);assert.equal(video.srcObject,stream);
   assert.equal(cam.owner,String(i));assert.equal(wrapper.children.length,1);assert.equal(wrapper.children[0].tag,'comment');
   assert.ok(cam.node.style.width.endsWith('px'));assert.ok(cam.node.dataset.size);
 }
 const target=ctx.cams.get(sources[1].video);
 target.pmButton.listeners.click({preventDefault(){},stopPropagation(){}});
 assert.equal(ctx.lastPm,'1');
 ctx.hiddenUsers.add('1');ctx.emit('people');flush();assert.equal(target.node.hidden,true);
 ctx.hiddenUsers.delete('1');ctx.emit('people');flush();assert.equal(target.node.hidden,false);
 ctx.syncCams(now+1000);assert.equal(discoveries(),1);
 canvas.clientWidth=240;canvas.clientHeight=180;ctx.layoutCams();flush();
 assert.ok([...ctx.cams.values()].some(c=>c.node.dataset.size==='tiny'));
 ctx.cameraQuality='full';ctx.layoutCams();flush();assert.equal(ctx.cams.size,12);
 for(const {video} of sources){assert.equal(video.style["object-fit"],"var(--cam-fit, contain)");assert.equal(video.style["object-position"],"50% 50%");}
 cleanup.forEach(fn=>fn());
 assert.equal(ctx.cams.size,0);
 for(const {video,stream,wrapper} of sources){assert.equal(wrapper.children[0],video);assert.equal(video.srcObject,stream);}
});

test('camera labels preserve the entire nickname and update its tooltip when the roster changes',()=>{
 const {ctx,sources,cleanup,flush}=fixture();
 const now=Date.now(),video=sources[1].video;
 ctx.users.get('1').nick='Nickname_Long_16';
 ctx.syncCams(now);flush();
 const cam=ctx.cams.get(video);
 assert.equal(cam.name.textContent,'Nickname_Long_16');
 assert.equal(cam.health.children[0].getAttribute('viewBox'),'0 0 24 24');assert.equal(cam.health.children[0].children[1].getAttribute('pathLength'),'100');assert.equal(cam.health.children[1].iconName,'heart');assert.equal(cam.xp.children[1].iconName,'star');assert.equal(cam.node.children[1],cam.levelBadge);assert.equal(cam.bottomControls.children[0],cam.location);
 assert.equal(cam.label.title,'Nickname_Long_16');
 ctx.users.get('1').nick='New_Nickname_123';
 ctx.usersVersion++;ctx.syncCams(now+2000);flush();
 assert.equal(cam.name.textContent,'New_Nickname_123');
 assert.equal(cam.label.title,'New_Nickname_123');
 cleanup.forEach(fn=>fn());
});

test('game overlay health and experience rings expose descriptive native tooltips',()=>{
 const {ctx,sources,cleanup,flush}=fixture();
 ctx.gamePresence.set('user1',{level:4,health:80,xp:35,healthValue:80,maxHealth:100,experience:350,nextLevelAt:1000});
 ctx.syncCams(Date.now());flush();
 const cam=ctx.cams.get(sources[1].video);
 assert.equal(cam.health.title,'Health: 80% (80/100)');
 assert.equal(cam.health.getAttribute('aria-label'),cam.health.title);
 assert.equal(cam.xp.title,'Experience: 35% (350/1000)');
 assert.equal(cam.xp.getAttribute('aria-label'),cam.xp.title);
 cleanup.forEach(fn=>fn());
});

test('mute indicators survive roster changes, periodic owner refresh and unrelated events',()=>{
 const {ctx,sources,volumes,cleanup,flush}=fixture();
 const now=Date.now();
 volumes.set('1',0);
 volumes.set('2',35);
 ctx.syncCams(now);flush();
 const verify=()=>{
   for(const [i,{video}] of sources.entries()){
     const cam=ctx.cams.get(video),level=volumes.get(String(i))??100;
     assert.equal(cam.muted.hidden,level!==0,'mute badge for user '+i);
     assert.equal(cam.muteButton.classList.contains('on'),level===0);
     assert.equal(cam.muteButton.dataset.icon,level===0?'volume-x':'volume-2');
     assert.equal(cam.volumeRange.value,String(level));
   }
 };
 verify();
 ctx.usersVersion++;ctx.syncCams(now+2000);flush();verify();
 ctx.syncCams(now+33000);flush();verify();
 volumes.set('3',0);ctx.emit('people');flush();verify();
 volumes.set('1',50);ctx.emit('people');flush();verify();
 // A native volume change does not necessarily emit the custom people event.
 volumes.set('2',0);ctx.syncCams(now+34000);flush();verify();
 ctx.usersVersion++;ctx.syncCams(now+35000);flush();verify();
 cleanup.forEach(fn=>fn());
});

test('recycled or not-yet-joined native IDs cannot keep the previous user controls',()=>{
 const {ctx,sources,volumes,cleanup,flush}=fixture();
 const now=Date.now(),video=sources[1].video;
 volumes.set('1',0);ctx.syncCams(now);flush();
 const cam=ctx.cams.get(video);
 assert.equal(cam.owner,'1');assert.equal(cam.muted.hidden,false);
 video.setAttribute('video-id','new');
 ctx.syncCams(now+2000);flush();
 assert.equal(cam.owner,null);assert.equal(cam.muted.hidden,true);
 assert.equal(cam.centerActions.hidden,true);assert.equal(cam.hoverControls.hidden,true);
 assert.equal(cam.moderationActions.hidden,true);
 ctx.users.set('new',{username:'newaccount',nick:'New'});
 ctx.usersVersion++;ctx.syncCams(now+4000);flush();
 assert.equal(cam.owner,'new');assert.equal(cam.muted.hidden,true);assert.equal(cam.centerActions.hidden,false);
 ctx.users.delete('new');ctx.usersVersion++;ctx.syncCams(now+6000);flush();
 assert.equal(cam.owner,null);assert.equal(cam.muted.hidden,true);
 video.setAttribute('video-id','1');ctx.syncCams(now+8000);flush();
 assert.equal(cam.owner,'1');assert.equal(cam.muted.hidden,false);
 cleanup.forEach(fn=>fn());
});
test('camera disconnect while inactive releases the orphan and resumes with a valid layout',()=>{
 const {ctx,document,sources,cleanup,flush}=fixture();
 const now=Date.now();ctx.syncCams(now);flush();
 const victim=sources[1];
 document.hidden=true;victim.wrapper.remove();ctx.reconcileInactiveCams();
 assert.equal(ctx.cams.size,11);assert.equal(victim.video.srcObject,null);
 document.hidden=false;ctx.syncCams(now+6000);ctx.layoutCams();flush();
 assert.equal(ctx.cams.size,11);
 for(const cam of ctx.cams.values())assert.ok(cam.node.style.width.endsWith('px'));
 cleanup.forEach(fn=>fn());
});

function fluidFixture(storage=new Map()){
 const f=fixture(storage),{ctx,window,flush}=f;window.devicePixelRatio=1;ctx.cameraQuality='full';ctx.pinchMode=true;
 const rects=[[0,0,8,6],[8,0,8,4],[8,4,8,4],[0,6,4,3],[4,6,4,3],[0,9,4,3],...[1,2,3,4,5,6].map(n=>[n,0,1,1])];
 const key=window.DZVFluidLayout.storageKey(ctx.roomPath);
 if(!storage.has(key))storage.set(key,JSON.stringify(rects.map(([x,y,w,h],i)=>['u:user'+i,{x,y,w,h}])));
 ctx.users.get('11').guest=1;ctx.users.get('11').username='guest';
 ctx.syncCams(Date.now());flush();
 const cam=i=>ctx.cams.get(f.sources[i].video),rect=c=>['left','top','width','height'].map(k=>parseFloat(c.node.style[k]));
 const center=c=>{const [x,y,w,h]=rect(c);return{x:x+w/2,y:y+h/2};};
 const e=(c,p,id=1,type='mouse',t=c.video)=>({target:t,clientX:p.x,clientY:p.y,pointerId:id,pointerType:type,button:0,preventDefault(){},stopPropagation(){}});
 const fire=(n,event)=>f.canvas.listeners[n]?.(event);
 const drag=(from,to)=>{fire('pointerdown',e(from,center(from)));fire('pointermove',e(from,to));flush();fire('pointerup',e(from,to));flush();};
 return {...f,cam,rect,center,e,fire,drag,key};
}
test('fluid gestures swap the exact slots, drop into free grid space, and ignore ranking and hover buttons',()=>{
 const f=fluidFixture(),{ctx,cam,rect,center,e,fire,drag,flush,canvas,cleanup}=f;
 const a=cam(0),b=cam(1),r0=rect(a),r1=rect(b);
 assert.equal(canvas.classList.contains('fluid-mode'),true);
 fire('pointerdown',e(a,center(a),1,'mouse',a.pmButton));assert.equal(canvas.captures.size,0);
 fire('pointerdown',e(a,center(a)));assert.equal(a.node.classList.contains('fluid-held'),true);
 fire('pointermove',e(a,center(b)));flush();assert.equal(b.node.classList.contains('fluid-target'),true);assert.match(a.node.style.transform,/translate3d/);
 fire('pointerup',e(a,center(b)));assert.deepEqual(rect(a),r1);assert.deepEqual(rect(b),r0);assert.equal(a.node.style.transform,'');
 const c=cam(5),old=rect(c);drag(c,{x:1000,y:700});assert.notDeepEqual(rect(c),old);assert.ok(rect(c)[0]>600);
 const stable=[...ctx.cams.values()].filter(c=>!c.fluidAvatar).map(c=>[c.seq,rect(c)]);ctx.order.reverse();ctx.layoutCams();flush();assert.deepEqual([...ctx.cams.values()].filter(c=>!c.fluidAvatar).map(c=>[c.seq,rect(c)]),stable);
 assert.equal(f.sources.every(({video,stream})=>video.srcObject===stream&&ctx.cams.get(video).video===video),true);
 cleanup.slice().reverse().forEach(fn=>fn());
});
test('pinch in place resizes and collapses video without pausing audio, avatar restores, disabling returns native smart grid',()=>{
 const f=fluidFixture(),{ctx,cam,rect,center,e,fire,flush,canvas,cleanup}=f;
 const a=cam(0),initial=rect(a);const p=center(a);const p1={x:p.x-40,y:p.y},p2={x:p.x+40,y:p.y};
 const count=()=>[...ctx.cams.values()].filter(c=>c.fluidAvatar).length;
 const before=count();fire('pointerdown',e(a,p1,1,'touch'));fire('pointerdown',e(a,p2,2,'touch'));fire('pointermove',e(a,{x:p.x-75,y:p.y},1,'touch'));fire('pointermove',e(a,{x:p.x+75,y:p.y},2,'touch'));flush();assert.ok(rect(a)[2]>initial[2]);assert.ok(count()>before);
 fire('pointercancel',e(a,p1,1,'touch'));assert.deepEqual(rect(a),initial);assert.equal(count(),before);
 // Shrink selected very far, then recover using the visible avatar button.
 fire('pointerdown',e(a,p1,1,'touch'));fire('pointerdown',e(a,p2,2,'touch'));fire('pointermove',e(a,{x:p.x-3,y:p.y},1,'touch'));fire('pointermove',e(a,{x:p.x+3,y:p.y},2,'touch'));flush();
 fire('pointerup',e(a,{x:p.x-3,y:p.y},1,'touch'));fire('pointerup',e(a,{x:p.x+3,y:p.y},2,'touch'));assert.equal(a.fluidAvatar,true);assert.equal(a.video.style.display,'none');assert.equal(a.video.srcObject,f.sources[0].stream);
 // The analyser still samples the avatar even though its camera node is hidden.
 let sampled=0;a.analyser={getByteTimeDomainData:levels=>{sampled++;levels.fill(255);}};a.levels=new Uint8Array(32);ctx.sampleVoice(Date.now());assert.equal(sampled,1);assert.equal(a.speaking,true);
 const rail=canvas.children.find(n=>n.className==='fluid-avatar-rail');const button=rail.children[0].children.find(n=>n.title==='Restore camera: User 0');assert.ok(button);button.listeners.click();assert.equal(a.fluidAvatar,false);assert.equal(a.video.style.display,'block');
 ctx.pinchMode=false;ctx.layoutCams();flush();assert.equal(rail.hidden,true);assert.equal(canvas.classList.contains('fluid-mode'),false);assert.ok([...ctx.cams.values()].every(c=>!c.node.hidden&&!c.fluidAvatar));
 cleanup.slice().reverse().forEach(fn=>fn());
});
test('custom positions persist per room, guest layout stays session-only, hide/disconnect and reset clean up',()=>{
 const f=fluidFixture(),{ctx,cam,rect,center,drag,flush,storage,key,cleanup,canvas}=f;
 drag(cam(0),center(cam(1)));const a=rect(cam(0)),b=rect(cam(1));const saved=JSON.parse(storage.get(key));assert.ok(saved.slots.length);assert.ok(saved.preferences.every(([id])=>id.startsWith('u:')&&id!=='u:guest'));
 const g=fluidFixture(storage);assert.deepEqual(g.rect(g.cam(0)),a);assert.deepEqual(g.rect(g.cam(1)),b);
 ctx.hiddenUsers.add('0');ctx.emit('people');flush();assert.equal(cam(0).node.hidden,true);ctx.hiddenUsers.delete('0');ctx.emit('people');flush();assert.equal(cam(0).node.hidden,false);
 // An avatar disconnects, and the original stream/anchor is released (no leaked chip).
 const victim=cam(6);assert.equal(victim.fluidAvatar,true);f.sources[6].wrapper.remove();ctx.syncCams(Date.now()+5000);flush();assert.equal(ctx.cams.has(victim.video),false);assert.equal(victim.video.srcObject,null);
 const rail=canvas.children.find(n=>n.className==='fluid-avatar-rail');assert.ok(!rail.children[0].children.some(n=>n.title==='Restore camera: User 6'));
 ctx.fluidCamera.reset();flush();assert.equal(storage.get(key),'[]');assert.notDeepEqual(rect(cam(0)),a);
 g.cleanup.slice().reverse().forEach(fn=>fn());cleanup.slice().reverse().forEach(fn=>fn());
});
test('fluid desktop resizing, keyboard swap, inactive cancellation and width/profile change are safe',()=>{
 const f=fluidFixture(),{ctx,cam,rect,center,e,fire,flush,canvas,document,cleanup}=f;
 const a=cam(0),b=cam(1),ar=rect(a),br=rect(b);let prevented=false;
 fire('wheel',{...e(a,center(a)),shiftKey:false,deltaY:-100,preventDefault(){prevented=true;}});assert.equal(prevented,false);assert.deepEqual(rect(a),ar);
 fire('keydown',{...e(a,center(a),1,'mouse',a.node),key:'ArrowRight',preventDefault(){prevented=true;}});assert.equal(prevented,true);assert.deepEqual(rect(a),br);assert.deepEqual(rect(b),ar);
 fire('wheel',{...e(a,center(a)),shiftKey:true,deltaY:-100});assert.ok(rect(a)[2]*rect(a)[3]>br[2]*br[3]);
 const before=rect(a),p=center(a);fire('pointerdown',e(a,{x:p.x-20,y:p.y},1,'touch'));fire('pointerdown',e(a,{x:p.x+20,y:p.y},2,'touch'));fire('pointermove',e(a,{x:p.x+70,y:p.y},2,'touch'));flush();
 document.hidden=true;ctx.fluidCamera.cancel();document.hidden=false;ctx.layoutCams();flush();assert.deepEqual(rect(a),before,'tab hide rolls back uncommitted pinch');
 canvas.clientWidth=350;canvas.clientHeight=250;ctx.cameraQuality='performance';ctx.layoutCams();flush();assert.ok([...ctx.cams.values()].some(c=>c.fluidAvatar));
 const rail=canvas.children.find(n=>n.className==='fluid-avatar-rail');
 assert.equal(rail.hidden,false);assert.ok(!rail.style.left&&!rail.style.top&&!rail.style.width,'avatar rail has CSS anchors rather than stale pixel positions');
 assert.equal(rail.style.height,'56px');
 for(const c of ctx.cams.values())if(!c.fluidAvatar){const [x,y,w,h]=rect(c);assert.ok(x>=0&&y>=0&&x+w<=350&&y+h<=250);}
 ctx.pinchMode=false;ctx.layoutCams();flush();ctx.pinchMode=true;ctx.layoutCams();flush();assert.ok(canvas.classList.contains('fluid-mode'));cleanup.slice().reverse().forEach(fn=>fn());
});
test('precision touchpad pinch coalesces small ctrl-wheel deltas and persists only after idle',()=>{
 const f=fluidFixture(),{ctx,cam,rect,center,e,fire,flush,frames,timers,storage,key,cleanup}=f;
 const a=cam(0),old=rect(a),saved=storage.get(key),p=center(a);
 for(let i=0;i<12;i++)fire('wheel',{...e(a,p),ctrlKey:true,deltaY:-5,deltaMode:0});
 assert.equal(frames.size,1);assert.equal(timers.size,1);flush();assert.ok(rect(a)[2]>old[2]);assert.equal(storage.get(key),saved);
 const pending=[...timers.values()];timers.clear();pending.forEach(fn=>fn());assert.notEqual(storage.get(key),saved);
 assert.equal(ctx.cams.size,12);cleanup.slice().reverse().forEach(fn=>fn());
});
test('center minimize button moves a camera to the shared avatar bar without changing audio or stream',()=>{
 const {ctx,sources,canvas,flush,cleanup}=fixture();
 ctx.syncCams(Date.now());flush();
 const cam=ctx.cams.get(sources[1].video),stream=cam.video.srcObject;
 let nativeCalls=0;ctx.toggleUserHidden=()=>nativeCalls++;
 assert.ok(cam.centerActions.children.some(p=>p.children.includes(cam.hideButton)));
 assert.deepEqual(cam.centerActions.children.map(p=>p.getAttribute('aria-label')),['Room actions','Game actions','Camera votes']);
 cam.speaking=true;
 cam.hideButton.listeners.click({preventDefault(){},stopPropagation(){}});flush();
 assert.equal(cam.manualCollapsed,true);assert.equal(cam.node.hidden,true);assert.equal(cam.video.srcObject,stream);assert.equal(nativeCalls,0);
 const ranked=canvas.children.find(n=>n.className?.includes('ranked-avatar-rail'));
 assert.equal(ranked.hidden,false);const button=ranked.children[0].children[0];
 assert.equal(button.title,'Show User 1 camera');
 assert.ok(button.classList.contains('speaking'),'regular minimized camera retains speaking state');
 assert.equal(button.style['--voice-color'],'#4ade80');
 assert.ok(!button.children.some(n=>n.className==='avatar-voice-mark'));
 ctx.pinchMode=true;ctx.layoutCams();flush();
 assert.equal(ranked.hidden,true);const rail=canvas.children.find(n=>n.className==='fluid-avatar-rail');
 assert.equal(rail.hidden,false);
 const collapsed=rail.children[0].children.find(n=>n.className?.includes('hidden-camera-avatar'));
 assert.ok(collapsed);assert.ok(collapsed.classList.contains('speaking'));
 assert.equal(collapsed.style['--voice-color'],'#4ade80');
 cam.speaking=false;ctx.fluidCamera.speaker(cam);assert.ok(!collapsed.classList.contains('speaking'));
 collapsed.listeners.click();flush();
 assert.equal(cam.manualCollapsed,false);assert.equal(cam.video.srcObject,stream);assert.equal(nativeCalls,0);
 ctx.pinchMode=false;ctx.layoutCams();flush();assert.equal(cam.node.hidden,false);
 cleanup.forEach(f=>f());
});

test('new broadcasts bypass cached discovery and reconnect reuses fresh native video, not stale adopted one',()=>{
 const {ctx,document,sources,cleanup,flush,timers}=fixture();
 const now=Date.now(),prior=sources[1];
 ctx.syncCams(now);flush();
 // Native lifecycle event is emitted before the site handles unsubscribe/quit.
 ctx.emit('broadcast',{stumble:'quit',handle:'1'});
 assert.equal(ctx.cams.has(prior.video),false);
 assert.equal(prior.video.parentNode,prior.wrapper,'native removal can find its original video');
 assert.equal(prior.video.srcObject,prior.stream,'handback leaves media untouched');
 prior.wrapper.remove();ctx.users.delete('1');ctx.usersVersion++;
 // A returning user gets a fresh video and a different session handle.
 const Wrapper=prior.wrapper.constructor,newWrapper=new Wrapper('div'),newVideo=new Wrapper('video');
 newVideo.setAttribute('video-id','99');const newStream={id:'return',active:true,getTracks:()=>[{readyState:'live'}],getAudioTracks:()=>[]};
 newVideo.srcObject=newStream;newWrapper.append(newVideo);document.body.append(newWrapper);
 sources.push({video:newVideo,wrapper:newWrapper,stream:newStream});
 ctx.users.set('99',{username:'user1',nick:'Returned',guest:0});ctx.usersVersion++;
 ctx.emit('roster');ctx.emit('broadcast',{stumble:'producers',producers:[{handle:'99',kind:['video']}]});
 assert.equal(timers.size,1,'broadcast bursts coalesce');
 ctx.syncCams(now+100);flush();
 assert.equal(ctx.cams.get(newVideo).owner,'99');assert.equal(newVideo.srcObject,newStream);
 assert.equal(ctx.cams.has(prior.video),false);assert.equal(ctx.cams.size,12);
 // A native video can be inserted before its stream is attached.
 const laterWrapper=new Wrapper('div'),laterVideo=new Wrapper('video');laterVideo.setAttribute('video-id','100');
 laterWrapper.append(laterVideo);document.body.append(laterWrapper);sources.push({video:laterVideo,wrapper:laterWrapper});
 ctx.users.set('100',{username:'newuser',nick:'New',guest:0});ctx.usersVersion++;
 ctx.emit('broadcast',{stumble:'join',handle:'100'});ctx.syncCams(now+200);flush();
 assert.equal(ctx.cams.has(laterVideo),false);
 laterVideo.srcObject={id:'later',active:true,getTracks:()=>[{readyState:'live'}],getAudioTracks:()=>[]};
 ctx.syncCams(now+300);flush();
 assert.equal(ctx.cams.get(laterVideo).owner,'100');
 cleanup.slice().reverse().forEach(fn=>fn());
});


test('precision touchpad pinch over a visible camera button resizes, while ordinary clicks remain actions',()=>{
 const f=fluidFixture(),{cam,rect,center,e,fire,flush,canvas,cleanup}=f;
 const a=cam(0),initial=rect(a),p=center(a);
 fire('pointerdown',e(a,p,1,'mouse',a.pmButton));assert.equal(canvas.captures.size,0);
 let prevented=0;
 for(let i=0;i<12;i++)fire('wheel',{...e(a,p,1,'mouse',a.pmButton),ctrlKey:true,deltaY:-5,preventDefault(){prevented++;}});
 flush();assert.equal(prevented,12);assert.ok(rect(a)[2]>initial[2]);
 cleanup.slice().reverse().forEach(fn=>fn());
});


test('two-finger pinch may begin on a camera action button without stealing a single tap',()=>{
 const f=fluidFixture(),{cam,rect,center,e,fire,flush,canvas,cleanup}=f;
 const a=cam(0),old=rect(a),p=center(a),left={x:p.x-30,y:p.y},right={x:p.x+30,y:p.y};
 fire('pointerdown',e(a,left,1,'touch',a.pmButton));assert.equal(canvas.captures.size,0);
 fire('pointerup',e(a,left,1,'touch',a.pmButton));assert.equal(canvas.captures.size,0);
 fire('pointerdown',e(a,left,1,'touch',a.pmButton));
 fire('pointerdown',e(a,right,2,'touch',a.voteUp));assert.equal(canvas.captures.size,2);
 fire('pointermove',e(a,{x:p.x-80,y:p.y},1,'touch'));fire('pointermove',e(a,{x:p.x+80,y:p.y},2,'touch'));
 flush();assert.ok(rect(a)[2]>old[2]);cleanup.slice().reverse().forEach(fn=>fn());
});
test('Full size tiles stay separate on resize and only use nick colours for voice',()=>{
 const {ctx,canvas,flush,sources}=fixture();
 ctx.users.get('1').namebackgroundcolor='#be2378';
 ctx.cameraQuality='full';ctx.syncCams(Date.now());flush();
 const cam=ctx.cams.get(sources[1].video);
 assert.equal(cam.node.style['--voice-color'],'#be2378');
 assert.ok(!cam.label.style.backgroundColor);
 for(const [w,h] of [[1920,1080],[375,821],[1133,643],[320,200],[1920,1080]]){
  canvas.clientWidth=w;canvas.clientHeight=h;ctx.layoutCams();flush();
  const placed=[];
  for(const {node} of ctx.cams.values()){
   const [x,y,width,height]=['left','top','width','height'].map(k=>parseFloat(node.style[k]));
   assert.ok(x>=0&&y>=0&&width>0&&height>0&&x+width<=w&&y+height<=h);
   for(const t of placed)assert.ok(x>=t.right||y>=t.bottom||x+width<=t.x||y+height<=t.y);
   placed.push({x,y,right:x+width,bottom:y+height});
  }
 }
});
