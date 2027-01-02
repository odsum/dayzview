const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync(require.resolve('../youtube.js'),'utf8');
const plain = v => JSON.parse(JSON.stringify(v));
function setup(session = new Map()){
 class Node {
   constructor(tag,cls='',txt=''){this.tag=tag;this.className=cls;this.own=txt;this.children=[];this.attrs={};this.dataset={};this.style={};this.events={};this.hidden=false;this.value='50';this.offsetHeight=64;this.offsetWidth=150;}
   get classList(){const node=this;return {contains:k=>node.className.split(' ').includes(k),toggle(k,b){const set=new Set(node.className.split(' '));if(b??!set.has(k))set.add(k);else set.delete(k);node.className=[...set].join(' ');},add(k){this.toggle(k,true);},remove(k){this.toggle(k,false);}};}
   get textContent(){return this.own+this.children.map(n=>n.textContent).join('');}
   set textContent(v){this.replaceChildren();this.own=String(v);}
   get firstChild(){return this.children[0];}
   setAttribute(k,v){this.attrs[k]=String(v);}
   removeAttribute(k){delete this.attrs[k];delete this[k];}
   getAttribute(k){return this.attrs[k]??null;}
   append(...nodes){nodes.forEach(n=>this.insertBefore(n,null));}
   insertBefore(n,b){if(n===b)return;n.remove();n.parentElement=this;const idx=this.children.indexOf(b);if(idx<0)this.children.push(n);else this.children.splice(idx,0,n);}
   replaceChildren(...kids){for(const n of this.children)n.parentElement=null;this.children=[];this.own='';this.append(...kids);}
   replaceWith(n){const p=this.parentElement;if(p){p.insertBefore(n,this);this.remove();}}
   remove(){if(this.parentElement){const p=this.parentElement;p.children=p.children.filter(n=>n!==this);this.parentElement=null;}}
   addEventListener(k,f){this.events[k]=f;}
   click(){this.onclick?.({preventDefault(){}});}
   focus(){this.focused=true;}
   matches(){return false;}
   getBoundingClientRect(){return {height:this.hidden?0:30,top:160,left:0,width:62};}
   querySelectorAll(s){const match=n=>s[0]==='.'?n.classList.contains(s.slice(1)):n.tag===s;return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(s)]);}
   querySelector(s){return this.querySelectorAll(s)[0]??null;}
 }
 const listeners=new Map(), sent=[], timers=new Map(), cleanups=[];
 let now=20000, seq=0;
 const advance=ms=>{const target=now+ms;for(;;){const next=[...timers].filter(([,x])=>x.at<=target).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;timers.delete(next[0]);next[1].fn();}now=target;};
 class Clock extends Date {static now(){return now;}}
 const slider=new Node('input');slider.value='100';
 const document={hidden:false,getElementById:id=>id==='youtube-volume-slider'?slider:null,querySelector:()=>null,createElementNS:(ns,tag)=>new Node(tag)};
 const notices=[],statuses=[],ctx={el:(...a)=>new Node(...a),clamp:(v,lo=0,hi=100)=>Math.max(lo,Math.min(hi,Number(v))),users:new Map([['1',{nick:'Me',username:'me'}],['4',{nick:'DJ',username:'dj'}]]),selfHandle:'1',roomSocket:{readyState:1,send:data=>sent.push(JSON.parse(data))},
  subscribe:(k,f)=>{const list=listeners.get(k)||[];list.push(f);listeners.set(k,list);},emit:(k,...a)=>{for(const f of listeners.get(k)||[])f(...a);},
  listen:(node,k,f)=>{node.events??={};node.events[k]=f;},onCleanup:f=>cleanups.push(f),
  timeout:(fn,ms)=>{timers.set(++seq,{fn,at:now+ms});return seq;},clear:id=>timers.delete(id),
  showNotice:notice=>notices.push(notice),
  createAvatar:(name,user,cls)=>{const node=new Node('span',cls);node.dataset.username=user.username;node.dataset.avatar=String(user.avatar??'');return node;},
  iconButton:(name,label,cls)=>{const n=new Node('button',cls);n.title=label;n.dataset.icon=name;return n;},setIcon:(n,k)=>n.dataset.icon=k,setLabel:(n,l)=>n.title=l};
 let actual=100;
 const player={getVolume:()=>actual,setVolume:v=>{actual=v;},getCurrentTime:()=>45};
 const window={__SUI_CTX:ctx,YouTubePlayer:player};
 vm.runInNewContext(src,{window,document,Date:Clock,sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)}});
 const ui=ctx.buildYoutube(), slot=new Node('div','rail-slot');slot.getBoundingClientRect=()=>({height:600,top:0});slot.append(ui.rail,ui.flyouts);
 ui.setAccess(true);
 const frame=(type,body={})=>{ctx.emit('youtube',{stumble:'youtube',type,...body});ctx.tickYoutube(now);};
 ctx.subscribe('youtube-status',status=>statuses.push(status));
 return {ctx,ui,slot,document,window,slider,player,advance,frame,sent,session,notices,statuses,get volume(){return actual;}};
}
const track=(queueid,title,username,id)=>({queueid,title,username,duration:120,...(id?{thumbnail:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}:{})});
test('native playlist request uses room websocket; queueid-only tracks render and first row is current',()=>{
 const h=setup();h.advance(300);
 assert.deepEqual(h.sent,[]);
 h.ui.setExpanded(true);h.ui.setPlaylistActive(true);
 h.ui.section.querySelector('.yt-queue-head').children.at(-1).click();
 assert.deepEqual(h.sent,[{stumble:'youtube',type:'playlist'}]);
 h.ctx.requestYoutubePlaylist();assert.equal(h.sent.length,1,'only one in-flight refresh');
 h.frame('playlist',{tracks:[track(1,'Playing','alice','ABCDEFGHIJK'),track(2,'Next','bob'),track(3,'Next','carol','ZYXWVUTSRQP')]});
 assert.equal(h.ctx.youtube.current.title,'Playing');assert.equal(h.ctx.youtube.current.requester,'alice');
 assert.deepEqual(plain(h.ctx.youtube.queue.map(t=>t.queueid)),['2','3']);
 assert.equal(h.ui.section.querySelectorAll('.yt-item').length,2);
 assert.match(h.ui.section.querySelector('.yt-list').textContent,/Next.*bob.*Next.*carol/);
 assert.equal(h.ui.flyouts.querySelector('.yt-rail-notice').hidden,true);
 h.frame('playlist',{tracks:[track(1,'Playing','alice','ABCDEFGHIJK'),track(2,'Updated','bob')]});
 assert.equal(h.ui.section.querySelectorAll('.yt-item').length,1);assert.match(h.ui.section.querySelector('.yt-list').textContent,/Updated/);
 h.advance(3000);h.ctx.tickYoutube();h.ui.section.querySelector('.yt-remove').click();assert.deepEqual(h.sent.at(-1),{stumble:'youtube',type:'remove',id:2});
 h.frame('remove',{id:2});assert.equal(h.ctx.youtube.queue.length,0);
});
test('new playback notice uses queued requester and thumbnail, dedupes same queue ID, hides while expanded',()=>{
 const h=setup(), notice=h.ui.flyouts.querySelector('.yt-rail-notice');
 h.frame('play',{id:'ABCDEFGHIJK',queueid:1,title:'Title one',initial:true});assert.equal(notice.hidden,true);
 h.frame('playlist',{tracks:[track(1,'Title one','alice','ABCDEFGHIJK'),track(2,'Title two','bob','ZYXWVUTSRQP'),track(3,'Title two','carol','ZYXWVUTSRQP')]});
 h.frame('play',{id:'ZYXWVUTSRQP',queueid:2,title:'Title two',duration:120});
 assert.equal(notice.hidden,false);assert.match(notice.textContent,/Title two.*Queued by bob/);assert.equal(notice.querySelector('img').src,'https://i.ytimg.com/vi/ZYXWVUTSRQP/hqdefault.jpg');
 assert.deepEqual(plain(h.ctx.youtube.queue.map(t=>t.queueid)),['3']);
 h.advance(6000);h.frame('play',{id:'ZYXWVUTSRQP',queueid:2,title:'Title two'});h.advance(1100);assert.equal(notice.hidden,true);
 h.frame('play',{id:'ZYXWVUTSRQP',queueid:3,title:'Title two'});assert.match(notice.textContent,/carol/);
 h.ui.setExpanded(true);assert.equal(notice.hidden,true);
 h.frame('play',{id:'ABCDEFGHIJK',queueid:4,title:'Expanded'});assert.equal(notice.hidden,true);
 h.ui.setExpanded(false);assert.equal(notice.hidden,true);
 h.frame('play',{id:'ZYXWVUTSRQP',queueid:5,title:'New'});assert.match(notice.textContent,/Room playlist/);
 h.frame('playlist',{tracks:[track(5,'New','dave','ZYXWVUTSRQP')]});assert.match(notice.textContent,/Queued by dave/);
 h.frame('stop');assert.equal(notice.hidden,true);
});
test('fresh session default 20%, both range controls and native player sync, mute restores last level, track change retains zero',()=>{
 const h=setup(),range=h.ui.section.querySelector('.yt-volume'),quick=h.ui.flyouts.querySelector('.yt-rail-volume'),mute=h.ui.flyouts.querySelector('.ibtn');
 assert.equal(h.volume,20);assert.equal(range.value,'20');assert.equal(quick.value,'20');assert.equal(h.slider.value,'20');
 quick.value='37';quick.oninput();assert.equal(h.volume,37);assert.equal(range.value,'37');
 mute.click();assert.equal(h.volume,0);assert.equal(range.value,'0');assert.equal(quick.value,'0');
 let replacement=100;h.window.YouTubePlayer={getVolume:()=>replacement,setVolume:v=>replacement=v};
 h.frame('play',{id:'ABCDEFGHIJK',queueid:1,title:'Next'});assert.equal(replacement,0);
 mute.click();assert.equal(replacement,37);
 h.slider.value='12';h.document.events.input({target:h.slider});assert.equal(range.value,'12');assert.equal(quick.value,'12');
 assert.equal(setup(h.session).volume,12);assert.equal(setup().volume,20);
});
test('YouTube chat controls mute, set volume, skip tracks, and stop only the current requester track',()=>{
 const h=setup();
 assert.equal(h.ctx.youtubeControl('mute'),true);assert.equal(h.volume,0);
 assert.equal(h.ctx.youtubeControl('volume',42),true);assert.equal(h.volume,42);
 assert.equal(h.ctx.youtubeControl('volume',101),false);assert.equal(h.volume,42);
 assert.match(h.statuses.at(-1),/whole number/);
 h.frame('play',{id:'ABCDEFGHIJK',queueid:1,title:'Mine',username:'me'});
 h.ui.setAccess(false);
 assert.equal(h.ctx.youtubeControl('stop'),true);
 assert.deepEqual(h.sent.at(-1),{stumble:'youtube',type:'remove',id:1});
 assert.match(h.statuses.at(-1),/Stop requested/);assert.equal(h.notices.length,0);

 const other=setup();
 other.frame('play',{id:'ABCDEFGHIJK',queueid:2,title:'Theirs',username:'dj',handle:'4'});
 other.ui.setAccess(false);
 assert.equal(other.ctx.youtubeControl('stop'),false);
 assert.equal(other.sent.length,0);
 assert.match(other.statuses.at(-1),/track you started/);
 assert.equal(other.ctx.youtubeControl('next'),false);
 assert.equal(other.sent.length,0);
 assert.match(other.statuses.at(-1),/Operator role required/);assert.equal(other.notices.length,0);

 const operator=setup();
 operator.frame('play',{id:'ABCDEFGHIJK',queueid:3,title:'Playing',username:'dj',handle:'4'});
 assert.equal(operator.ctx.youtubeControl('next'),true);
 assert.deepEqual(operator.sent.at(-1),{stumble:'youtube',type:'remove',id:3});
});
test('requester metadata survives sparse playback frames and server add confirmations',()=>{
 const queued=setup();
 queued.frame('add',{queueid:4,title:'Queued by me',requester:'Me'});
 queued.frame('play',{title:'Queued by me'});
 assert.equal(queued.ctx.youtube.current.queueid,'4');
 assert.equal(queued.ctx.youtube.current.requesterHandle,'1');
 queued.ui.setAccess(false);
 assert.equal(queued.ctx.youtubeControl('stop'),true);
 assert.deepEqual(queued.sent.at(-1),{stumble:'youtube',type:'remove',id:4});

 const unknown=setup();
 unknown.frame('play',{queueid:6,title:'Requester unavailable'});
 unknown.ui.setAccess(false);
 assert.equal(unknown.ctx.youtubeControl('stop'),false);
 assert.match(unknown.statuses.at(-1),/requester details/);assert.equal(unknown.notices.length,0);

 const confirmed=setup();
 confirmed.ctx.youtubeSystemAction=(_text,_frame,identity)=>({
  type:'add',title:'Confirmed track',actor:{handle:identity.handle,name:'Me',user:{username:identity.username,nick:'Me'}}
 });
 assert.equal(confirmed.ctx.youtubeAdd('Confirmed track'),true);
 assert.equal(confirmed.statuses.at(-1),'Request sent to room.');
 confirmed.frame('play',{queueid:5,title:'Confirmed track'});
 confirmed.ctx.emit('chat',{stumble:'sysmsg',text:'You added a YouTube track: Confirmed track',handle:'1',username:'me'});
 assert.equal(confirmed.ctx.youtube.current.requesterHandle,'1');
 assert.equal(confirmed.statuses.at(-1),'Added to the YouTube playlist.');
 confirmed.advance(4000);
 assert.equal(confirmed.statuses.at(-1),'');

 const ambiguous=setup();
 ambiguous.frame('play',{queueid:7,title:'Duplicate title'});
 ambiguous.frame('add',{queueid:8,title:'Duplicate title',username:'dj',handle:'4'});
 ambiguous.ctx.youtubeSystemAction=()=>({
  type:'add',title:'Duplicate title',actor:{handle:'1',name:'Me',user:{username:'me',nick:'Me'}}
 });
 ambiguous.ctx.emit('chat',{stumble:'sysmsg',text:'You added Duplicate title'});
 ambiguous.ui.setAccess(false);
 assert.equal(ambiguous.ctx.youtube.current.requesterHandle,undefined);
 assert.equal(ambiguous.ctx.youtubeControl('stop'),false,'ambiguous titles must not grant ownership');

 const unanswered=setup();
 assert.equal(unanswered.ctx.youtubeAdd('No confirmation'),true);
 unanswered.advance(8000);
 assert.equal(unanswered.statuses.at(-1),'','request status clears instead of remaining stale');
});
test('hover volume, click-to-add field, link parsing, permission limits and collapse cleanup',()=>{
 const h=setup(),rail=h.ui.rail,fly=h.ui.flyouts.querySelector('.yt-rail-popover'),form=h.ui.flyouts.querySelector('.yt-quick-add');
 assert.equal(rail.tag,'button');assert.equal(rail.href,undefined);assert.equal(fly.hidden,true);
 rail.events.pointerenter();assert.equal(fly.hidden,false);assert.equal(form.hidden,true);
 rail.events.pointerleave();h.advance(181);assert.equal(fly.hidden,true);
 rail.click();assert.equal(form.hidden,false);assert.equal(form.querySelector('input').focused,true);
 form.querySelector('input').value='https://www.youtube.com/watch?v=ABCDEFGHIJK&t=10';
 form.onsubmit({preventDefault(){}});assert.deepEqual(h.sent[0],{stumble:'youtube',type:'add',id:'ABCDEFGHIJK',time:10});assert.equal(fly.hidden,true);
 h.advance(3000);h.ctx.tickYoutube();rail.click();form.querySelector('input').value='Song name';form.onsubmit({preventDefault(){}});assert.equal(h.sent[1].id,'Song name');
 h.ui.setAccess(false);rail.click();assert.equal(form.hidden,true);assert.equal(h.ui.flyouts.querySelector('.yt-permission').hidden,false);
 h.ui.setExpanded(true);assert.equal(fly.hidden,true);rail.click();assert.equal(fly.hidden,true);
});
test('collapsed Settings shares the existing news and camera HUD state and flyouts are outside sidebar clipping',()=>{
 const sidebar=fs.readFileSync(require.resolve('../sidebar.js'),'utf8'),theme=fs.readFileSync(require.resolve('../theme.js'),'utf8'),main=fs.readFileSync(require.resolve('../main.js'),'utf8');
 assert.match(sidebar,/notificationButton.onclick=railNews.onclick=toggleNotifications/);
 assert.match(sidebar,/railCamera.onclick=cameraInfoButton.onclick/);
 assert.match(sidebar,/for\(const button of \[cameraInfoButton,railCamera\]\)/);
 assert.match(theme,/\.side:not\(\.expanded\)\[data-section="settings"\] \.rail-quick-settings/);
 assert.match(main,/railSlot.append\(sidebar.flyouts\)/);
});

