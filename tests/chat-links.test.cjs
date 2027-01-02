const {test}=require('node:test'),assert=require('node:assert/strict');
const {classify,links,imageLink}=require('../chat-links.js');
test('native Imgur formats retain links and build bounded thumbnails',()=>{
 assert.equal(imageLink('https://i.imgur.com/abcDE12.png'),'https://i.imgur.com/abcDE12.png');
 assert.equal(classify('https://i.imgur.com/abcDE12.gif').src,'https://i.imgur.com/abcDE12t.gif');
 assert.equal(classify('https://i.imgur.com/abcDE12.mp4').label,'Imgur video');
 assert.equal(imageLink('imgur.com/a/abcDE12'),'https://imgur.com/a/abcDE12');
 assert.equal(imageLink('https://example.org/image.png'),null);
});
test('provider matching cannot be spoofed by nested domains or credentials',()=>{
 assert.equal(classify('https://youtu.be/dQw4w9WgXcQ').kind,'youtube');
 assert.equal(classify('https://open.spotify.com/track/abc123').kind,'spotify');
 assert.equal(classify('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ').kind,'unverified');
 assert.equal(classify('https://youtube.com@evil.example/'),null);
 assert.equal(classify('javascript:alert(1)'),null);
 assert.equal(classify('http://youtube.com/watch?v=dQw4w9WgXcQ').kind,'unverified');
 assert.equal(classify('https://youtube.com:8443/watch?v=dQw4w9WgXcQ').kind,'unverified');
});
test('shared URL cards are bounded, deduplicated, and strip sentence punctuation',()=>{
 const result=links('https://example.org/a. https://example.org/a https://youtu.be/dQw4w9WgXcQ https://open.spotify.com/track/abc123 https://example.net');
 assert.equal(result.length,3);assert.equal(result[0].href,'https://example.org/a');
 assert.equal(result[1].kind,'youtube');assert.equal(result[2].kind,'spotify');
});

