const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const renderer=fs.readFileSync(require.resolve('../native-chat.js'),'utf8'),composer=fs.readFileSync(require.resolve('../native-composer.js'),'utf8');
function harness(){
  class Node{
    constructor(tag='div'){this.tag=tag;this.children=[];this.style={};this.dataset={};this.className='';this.textContent='';this.attrs={};this.isConnected=true;}
    get classList(){return {contains:c=>this.className.split(' ').includes(c),add:c=>{this.className+=' '+c;},remove:c=>{this.className=this.className.split(' ').filter(x=>x!==c).join(' ');}};}
    getAttribute(k){return this.attrs[k]??null;}
    matches(s){if(s.startsWith('textarea,input'))return this.tag==='textarea';if(s==='div.message')return this.tag==='div'&&this.classList.contains('message');return false;}
    closest(s){for(let n=this;n;n=n.parentElement)if(n.matches(s))return n;return null;}
    append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n);}}
    querySelectorAll(s){
      const match=n=>s==='.content > .message.common'?n.classList.contains('message')&&n.classList.contains('common')&&n.parentElement?.classList.contains('content'):s==='.nickname'?n.classList.contains('nickname'):s==='a'?n.tag==='a':false;
      return this.children.flatMap(n=>[...(match(n)?[n]:[]),...n.querySelectorAll(s)]);
    }
    querySelector(s){return this.querySelectorAll(s)[0]??null;}
    dispatchEvent(){}
  }
  const log=new Node(),back=new Node('button'),chat=new Node(),textarea=new Node('textarea');
  textarea.id=textarea.attrs.id='textarea';textarea.value='';
  chat.scrollTop=50;chat.clientHeight=50;chat.scrollHeight=100;
  const document={getElementById:id=>({'chat-content':log,chat,textarea}[id]??null),querySelector:s=>s==='#chat-position>#back'?back:null,querySelectorAll:s=>s.startsWith('textarea,input')?[textarea]:[],createElement:tag=>new Node(tag)};
  let count=0, timers=new Map();const listeners=new Map();
  const window={addEventListener(t,f){listeners.set(t,f);},removeEventListener(t){listeners.delete(t);}};
  const context=vm.createContext({window,document,Date,Event:class{},setTimeout:(f,ms)=>{timers.set(++count,{f,ms});return count;},clearTimeout:id=>timers.delete(id)});
  vm.runInContext(renderer,context);vm.runInContext(composer,context);
  const api=window.DZVNativeChat,ws={},state={active:true},adapter=api.install({active:()=>state.active});
  const begin=text=>adapter.begin({text,ws,handle:7,nick:'Alice'});
  const echo=(text,handle='7',stumble='msg',socket=ws)=>adapter.frame({stumble,handle,text},socket,7);
  const flush=ms=>{for(const [id,t] of [...timers])if(t.ms===ms){timers.delete(id);t.f();}};
  const native=(text,nick='Alice')=>{
    const outer=new Node(),label=new Node('span'),body=new Node(),msg=new Node('span');
    outer.className='message noavatar';label.className='nickname';label.textContent=nick;body.className='content';msg.className='message common';msg.textContent=text;body.append(msg);outer.append(label,body);log.append(outer);return msg;
  };
  const texts=()=>log.querySelectorAll('.content > .message.common').map(n=>n.textContent);
  return {window,document,api,adapter,ws,begin,echo,flush,native,texts,back,textarea,chat,log,state,listeners};
}
test('native chat missing self echo renders exactly one safe row, never before echo',()=>{
  const h=harness();
  assert.equal(h.api.wireText('<hi>  there'),'&lt;hi&gt; there');
  h.begin('&lt;hi&gt; there');
  assert.deepEqual(h.texts(),[]);
  h.echo('&lt;hi&gt; there','8');h.echo('&lt;hi&gt; there','7','pvtmsg');h.echo('&lt;hi&gt; there','7','msg',{});h.flush(0);
  assert.deepEqual(h.texts(),[]);
  h.echo('&lt;hi&gt; there');h.flush(0);
  assert.deepEqual(h.texts(),['<hi> there']);
  assert.equal(h.log.children[0].className,'message noavatar');assert.equal(h.log.children[0].dataset.dzvChatFallback,'true');
  assert.equal(h.log.children[0].querySelector('.nickname').textContent,'Alice');
  assert.equal(h.adapter.snapshot().chatRenderedFallback,1);assert.equal(h.adapter.snapshot().chatEchoed,1);
  h.echo('&lt;hi&gt; there');h.flush(0);assert.deepEqual(h.texts(),['<hi> there']);
});
test('native chat de-duplicates rows whether native callback runs before or after observer, even identical sends',()=>{
  const h=harness();
  for(let i=0;i<220;i++)h.native('repeat');
  h.begin('repeat');h.begin('repeat');
  h.native('repeat');h.echo('repeat');h.echo('repeat');h.native('repeat');h.flush(0);
  assert.equal(h.texts().length,222);
  assert.equal(h.adapter.snapshot().chatNativeRendered,2);
  h.begin('repeat');h.echo('repeat');h.flush(0);
  assert.equal(h.texts().length,223);assert.equal(h.adapter.snapshot().chatRenderedFallback,1);
});
test('shared native textarea leaves PMs and site slash commands with the original site',()=>{
  const h=harness(),commands=[],messages=[];
  const c=h.window.DZVNativeComposer.install({parse:t=>t==='!bank'?'?bank':null,handle:t=>commands.push(t),prepareChat:t=>()=>{messages.push(t);return true;}});
  function send(value){h.textarea.value=value;const event={target:h.textarea,key:'Enter',preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){},composedPath(){return [h.textarea];}};h.listeners.get('keydown')(event);h.listeners.get('keyup')(event);return event.defaultPrevented;}
  assert.equal(h.window.DZVNativeComposer.isPublicComposer(h.textarea),true);
  assert.equal(send('ordinary chat'),true);assert.deepEqual(messages,['ordinary chat']);
  assert.equal(send('/clear'),undefined);
  h.back.classList.add('show');assert.equal(h.window.DZVNativeComposer.isPublicComposer(h.textarea),false);
  assert.equal(send('!bank'),undefined);assert.equal(send('private chat'),undefined);assert.deepEqual(commands,[]);assert.deepEqual(messages,['ordinary chat']);
  h.back.classList.remove('show');assert.equal(send('!bank'),true);assert.deepEqual(commands,['?bank']);
  c.destroy();
});
test('PM switching, mode changes, filtered echoes and no confirmation must not create a public row',()=>{
  const h=harness();
  h.begin('private view');h.back.classList.add('show');h.echo('private view');h.back.classList.remove('show');h.flush(0);
  h.begin('changed view');h.echo('changed view');h.back.classList.add('show');h.flush(0);h.back.classList.remove('show');
  h.begin('https://tinychats.com');h.echo('https://tinychats.com');h.flush(0);
  h.begin('not echoed');h.flush(15000);
  h.begin('cancelled');h.state.active=false;h.echo('cancelled');h.flush(0);
  assert.deepEqual(h.texts(),[]);assert.equal(h.adapter.snapshot().chatRenderSkipped,4);assert.equal(h.adapter.snapshot().chatUnconfirmed,1);
  h.state.active=true;h.begin('reset');h.adapter.reset();h.echo('reset');h.flush(0);assert.deepEqual(h.texts(),[]);
});

test('native self-ignore cleanup preserves unrelated ignored names and never changes score settings',()=>{
  const api=require('../native-chat.js');
  const values=new Map([['IgnoredList','["ALICE","Bob","OTHERBOT"]'],['dayzview.ignore','["ALICE"]']]);
  const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
  assert.equal(api.clearSelfIgnore('Alice',storage),true);
  assert.deepEqual(JSON.parse(values.get('IgnoredList')),['Bob','OTHERBOT']);
  assert.equal(values.get('dayzview.ignore'),'["ALICE"]');
  assert.equal(api.clearSelfIgnore('Alice',storage),false);
});