test('room join, collapsed playback, fleeting hover, add/remove and native return never request playlist',()=>{
 const h=setup();
 h.ctx.emit('reset');h.ui.setAccess(true);
 h.frame('play',{id:'ABCDEFGHIJK',queueid:1,title:'Initial',initial:true});
 h.ctx.emit('connection');
 h.advance(10000);
 h.ui.setExpanded(true);h.ui.setExpanded(false);
 h.ui.rail.click();h.ui.rail.click();
 h.ctx.emit('nativeView',true);h.ctx.emit('nativeView',false);
 h.frame('add',{queueid:2,title:'Pending',username:'dj'});
 h.frame('play',{id:'ZYXWVUTSRQP',queueid:2,title:'Pending'});
 h.ctx.youtubeSystemAction=()=>({type:'add'});
 h.ctx.emit('chat',{stumble:'sysmsg',text:'DJ has added YouTube track: a song'});
 h.frame('remove',{id:2});
 h.frame('stop',{text:'Playback stopped'});
 assert.equal(h.ctx.youtubeAdd('Example search'),true);
 h.advance(15000);
 assert.equal(h.sent.filter(m=>m.type==='playlist').length,0);
 assert.equal(h.sent.filter(m=>m.type==='add').length,1);
 assert.equal(h.ctx.youtube.loaded,false);
 assert.match(h.ui.section.querySelector('.yt-empty').textContent,/Refresh/);
 h.ui.setExpanded(true);h.ui.setPlaylistActive(true);
 assert.equal(h.ctx.requestYoutubePlaylist(),true);
 h.advance(5001);
 assert.equal(h.ctx.requestYoutubePlaylist(),false,'timeout backs off');h.advance(30000);
 assert.equal(h.ctx.requestYoutubePlaylist(),true,'manual retry after backoff');
 h.ctx.nativeView=true;
 assert.equal(h.ctx.requestYoutubePlaylist(),false);
});

