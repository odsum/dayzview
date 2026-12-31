// Exercises the real floating composer with the system Chromium executable;
// no live room, network requests, or user account required.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{spawnSync}=require('node:child_process');
const chromium=process.env.DAYZVIEW_TEST_CHROMIUM||'/usr/bin/chromium';
const available=fs.existsSync(chromium)&&spawnSync(chromium,['--version'],{timeout:3000}).status===0;
test('real browser: emoji search, insertion at caret, Imgur link and native send',{skip:!available},()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dzv-composer-'));
 try{
  const code=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8').replace(/<\/script/gi,'<\\/script');
  const html=`<!doctype html><meta charset="utf-8"><body><div id="stage" style="position:relative;width:460px;height:440px"></div><pre id="result">PENDING</pre><script>
  const el=(tag,cls,text)=>{let n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
  const sent=[];window.__SUI_CTX={el,users:new Map(),F:()=>({gamePrefix:'$'}),store:{json:()=>null,set(){}},subscribe(){},listen:(t,e,fn,opts)=>t.addEventListener(e,fn,opts),SUI:{send:m=>sent.push(m)}};
  </script><script>${code('chat-links.js')}</script><script>${code('dock.js')}</script><script>
  try{
   const dock=__SUI_CTX.buildDock().dock;document.querySelector('#stage').append(dock);
   const input=dock.querySelector('.chat-input'),emoji=dock.querySelector('[aria-label="Choose emoji"]'),image=dock.querySelector('[aria-label="Share an Imgur image"]');
   input.value='hello world';input.focus();input.setSelectionRange(6,6);emoji.click();
   const search=dock.querySelector('.chat-emoji-search');search.value='fire';search.dispatchEvent(new Event('input'));
   const buttons=[...dock.querySelectorAll('.chat-emoji-grid button')];if(buttons.length!==1||buttons[0].textContent!=='🔥')throw Error('emoji search');
   buttons[0].click();if(input.value!=='hello 🔥world')throw Error('emoji insertion '+input.value);
   input.setSelectionRange(input.value.length,input.value.length);image.click();
   const field=dock.querySelector('.chat-image-url');field.value='https://example.org/image.png';dock.querySelector('[aria-label="Insert image link"]').click();
   if(!dock.querySelector('.chat-image-hint').textContent.includes('Use an HTTPS'))throw Error('bad image link');
   field.value='https://i.imgur.com/abcDE12.png';dock.querySelector('[aria-label="Insert image link"]').click();
   if(!input.value.endsWith(' https://i.imgur.com/abcDE12.png '))throw Error('image insertion '+input.value);
   dock.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));
   if(sent.length!==1||sent[0].stumble!=='msg'||!sent[0].text.includes('🔥')||!sent[0].text.includes('https://i.imgur.com/abcDE12.png'))throw Error('native envelope');
   document.querySelector('#result').textContent='PASS';
  }catch(e){document.querySelector('#result').textContent='FAIL: '+e.message;}
  </script>`;
  const file=path.join(dir,'index.html');fs.writeFileSync(file,html);
  const run=spawnSync(chromium,['--headless','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+path.join(dir,'profile'),'--dump-dom',file],{encoding:'utf8',timeout:20000,maxBuffer:2*1024*1024});
  assert.equal(run.status,0,run.error?.message||run.stderr);
  assert.match(run.stdout,/<pre id="result">PASS<\/pre>/,run.stdout.match(/<pre id="result">.*?<\/pre>/)?.[0]||'fixture result missing');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