test('composer handles mention pills, private-message commands, drafts, emoji, Imgur and YouTube commands',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 class Node{
  constructor(tag,cls,text){Object.assign(this,{tag,cls,textContent:text??'',value:'',children:[],attrs:{},events:{},selectionStart:0,selectionEnd:0,hidden:false,style:{setProperty(){}}});this.classList={contains:()=>false,add(){},remove(){}};}
  append(...children){for(const c of children){c.parentElement=this;this.children.push(c);}}
  replaceChildren(...children){this.children=[];this.append(...children);}
  setAttribute(key,value){this.attrs[key]=value;}
  addEventListener(name,fn){(this.events[name]??=[]).push(fn);}
  dispatchEvent(e){for(const fn of this.events[e.type]??[])fn(e);}
  focus(){} setSelectionRange(start,end){this.selectionStart=start;this.selectionEnd=end;}
  setRangeText(value,start,end){this.value=this.value.slice(0,start)+value+this.value.slice(end);this.setSelectionRange(start+value.length,start+value.length);}
  get childElementCount(){return this.children.length;}
  getBoundingClientRect(){return {left:0,top:0,right:420,height:400};}
 }
 const el=(...args)=>new Node(...args),sent=[],youtubeCommands=[],youtubeAdds=[],privateSelections=[],privateOpens=[],privateSends=[],roomNotices=[],gameNotices=[];
 const users=new Map([['1',{nick:'Self',username:'self'}],['2',{nick:'Target Nick',username:'target'}]]);let connected=true;
 const ctx={users,selfHandle:'1',el,subscribe(){},listen(){},F:()=>({gamePrefix:'$'}),youtubeControl:(...args)=>youtubeCommands.push(args),youtubeAdd:arg=>youtubeAdds.push(arg),
  pm:{select(handle){privateSelections.push(handle);return users.has(handle);},send(handle,text){privateSends.push([handle,text]);return {ok:true};}},
  privateMessage:handle=>privateOpens.push(handle),showRoomNotice:notice=>roomNotices.push(notice),showNotice:notice=>gameNotices.push(notice),
  SUI:{send(m){if(!connected)return false;sent.push(m);return true;}}};
 const sandbox={window:{__SUI_CTX:ctx,DZVChatLinks:{links,classify,imageLink}},Event:class{constructor(type){this.type=type;}}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../dock.js'),'utf8'),sandbox);
 const stage=el('div');const {dock}=ctx.buildDock();stage.append(dock);
 const all=(n)=>[n,...n.children.flatMap(all)],find=predicate=>all(dock).find(predicate),byClass=s=>find(n=>n.cls===s),byLabel=s=>find(n=>n.attrs['aria-label']===s);
 const input=byClass('chat-input');
 input.value='@Tar';input.setSelectionRange(4,4);input.dispatchEvent({type:'input'});
 const mentions=byClass('mention-pills'),mention=mentions.children[0];
 assert.equal(mentions.hidden,false);assert.equal(mention.cls,'pill mention');assert.equal(mention.children[0].textContent,'@Target Nick');assert.equal(mention.children[1].textContent,'@target');
 mention.onclick();assert.equal(input.value,'@target ');assert.equal(mentions.hidden,true);
 input.value='hello world';input.setSelectionRange(6,6);
 byLabel('Choose emoji').onclick();
 const search=byClass('chat-emoji-search');search.value='fire';search.dispatchEvent({type:'input'});
 const grid=byClass('chat-emoji-grid');assert.equal(grid.children.length,1);assert.equal(grid.children[0].textContent,'🔥');
 grid.children[0].onclick();assert.equal(input.value,'hello 🔥world');
 input.setSelectionRange(input.value.length,input.value.length);byLabel('Share an Imgur image').onclick();
 const image=byClass('chat-image-url');image.value='https://bad.example/xyz.png';byLabel('Insert image link').onclick();
 assert.match(byClass('chat-image-hint').textContent,/Use an HTTPS/);
 image.value='https://i.imgur.com/abcDE12.png';byLabel('Insert image link').onclick();
 const draft=input.value;
 assert.equal(draft,'hello 🔥world https://i.imgur.com/abcDE12.png ');
 connected=false;find(n=>n.tag==='form').onsubmit({preventDefault(){}});assert.equal(input.value,draft);assert.equal(sent.length,0);
 assert.match(roomNotices.at(-1).rows[0],/draft is kept/);assert.equal(gameNotices.length,0);
 connected=true;find(n=>n.tag==='form').onsubmit({preventDefault(){}});assert.equal(sent.length,1);assert.equal(sent[0].stumble,'msg');assert.equal(sent[0].text,draft.trim());assert.equal(input.value,'');
 for(const command of ['$youtube next','$youtube stop','$youtube mute','$youtube 42','$youtube volume 75']){input.value=command;find(n=>n.tag==='form').onsubmit({preventDefault(){}});}
 input.value='$youtube https://youtu.be/ABCDEFGHIJK';find(n=>n.tag==='form').onsubmit({preventDefault(){}});
 assert.deepEqual(youtubeCommands,[['next'],['stop'],['mute'],['volume',42],['volume',75]]);
 assert.deepEqual(youtubeAdds,['https://youtu.be/ABCDEFGHIJK']);
 input.value='$privmsg @target';find(n=>n.tag==='form').onsubmit({preventDefault(){}});
 input.value='$privmsg @TARGET Hello there';find(n=>n.tag==='form').onsubmit({preventDefault(){}});
 assert.deepEqual(privateSelections,['2','2']);assert.deepEqual(privateOpens,['2','2']);assert.deepEqual(privateSends,[['2','Hello there']]);
 input.value='$privmsg @missing hello';find(n=>n.tag==='form').onsubmit({preventDefault(){}});
 assert.equal(input.value,'$privmsg @missing hello');assert.match(roomNotices.at(-1).rows[0],/not in this room/);assert.equal(gameNotices.length,0);
});