test('only an explicit operator playlist tab loads once; changes and repeated expansion never auto-refresh',()=>{
 const h=setup(),count=()=>h.sent.filter(m=>m.type==='playlist').length;
 h.ctx.emit('reset');h.ui.setAccess(true);h.ctx.emit('connection');
 h.ui.setExpanded(true);h.advance(1000);assert.equal(count(),0);
 h.ui.setPlaylistActive(true);h.advance(249);assert.equal(count(),0);h.advance(1);assert.equal(count(),1);
 h.frame('playlist',{tracks:[track(1,'Playing','alice','ABCDEFGHIJK'),track(2,'Next','bob')]});
 h.frame('add',{queueid:3,title:'Third',username:'dj'});
 h.advance(20000);assert.equal(count(),1,'no automatic request after changes');
 h.ui.setExpanded(false);h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.advance(3000);assert.equal(count(),1);
 assert.equal(h.ctx.requestYoutubePlaylist(),true);
 assert.equal(h.ctx.requestYoutubePlaylist(),false);
 h.advance(36000);assert.equal(count(),2,'timeout does not retry');
 assert.equal(h.ctx.requestYoutubePlaylist(),true);
});
test('current close sends native queue ID, only for operators, waits for server play or stop',()=>{
 const h=setup(),close=h.ui.section.querySelector('.yt-now-close'),now=h.ui.section.querySelector('.yt-now');
 assert.equal(close.hidden,true);assert.notEqual(close.parentElement,now,'button must not be nested in a watch link');
 h.frame('play',{id:'ABCDEFGHIJK',queueid:1,title:'Playing',initial:true});
 h.frame('playlist',{tracks:[track(1,'Playing','alice','ABCDEFGHIJK'),track(2,'Next','bob','ZYXWVUTSRQP')]});
 assert.equal(close.hidden,false);assert.equal(close.disabled,false);
 h.ui.setAccess(false);assert.equal(close.hidden,true);close.click();assert.equal(h.sent.length,0);
 h.ui.setAccess(true);h.ctx.tickYoutube();close.click();close.click();
 assert.deepEqual(h.sent,[{stumble:'youtube',type:'remove',id:1}]);assert.equal(close.disabled,true);
 assert.equal(h.ctx.youtube.current.queueid,'1','do not stop local player before server acknowledgment');
 h.frame('remove',{id:1});assert.equal(close.disabled,true);
 h.frame('play',{queueid:2,id:'ZYXWVUTSRQP',title:'Next'});assert.equal(h.ctx.youtube.current.queueid,'2');h.advance(3000);h.ctx.tickYoutube();assert.equal(close.disabled,false);
 close.click();assert.deepEqual(h.sent.at(-1),{stumble:'youtube',type:'remove',id:2});
 h.frame('stop');assert.equal(close.hidden,true);
});
test('playlist hydrates missing current queue ID and excludes stale rows before a known current',()=>{
 const h=setup(),close=h.ui.section.querySelector('.yt-now-close');
 h.frame('play',{id:'ABCDEFGHIJK',title:'Current',initial:true});assert.equal(close.disabled,true);
 h.frame('playlist',{tracks:[track(11,'Current','alice'),track(12,'Next','bob')]});
 assert.equal(h.ctx.youtube.current.queueid,'11');assert.equal(h.ctx.youtube.current.id,'ABCDEFGHIJK');
 assert.deepEqual(plain(h.ctx.youtube.queue.map(t=>t.queueid)),['12']);assert.equal(close.disabled,false);
 h.frame('play',{id:'ZYXWVUTSRQP',queueid:12,title:'Next'});
 h.frame('playlist',{tracks:[track(11,'Current','alice'),track(12,'Next','bob'),track(13,'Third','dj')]});
 assert.deepEqual(plain(h.ctx.youtube.queue.map(t=>t.queueid)),['13']);
});
test('opening before join, native-mode return, and hidden-page changes never trigger unsolicited playlist refresh',()=>{
 const h=setup();h.ctx.selfHandle=null;h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.advance(1000);assert.equal(h.sent.length,0);
 h.ctx.selfHandle='1';h.ctx.emit('connection');h.advance(1000);assert.equal(h.sent.length,0);
 h.ui.setPlaylistActive(false);h.ui.setPlaylistActive(true);h.advance(250);assert.equal(h.sent.length,1);
 assert.equal(h.ctx.isCustomYoutubeRequest(h.ctx.roomSocket),true);
 h.ctx.nativeView=true;h.ctx.emit('nativeView',true);
 h.frame('playlist',{tracks:[]});assert.equal(h.ctx.isCustomYoutubeRequest(h.ctx.roomSocket),false);
 h.ctx.nativeView=false;h.ctx.emit('nativeView',false);h.advance(10000);assert.equal(h.sent.length,1);
 h.ui.setExpanded(false);h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.document.hidden=true;h.document.events.visibilitychange();
 h.advance(1000);assert.equal(h.sent.length,1);
});
test('a change during a snapshot does not create a follow-up loop',()=>{
 const h=setup();h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.advance(250);assert.equal(h.sent.length,1);
 h.frame('add',{queueid:2,title:'Second'});h.frame('playlist',{tracks:[track(1,'Current','alice')]});
 h.advance(15000);assert.equal(h.sent.length,1);assert.equal(h.ctx.requestYoutubePlaylist(),true);
 h.frame('playlist',{tracks:[track(1,'Current','alice'),track(2,'Second','dj')]});
 assert.equal(h.ctx.youtube.queue[0].title,'Second');
});
test('late-mounted operator can request only after verified native join and explicit tab',()=>{
 const h=setup();h.ctx.selfHandle=null;h.window.wss=h.ctx.roomSocket;
 const get=h.document.getElementById;const textarea={disabled:true};h.document.getElementById=id=>id==='textarea'?textarea:get(id);
 h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.advance(2000);assert.equal(h.sent.length,0);
 textarea.disabled=false;h.ui.setPlaylistActive(false);h.ui.setPlaylistActive(true);h.advance(250);assert.equal(h.sent.length,1);
 h.frame('playlist',{tracks:[track(1,'Current','alice'),track(2,'Next','bob')]});assert.equal(h.ctx.youtube.queue.length,1);
 h.advance(15000);assert.equal(h.ctx.requestYoutubePlaylist(),true);
});
test('regular viewers NEVER request playlist, including repeated sidebar opens and queue changes',()=>{
 const h=setup();h.ui.setAccess(false);
 for(let i=0;i<10;i++){h.ui.setExpanded(true);h.ui.setPlaylistActive(true);assert.equal(h.ctx.requestYoutubePlaylist(),false);h.frame('add',{queueid:i+2,title:'Next'});h.advance(60000);h.ui.setExpanded(false);}
 assert.equal(h.sent.length,0);
 assert.equal(h.ctx.youtubeAdd('blocked'),false);
 h.ui.setAccess(true);h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.advance(250);assert.equal(h.sent.length,1);
 h.ui.setAccess(false);h.advance(60000);assert.equal(h.ctx.requestYoutubePlaylist(),false);assert.equal(h.sent.length,1);
});
test('close next to each mute is role-gated and shares pending removal',()=>{
 const h=setup(),rail=h.ui.flyouts.querySelector('.yt-rail-close'),panel=h.ui.section.querySelector('.yt-head-close');
 h.frame('play',{id:'ABCDEFGHIJK',queueid:8,title:'Playing'});
 assert.equal(rail.hidden,false);assert.equal(panel.hidden,false);
 h.ui.setAccess(false);rail.click();panel.click();assert.equal(rail.hidden,true);assert.equal(panel.hidden,true);assert.equal(h.sent.length,0);
 h.ui.setAccess(true);h.ctx.tickYoutube();rail.click();panel.click();
 assert.deepEqual(h.sent,[{stumble:'youtube',type:'remove',id:8}]);assert.equal(rail.disabled,true);assert.equal(panel.disabled,true);
 h.frame('play',{id:'ZYXWVUTSRQP',queueid:9,title:'Next'});h.advance(3000);h.ctx.tickYoutube();assert.equal(rail.disabled,false);panel.click();
 assert.deepEqual(h.sent.at(-1),{stumble:'youtube',type:'remove',id:9});
});

