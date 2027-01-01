// Exercise the actual chat renderer with two room identities and no live connection.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;try{({chromium}=require('playwright'));}catch{}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('sender colours and padding survive a legacy global tint',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:executable||undefined,args:['--no-sandbox']});
 try {
  const page=await browser.newPage();
  await page.addScriptTag({path:require.resolve('../theme.js')});
  await page.evaluate(()=>{
   const events={},el=(t,c,v)=>{const e=document.createElement(t);e.className=c;e.textContent=v||'';return e;};
   const root=document.body.attachShadow({mode:'open'});
   root.innerHTML='<style>'+window.__SUI_THEME+'</style><div class="app" style="--dzv-message-color:red"><div class="log"></div><div class="pm-line"><div class="pm-bubble" style="--sender-tint:#abcdef"><div class="pm-text">private</div></div></div><input class="chat-input"><input class="pm-input"></div>';
   window.DZVCommandText={commandLike:()=>false};
   window.__SUI_CTX={el,node:el,users:new Map([['1',{backgroundcolor:'#123456',messagetextcolor:'#ffffff',namebackgroundcolor:'#abcdef'}],['2',{backgroundcolor:'#654321'}]]),
    selfHandle:'1',ui:{log:root.querySelector('.log')},native:{member:()=>null,color:(m,k)=>m[k]||''},createAvatar:()=>el('span','avatar'),
    subscribe:(k,f)=>events[k]=f,events,onCleanup(){},nameOf:h=>h,F:()=>({}),statsOf:()=>({})};
  });
  await page.addScriptTag({path:require.resolve('../chat.js')});
  const colors=await page.evaluate(()=>{
   const ctx=window.__SUI_CTX;
   for(const handle of ['1','2'])ctx.events.chat({stumble:'msg',handle,text:'test'});
   return [...ctx.ui.log.querySelectorAll('.msg-text')].map(e=>[getComputedStyle(e.parentNode).getPropertyValue('--sender-tint'),getComputedStyle(e).padding,getComputedStyle(e.previousElementSibling).backgroundColor,getComputedStyle(e.previousElementSibling).color]);
  });
  assert.equal(await page.locator('.msg-body').first().evaluate(n=>getComputedStyle(n).padding),'7px');
  assert.match(await page.locator(".msg-body").first().evaluate(n=>getComputedStyle(n).backgroundImage),/linear-gradient/);
  const gradients=await page.locator('.msg-body').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundImage));
  assert.notEqual(...gradients);
  for(const gradient of gradients)assert.equal(gradient.match(/0[.]8\)/g)?.length,2);
  const bubbleGradients=await page.locator('.msg-text').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundImage));
  assert.ok(bubbleGradients.every(gradient=>gradient.startsWith('linear-gradient(180deg')));
  assert.equal(bubbleGradients[0],bubbleGradients[1]);
  assert.match(bubbleGradients[0],/rgb\(25, 27, 31\).*rgb\(0, 0, 0\)/);
  const privateBubble=await page.locator('.pm-text').evaluate(n=>[getComputedStyle(n).backgroundImage,getComputedStyle(n).padding]);
  assert.ok(privateBubble[0].startsWith('linear-gradient(180deg'));
  assert.match(privateBubble[0],/rgb\(25, 27, 31\).*rgb\(0, 0, 0\)/);
  assert.equal(privateBubble[1],'11px 14px');
  const composerBackgrounds=await page.locator('.chat-input,.pm-input').evaluateAll(nodes=>nodes.map(n=>getComputedStyle(n).backgroundImage));
  assert.match(composerBackgrounds[0],/^linear-gradient/);
  assert.equal(composerBackgrounds[1],'none');
  assert.ok(composerBackgrounds.every(background=>!/#123456|#654321|#abcdef/i.test(background)));
  assert.deepEqual(colors,[
    ['#654321','13px 17px','rgb(48, 51, 58)','rgb(255, 255, 255)'],
    ['#123456','13px 17px','rgb(171, 205, 239)','rgb(255, 255, 255)']
  ]);
 } finally {await browser.close();}
});

test('shared URLs open separately without leaking opener or changing the room',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:executable||undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage();
  await page.context().route('https://example.test/**',r=>r.fulfill({body:'Shared video'}));
  await page.addScriptTag({path:require.resolve('../chat-links.js')});
  await page.evaluate(()=>{
    const p=document.createElement('p');
    p.textContent='Look https://example.test/video. https://user:pass@example.test/ javascript:alert(1)';
    document.body.append(p);
    window.DZVChatLinks.linkify(p);
  });
  assert.equal(await page.locator('a').count(),1);
  const [popup]=await Promise.all([page.waitForEvent('popup',{timeout:5000}),page.locator('a').click()]);
  await popup.waitForLoadState();
  assert.equal(popup.url(),'https://example.test/video');
  assert.equal(await popup.evaluate(()=>window.opener),null);
  assert.equal(page.url(),'about:blank');
 }finally{await browser.close();}
});
