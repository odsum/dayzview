const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const P=require('../private-chat.js');
function setup(){
  class Node{
    constructor(tag,cls='',text=''){this.tag=tag;this.className=cls;this.own=text;this.children=[];this.attrs={};this.style={};this.dataset={};this.events={};this.value='';this.hidden=false;this.scrollHeight=100;this.scrollTop=0;this.clientHeight=100;}
    get classList(){return {contains:n=>this.className.split(' ').includes(n),toggle:(n,b)=>{const set=new Set(this.className.split(' ').filter(Boolean));if(b??!set.has(n))set.add(n);else set.delete(n);this.className=[...set].join(' ');}};}
    get textContent(){return this.own+this.children.map(x=>x.textContent).join('');}
    set textContent(v){this.replaceChildren();this.own=String(v);}
    setAttribute(k,v){this.attrs[k]=String(v);}
    append(...kids){kids.forEach(n=>this.insertBefore(n,null));}
    insertBefore(n,b){if(n===b)return;n.remove();n.parent=this;const i=this.children.indexOf(b);if(i<0)this.children.push(n);else this.children.splice(i,0,n);}
    replaceChildren(...kids){for(const n of this.children)n.parent=null;this.children=[];this.own='';this.append(...kids);}
    remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}}
    addEventListener(k,f){this.events[k]=f;}
    click(){this.onclick?.({preventDefault(){}});this.events.click?.({preventDefault(){}});}
    focus(){this.focused=true;}
    querySelectorAll(s){const match=n=>s[0]==='.'?n.classList.contains(s.slice(1)):n.tag===s;return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(s)]);}
    querySelector(s){return this.querySelectorAll(s)[0]??null;}
  }
  const users=new Map([['1',{nick:'Me',username:'me'}],['2',{nick:'Alice',username:'alice'}],['3',{nick:'Bob',username:'bob'}]]);
  const callbacks=new Map(),frames=[],state={visible:false,now:0,collapsed:0},roomSocket={readyState:1,send:data=>frames.push(JSON.parse(data))};
  const ctx={users,roomSocket,selfHandle:'1',el:(...args)=>new Node(...args),setLabel:(b,l)=>{b.title=l;b.setAttribute('aria-label',l);},
    iconButton:(name,label,cls)=>{const n=new Node('button',cls);n.title=label;n.append(new Node('i',name));return n;},
    createAvatar:(name,peer,cls)=>new Node('span',cls,name[0]),subscribe:(e,fn)=>{const a=callbacks.get(e)??new Set();a.add(fn);callbacks.set(e,a);return()=>a.delete(fn);},
    emit:(e,...args)=>{for(const f of callbacks.get(e)??[])f(...args);},listen(){},onCleanup(){}};
  ctx.pm=P.create({self:()=>ctx.selfHandle,lookup:h=>users.get(h),online:h=>users.has(h),socket:()=>roomSocket,now:()=>state.now,change:()=>ctx.emit('private')});
  ctx.pm.online=h=>users.has(h);ctx.pm.enabled=()=>true;ctx.pm.limit=()=>500;
  const document={hidden:false};
  vm.runInNewContext(fs.readFileSync(require.resolve('../private-inbox.js'),'utf8'),{window:{__SUI_CTX:ctx},document,Date});
  const ui=ctx.buildPrivateInbox({reveal:()=>{state.visible=true;},isVisible:()=>state.visible,minimize:()=>{state.visible=false;state.collapsed++;ui.refreshVisibility();}});
  const receive=(h,text)=>ctx.pm.receive({stumble:'pvtmsg',handle:h,text});
  return {ui,ctx,state,frames,document,receive};
}
test('actual inbox UI: total badge, rail avatars, search, private composer and minimize',()=>{
  const h=setup(),{ui,ctx,state}=h;
  h.receive('2','first');h.receive('2','second');
  assert.equal(ui.inbox.querySelector('.pm-count').textContent,'2');
  assert.equal(ui.rail.querySelector('.pm-shortcut').querySelector('.pm-count').textContent,'2');
  assert.ok(!ui.rail.textContent.includes('first'),'collapsed rail does not expose message bodies');
  ui.inbox.click();
  assert.equal(ctx.pm.active,null);
  assert.equal(ui.wrap.querySelector('.pm-thread').querySelector('.pm-thread-info').textContent,'Alicesecond');
  ui.wrap.querySelector('.pm-new').click();
  const search=ui.wrap.querySelector('.pm-search');search.value='bo';search.events.input();
  assert.equal(ui.wrap.querySelectorAll('.pm-candidate').length,1);
  ui.wrap.querySelector('.pm-candidate').click();
  assert.equal(ctx.pm.active,'3');assert.equal(ui.wrap.querySelector('.pm-conversation').hidden,false);
  const input=ui.wrap.querySelector('.pm-input');input.value='!bank <hello>';input.events.input();
  ui.wrap.querySelector('.pm-compose').events.submit({preventDefault(){}});
  assert.deepEqual(h.frames,[{stumble:'pvtmsg',handle:'3',text:'!bank &lt;hello&gt;'}]);
  assert.equal(input.value,'');assert.ok(ui.wrap.querySelector('.pm-messages').textContent.includes('!bank <hello>'));
  const collapse=ui.wrap.querySelector('.pm-conversation-head').children.at(-1);collapse.click();assert.equal(state.collapsed,1);
  h.receive('3','unread when closed');assert.equal(ctx.pm.total,3);
  const shortcut=ui.rail.querySelectorAll('.pm-shortcut').find(n=>n.dataset.handle==='3');
  shortcut.click();assert.equal(ctx.pm.total,2);assert.equal(ctx.pm.active,'3');
  assert.equal(ui.inbox.querySelector('.pm-count').textContent,'2');
  ui.wrap.querySelector('.pm-conversation-head').children[0].click();assert.equal(ctx.pm.active,null);
});

test('inbox hover remove control clears the corresponding thread and rail shortcut without selecting it',()=>{
 const h=setup(); h.receive('2','private');h.receive('3','another');h.ui.inbox.click();
 const row=h.ui.wrap.querySelectorAll('.pm-thread-row').find(r=>r.querySelector('.pm-thread').dataset.handle==='2');
 const close=row.querySelector('.pm-thread-close');assert.equal(close.title,'Remove conversation with Alice');close.click();
 assert.equal(h.ctx.pm.active,null);assert.equal(h.ctx.pm.total,1);assert.equal(h.ui.wrap.querySelectorAll('.pm-thread').length,1);
 assert.equal(h.ui.rail.querySelectorAll('.pm-shortcut').length,1);assert.equal(h.frames.length,0);
 h.receive('2','new');assert.equal(h.ui.rail.querySelectorAll('.pm-shortcut').length,2);
});
