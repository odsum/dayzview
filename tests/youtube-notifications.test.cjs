const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../command-prefix.js'), chat=fs.readFileSync(require.resolve('../chat.js'),'utf8');
function fixture(){
 class Node{
  constructor(tag,cls='',text=''){this.tag=tag;this.className=cls;this.own=text;this.children=[];this.dataset={};this.style={};this.parent=null;this.scrollTop=0;}
  set textContent(value){this.own=String(value);this.children=[];}
  get textContent(){return this.own+this.children.map(n=>n.textContent).join('');}
  get isConnected(){return this.tag==='log'||!!this.parent?.isConnected;}
  get childElementCount(){return this.children.length;}
  get lastElementChild(){return this.children.at(-1);}
  get classList(){return {add:k=>{this.className+=' '+k;},remove:k=>{this.className=this.className.split(' ').filter(v=>v!==k).join(' ');},contains:k=>this.className.split(' ').includes(k)};}
  append(...nodes){for(let n of nodes){if(typeof n==='string')n=new Node('text','',n);n.remove();n.parent=this;this.children.push(n);}}
  prepend(n){n.remove();n.parent=this;this.children.unshift(n);}
  remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}}
  replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
  querySelectorAll(query){const match=n=>query.startsWith('.')?n.classList.contains(query.slice(1)):n.tag===query;return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(query)]);}
  querySelector(q){return this.querySelectorAll(q)[0]??null;}
 }
 const users=new Map([['11',{nick:'DJ Alice',username:'alice',avatar:'/profile/alice/cached/small_avatar.webp'}],['22',{nick:'Boss Bob',username:'bob',avatar:'/profile/bob/cached/small_avatar.webp'}]]);
 const log=new Node('log'),events=new Map();
 let time=10000;class Clock extends Date{static now(){return time;}}
 const ctx={users,el:(...a)=>new Node(...a),node:(tag,cls,id,user)=>{let n=new Node(tag,cls);n.dataset.id=id;if(user)n.dataset.user=user;return n;},native:{member:h=>users.get(h),color:()=>null},icon:k=>new Node('icon',k),
 ui:{log},F:()=>({gamePrefix:'$'}),youtube:{current:{queueid:'1',title:'Playing track',requester:'alice'},queue:[{queueid:'2',title:'Queued track',requester:'alice'}]},subscribe:(k,f)=>events.set(k,f),onCleanup(){},nameOf:h=>users.get(String(h))?.nick,statsOf:()=>({msgs:0})};
 vm.runInNewContext(chat,{window:{__SUI_CTX:ctx,DZVCommandText:P},location:{origin:'https://stumblechat.com'},Date:Clock,URL});
 return {ctx,log,users,moderate:m=>events.get('moderation')(m),quit:h=>{const u=users.get(h);users.delete(h);events.get('room')('quit',u.nick,h,u);},advance:ms=>time+=ms,system:text=>events.get('chat')({stumble:'sysmsg',text}),frame:m=>events.get('youtube')({stumble:'youtube',...m}),message:text=>events.get('chat')({stumble:'msg',handle:'11',text})};
}
test('server add notice shows roster avatar and track; matching structured echo updates rather than duplicates',()=>{
 const h=fixture();
 h.system('DJ Alice (alice:11) has added YouTube track:\nQueued track');
 const card=h.log.children[0];
 assert.equal(card.dataset.type,'add');assert.equal(card.dataset.user,'11');
 assert.match(card.textContent,/DJ Alice added a video.*Queued track/);
 assert.equal(card.querySelector('.youtube-avatar').querySelector('img').src,'https://stumblechat.com/profile/alice/cached/small_avatar.webp');
 h.frame({type:'add',queueid:2,handle:11,title:'Queued track'});
 assert.equal(h.log.children.length,1);
 h.frame({type:'add',queueid:3,handle:22,title:'Queued track'});
 assert.equal(h.log.children.length,2,'different users adding same title are separate actions');
 assert.match(h.log.children[0].textContent,/Boss Bob added a video/);
});
test('structured removal takes title from queue but avatar/identity from remover, never original requester',()=>{
 const h=fixture();
 h.frame({type:'remove',id:2,handle:22});
 const card=h.log.children[0];
 assert.equal(card.dataset.type,'remove');assert.equal(card.dataset.user,'22');
 assert.match(card.textContent,/Boss Bob removed a video.*Queued track/);
 assert.equal(card.querySelector('.youtube-avatar').querySelector('img').src,'https://stumblechat.com/profile/bob/cached/small_avatar.webp');
 h.system('Boss Bob (bob) has removed YouTube track:\nQueued track');
 assert.equal(h.log.children.length,1);
});
test('anonymous removal upgraded when native system notice arrives; never attributes to queued user without evidence',()=>{
 const h=fixture();h.frame({type:'remove',id:2});
 assert.match(h.log.children[0].textContent,/Removed from YouTube playlist.*Queued track/);
 assert.equal(h.log.children[0].querySelector('.youtube-avatar'),null);
 assert.equal(h.log.children[0].dataset.user,undefined);
 h.system('Boss Bob (bob) has removed "Queued track" from the YouTube playlist.');
 assert.equal(h.log.children.length,1);
 assert.match(h.log.children[0].textContent,/Boss Bob removed a video/);
 assert.equal(h.log.children[0].dataset.user,'22');
});
test('native stop.text removal, unknown nickname fallback and same-title independent actions',()=>{
 const h=fixture();
 h.frame({type:'stop',text:'Boss Bob (bob) has removed YouTube track:\nPlaying track'});
 assert.equal(h.log.children[0].dataset.type,'remove');assert.match(h.log.children[0].textContent,/Boss Bob removed a video.*Playing track/);
 h.system('Visitor has added YouTube track: Unknown song');
 assert.equal(h.log.children[0].querySelector('.youtube-avatar-fallback').textContent,'V');
 assert.equal(h.log.children[0].querySelector('img'),null);
 h.system('Visitor has added YouTube track: Unknown song');
 assert.equal(h.log.children.length,3,'same-source requests need not be duplicates');
 h.frame({type:'stop',text:'Playback stopped'});assert.equal(h.log.children[0].dataset.type,'stop');
 h.frame({type:'stop',text:'Boss Bob (bob) has stopped YouTube.'});assert.equal(h.log.children[0].dataset.user,'22');assert.match(h.log.children[0].textContent,/Boss Bob stopped YouTube/);
});
test('native numeric/string avatar flag resolves using lower-case profile username',()=>{
 const h=fixture();h.users.get('11').avatar='1';h.users.get('11').username='ALICE';
 h.system('DJ Alice (ALICE) has added YouTube track: Example');
 assert.equal(h.log.children[0].querySelector('img').src,'https://stumblechat.com/profile/alice/cached/small_avatar.webp');
});
test('system parser supports native removal variants and never turns ordinary chat into a playlist action',()=>{
 const h=fixture(),p=h.ctx.youtubeSystemAction;
 assert.equal(p('DJ Alice has removed a track from the YouTube playlist: Example').type,'remove');
 assert.equal(p('DJ Alice has removed YouTube track: Example').title,'Example');
 assert.equal(p('DJ Alice (alice:11) has added YouTube track: Example').actor.handle,'11');
 h.ctx.selfHandle='22';
 assert.equal(p('You has added YouTube track: Example').actor.handle,'22');
 assert.equal(p('DJ Alice removed Example from the YouTube playlist.').title,'Example');
 assert.equal(p('YouTube track removed by DJ Alice: Example').name,'DJ Alice');
 assert.equal(p('DJ Alice removed a track from a SoundCloud playlist'),null);
 h.message('DJ Alice has added YouTube track: Fake track');
 assert.equal(h.log.children[0].className,'msg');
});
test('socket consumes only playlist responses on custom room socket; normal native view, other sockets and play frames pass',()=>{
 class Socket{
  constructor(){this.readyState=1;this.events=new Map();}
  addEventListener(k,f,options){this.events.set(k,f);if(k==='message')assert.equal(options?.capture,true);}
  send(){}
  deliver(m){let stopped=false;this.events.get('message')?.({data:JSON.stringify(m),stopImmediatePropagation(){stopped=true;}});return stopped;}
 }
 const events=[],ctx={users:new Map(),SUI:{frames:[]},selfHandle:null,roomSocket:null,seen:{},outSeen:{},listeners:new Set(),activity:new Map(),usersVersion:0,statsOf(){},emit:(...a)=>events.push(a),onCleanup(){},youtube:{}};
 const window={__SUI_CTX:ctx,WebSocket:Socket};
 vm.runInNewContext(fs.readFileSync(require.resolve('../socket.js'),'utf8'),{window,document:{querySelector:()=>null,querySelectorAll:()=>[],documentElement:{}},MutationObserver:class{observe(){}disconnect(){}},setTimeout:()=>0,clearTimeout(){},WebSocket:Socket,Date});
 const room=new window.WebSocket(),other=new window.WebSocket();
 room.deliver({stumble:'joined',self:{handle:'me'},userlist:[]});
 assert.equal(room.deliver({stumble:'youtube',type:'playlist',tracks:[]}),true);
 assert.equal(events.at(-1)[0],'youtube');assert.equal(events.at(-1)[1].type,'playlist');
 assert.equal(room.deliver({stumble:'youtube',type:'play',id:'ABCDEFGHIJK'}),false);
 assert.equal(other.deliver({stumble:'youtube',type:'playlist',tracks:[]}),false);
 ctx.nativeView=true;
 assert.equal(room.deliver({stumble:'youtube',type:'playlist',tracks:[]}),false);
 ctx.isCustomYoutubeRequest=ws=>ws===room;
 assert.equal(room.deliver({stumble:'youtube',type:'playlist',tracks:[]}),true,'custom pending reply must not overwrite a native settings modal');
});
test('late-mounted native modal observer dismisses only custom YouTube search without switching view',()=>{
 const modes=[],observers=[];
 let title='',visible=false,closed=0,closeWorks=true;
 const root={},back={classList:{contains:k=>k==='visible'&&visible},parentElement:root},modal={parentElement:back,closest:()=>null,getBoundingClientRect:()=>({width:100,height:90})};
 const close={dispatchEvent:e=>{assert.equal(e.type,'pointerup');closed++;if(closeWorks)visible=false;}};
 const doc={documentElement:root,getElementById:id=>id==='modal'?modal:id==='modal-back'?back:id==='modal-exit'?close:null,querySelector:q=>q==='#modal > #title > p'?{textContent:title}:null,querySelectorAll:()=>[]};
 const ctx={users:new Map(),cams:new Map(),store:{get:(k,d)=>d},subscribe(){},onCleanup(){},youtube:{},showNative:show=>{modes.push(show);ctx.nativeView=show;}};
 const window={__SUI_CTX:ctx};
 vm.runInNewContext(fs.readFileSync(require.resolve('../native.js'),'utf8'),{window,document:doc,getComputedStyle:()=>({display:visible?'block':'none',visibility:'visible',opacity:1}),MutationObserver:class{constructor(f){observers.push(f);}observe(){}disconnect(){}},PointerEvent:class{constructor(type){this.type=type;}},CSS:{escape:String},HTMLMediaElement:class{}});
 const sync=observers[0];
 title='YouTube Search';visible=true;sync();assert.equal(closed,1);assert.equal(visible,false);assert.deepEqual(modes,[]);
 sync();title='YouTube Search';visible=true;closeWorks=false;sync();sync();assert.equal(closed,2,'failed native dismiss is not retried in a loop');assert.deepEqual(modes,[]);
 visible=false;sync();title='Media settings';visible=true;sync();assert.deepEqual(modes,[true]);
 title='YouTube Search';sync();assert.equal(closed,2,'deliberate native view is preserved');
 visible=false;sync();assert.deepEqual(modes,[true,false]);
});
test('moderation notice resolves moderator and recently departed victim avatars and never attributes ordinary chat',()=>{
 const h=fixture();h.quit('22');
 h.system('Boss Bob (bob:22) has been banned by DJ Alice (alice:11).');
 const card=h.log.children[0];assert.equal(card.dataset.type,'banned');
 assert.match(card.textContent,/Boss Bob was banned.*By DJ Alice/);
 const imgs=card.querySelectorAll('img');assert.equal(imgs.length,2);
 assert.match(imgs[0].src,/\/alice\//);assert.match(imgs[1].src,/\/bob\//);
 h.moderate({stumble:'ban',actorHandle:'11',targetHandle:'22'});assert.equal(h.log.children.filter(n=>n.dataset.type==='banned').length,1);
 h.message('Boss Bob was kicked by DJ Alice.');assert.equal(h.log.children[0].className,'msg');
});
test('kick and ban without an identified actor never guess from the target',()=>{
 const h=fixture();h.moderate({stumble:'kick',handle:'22'});
 assert.match(h.log.children[0].textContent,/Boss Bob was kicked.*Moderator not identified/);
 h.system('DJ Alice kicked Boss Bob from the room.');
 assert.match(h.log.children[0].textContent,/Boss Bob was kicked.*By DJ Alice/);
 assert.equal(h.log.children.length,1);
});
test('confirmed camera close has actor and target; ordinary messages and connection closure are not moderation',()=>{
 const h=fixture();h.system("DJ Alice closed Boss Bob's camera.");
 assert.equal(h.log.children[0].dataset.type,'camera closed');
 assert.match(h.log.children[0].textContent,/Boss Bob · Camera closed.*By DJ Alice/);
 h.moderate({stumble:'close',actorHandle:'11',targetHandle:'22'});
 assert.equal(h.log.children.filter(n=>n.dataset.type==='camera closed').length,1);
 h.moderate({stumble:'closed',handle:'22'});assert.equal(h.log.children.length,1);
 h.message("DJ Alice closed Boss Bob's camera.");assert.equal(h.log.children[0].className,'msg');
});
test('room feedback renders outside the game-notification card path',()=>{
 const h=fixture();
 h.ctx.showRoomNotice({label:'YouTube',ok:false,rows:['Close request failed.']});
 assert.match(h.log.children[0].className,/room-notice-card/);
 assert.doesNotMatch(h.log.children[0].className,/note-card/);
 assert.match(h.log.children[0].textContent,/YouTube.*Close request failed/);
});
test('normal message duration defaults to twenty seconds and respects custom setting',()=>{
 const h=fixture();h.message('hello');const row=h.log.children[0];
 assert.equal(h.ctx.expiry.get(row).at,30000);
 h.ctx.store={get:()=>45};h.message('hello again');assert.equal(h.ctx.expiry.get(h.log.children[0]).at,55000);
});
