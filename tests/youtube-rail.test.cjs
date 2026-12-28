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
 const ctx={el:(...a)=>new Node(...a),clamp:(v,lo=0,hi=100)=>Math.max(lo,Math.min(hi,Number(v))),users:new Map([['4',{nick:'DJ',username:'dj'}]]),selfHandle:'1',roomSocket:{readyState:1,send:data=>sent.push(JSON.parse(data))},
  subscribe:(k,f)=>{const list=listeners.get(k)||[];list.push(f);listeners.set(k,list);},emit:(k,...a)=>{for(const f of listeners.get(k)||[])f(...a);},
  listen:(node,k,f)=>{node.events??={};node.events[k]=f;},onCleanup:f=>cleanups.push(f),
  timeout:(fn,ms)=>{timers.set(++seq,{fn,at:now+ms});return seq;},clear:id=>timers.delete(id),
  iconButton:(name,label,cls)=>{const n=new Node('button',cls);n.title=label;n.dataset.icon=name;return n;},setIcon:(n,k)=>n.dataset.icon=k,setLabel:(n,l)=>n.title=l};
 let actual=100;
 const player={getVolume:()=>actual,setVolume:v=>{actual=v;},getCurrentTime:()=>45};
 const window={__SUI_CTX:ctx,YouTubePlayer:player};
 vm.runInNewContext(src,{window,document,Date:Clock,sessionStorage:{getItem:k=>session.get(k),setItem:(k,v)=>session.set(k,v)}});
 const ui=ctx.buildYoutube(), slot=new Node('div','rail-slot');slot.getBoundingClientRect=()=>({height:600,top:0});slot.append(ui.rail,ui.flyouts);
 ui.setAccess(true);
 const frame=(type,body={})=>{ctx.emit('youtube',{stumble:'youtube',type,...body});ctx.tickYoutube(now);};
 return {ctx,ui,slot,document,window,slider,player,advance,frame,sent,session,get volume(){return actual;}};
}
const track=(queueid,title,username,id)=>({queueid,title,username,duration:120,...(id?{thumbnail:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}:{})});
test('native playlist request uses room websocket; queueid-only tracks render and first row is current',()=>{
 const h=setup();h.advance(300);
 assert.deepEqual(h.sent,[]);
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
 h.ui.section.querySelector('.yt-remove').click();assert.deepEqual(h.sent.at(-1),{stumble:'youtube',type:'remove',id:2});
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
test('hover volume, click-to-add field, link parsing, permission limits and collapse cleanup',()=>{
 const h=setup(),rail=h.ui.rail,fly=h.ui.flyouts.querySelector('.yt-rail-popover'),form=h.ui.flyouts.querySelector('.yt-quick-add');
 assert.equal(rail.tag,'button');assert.equal(rail.href,undefined);assert.equal(fly.hidden,true);
 rail.events.pointerenter();assert.equal(fly.hidden,false);assert.equal(form.hidden,true);
 rail.events.pointerleave();h.advance(181);assert.equal(fly.hidden,true);
 rail.click();assert.equal(form.hidden,false);assert.equal(form.querySelector('input').focused,true);
 form.querySelector('input').value='https://www.youtube.com/watch?v=ABCDEFGHIJK&t=10';
 form.onsubmit({preventDefault(){}});assert.deepEqual(h.sent[0],{stumble:'youtube',type:'add',id:'ABCDEFGHIJK',time:10});assert.equal(fly.hidden,true);
 rail.click();form.querySelector('input').value='Song name';form.onsubmit({preventDefault(){}});assert.equal(h.sent[1].id,'Song name');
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

test('room join, initial playback, normal playback, opening/closing sidebar, add/remove and native return never request playlist',()=>{
 const h=setup();
 h.ctx.emit('reset');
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
 assert.equal(h.ctx.requestYoutubePlaylist(),true);
 h.advance(5001);
 assert.equal(h.ctx.requestYoutubePlaylist(),true,'manual refresh can be retried after timeout');
 h.ctx.nativeView=true;
 assert.equal(h.ctx.requestYoutubePlaylist(),false);
});