test('add is sent once across both forms, request cooldown and server refusal block further actions',()=>{
 const h=setup();
 assert.equal(h.ctx.youtubeAdd('Song'),true);
 assert.equal(h.ctx.youtubeAdd('Song'),false);
 assert.equal(h.ctx.youtubeAdd('Other'),false);
 h.ui.setExpanded(true);h.ui.setPlaylistActive(true);h.advance(250);
 assert.equal(h.sent.length,1,'adding never causes an automatic playlist request');
 h.advance(3000);assert.equal(h.ctx.youtubeAdd('Other'),true);
 h.ctx.emit('chat',{stumble:'sysmsg',text:'Too many requests'});
 assert.equal(h.ctx.youtubeAdd('Third'),false);
 assert.equal(h.ctx.requestYoutubePlaylist(),false);
 h.advance(60000);assert.equal(h.ctx.youtubeAdd('Third'),true);
 assert.deepEqual(h.sent.map(m=>m.type),['add','add','add']);
});


test('playlist avatars resolve verified account identity, and roster changes never fetch the queue',()=>{
 const h=setup();h.ctx.users.set('4',{nick:'Different display name',username:'dj',avatar:'/profile/dj/cached/small_avatar.webp'});
 h.frame('playlist',{tracks:[track(1,'Playing','dj','ABCDEFGHIJK'),{queueid:2,title:'Another',handle:4,duration:120},{queueid:3,title:'Unknown nick',nick:'just-a-nick'}]});
 const avatars=h.ui.section.querySelectorAll('.yt-requester-avatar');
 assert.ok(avatars.length>=2);assert.ok(avatars.every(a=>a.dataset.username==='dj'));
 assert.equal(h.ctx.youtube.queue[0].requesterUsername,'dj');
 assert.equal(h.ctx.youtube.queue[1].requesterUsername,'');
 const sent=h.sent.length;
 h.ctx.users.get('4').avatar='/profile/dj/cached/small_avatar.webp?v=2';h.ctx.emit('people');h.ctx.tickYoutube();
 assert.ok(h.ui.section.querySelectorAll('.yt-requester-avatar').every(a=>a.dataset.avatar.endsWith('?v=2')));
 assert.equal(h.sent.length,sent);
});
