// DOM model test: uses real controller + pure layout; no browser/RTC service needed.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
 const cleanup=[],frames=new Map(),events=new Map(),volumes=new Map();let seq=0,discoveries=0;
 class Element {
   constructor(tag){this.tag=tag;this.children=[];this.attributes=new Map();this.dataset={};this.hidden=false;this.style={setProperty:(k,v)=>this.style[k]=v};this.classes=new Set();this.classList={toggle:(c,on)=>on?this.classes.add(c):this.classes.delete(c),contains:c=>this.classes.has(c)};this.listeners={};}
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
 }
 const body=new Element('body'),canvas=new Element('div');canvas.clientWidth=1280;canvas.clientHeight=800;
 let sources=[];const track={readyState:'live'};
 for(let i=0;i<12;i++){
   const wrapper=new Element('div'),video=new Element('video');
   video.setAttribute('video-id',String(i));
   video.srcObject={id:'stream'+i,active:true,getTracks:()=>[track],getAudioTracks:()=>[]};
   wrapper.append(video);body.append(wrapper);sources.push({video,wrapper,stream:video.srcObject});
 }
 const document={body,hidden:false,createComment:()=>new Element('comment'),querySelectorAll(sel){
   assert.equal(sel,'video');discoveries++;return sources.filter(x=>x.video.parentNode===x.wrapper).map(x=>x.video);
 }};
 const users=new Map(sources.map((_,i)=>[String(i),{nick:'User '+i,username:'user'+i}]));
 const ctx={users,cams:new Map(),order:[...users.keys()],usersVersion:1,ui:{cams:canvas},cameraQuality:'performance',selfHandle:'0',cameraVotes:new Map(),hiddenUsers:new Set(),
   F:()=>({gamePrefix:'$'}),nameOf:h=>users.get(h)?.nick,roleOf:()=>null,statsOf:()=>null,scoreOf:()=>0,
   el:(t,c,txt)=>Object.assign(new Element(t),{className:c,textContent:txt??''}),node:()=>new Element('div'),
   icon:()=>new Element('svg'),iconButton:()=>new Element('button'),setIcon:(el,icon)=>el.dataset.icon=icon,setLabel:(el,label)=>el.title=label,
   userVolume:h=>volumes.get(String(h))??100,canModerateUser:()=>true,native:{selfHandle:()=>ctx.selfHandle},
   subscribe:(k,f)=>events.set(k,f),emit:k=>events.get(k)?.(),listen(){},onCleanup:f=>cleanup.push(f),
   gamePresence:new Map(),privateMessage:h=>ctx.lastPm=h
 };
 const window={__SUI_CTX:ctx,devicePixelRatio:2};const sandbox={window,document,requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id),getComputedStyle:()=>({}),console};
 for(const name of ['camera-layout.js','camera-presence.js','cams.js'])vm.runInNewContext(fs.readFileSync(require.resolve('../'+name),'utf8'),sandbox);
 const flush=()=>{const pending=[...frames];frames.clear();pending.forEach(([,f])=>f());};
 return {ctx,window,document,sources,canvas,volumes,cleanup,frames,flush,discoveries:()=>discoveries};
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
 cleanup.forEach(fn=>fn());
 assert.equal(ctx.cams.size,0);
 for(const {video,stream,wrapper} of sources){assert.equal(wrapper.children[0],video);assert.equal(video.srcObject,stream);}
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
