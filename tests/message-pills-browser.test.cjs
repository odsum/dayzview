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
   root.innerHTML='<style>'+window.__SUI_THEME+'</style><div class="app" style="--dzv-message-color:red"><div class="log"></div></div>';
   window.DZVCommandText={commandLike:()=>false};
   window.__SUI_CTX={el,node:el,users:new Map([['1',{backgroundcolor:'#123456',messagetextcolor:'#ffffff',namebackgroundcolor:'#abcdef'}],['2',{backgroundcolor:'#654321'}]]),
    selfHandle:'1',ui:{log:root.querySelector('.log')},native:{member:()=>null,color:(m,k)=>m[k]||''},createAvatar:()=>el('span','avatar'),
    subscribe:(k,f)=>events[k]=f,events,onCleanup(){},nameOf:h=>h,F:()=>({}),statsOf:()=>({})};
  });
  await page.addScriptTag({path:require.resolve('../chat.js')});
  const colors=await page.evaluate(()=>{
   const ctx=window.__SUI_CTX;
   for(const handle of ['1','2'])ctx.events.chat({stumble:'msg',handle,text:'test'});
   return [...ctx.ui.log.querySelectorAll('.msg-text')].map(e=>[getComputedStyle(e.parentNode).backgroundColor,getComputedStyle(e).backgroundColor,getComputedStyle(e).padding,getComputedStyle(e.previousElementSibling).backgroundColor,getComputedStyle(e.previousElementSibling).color]);
  });
  assert.equal(await page.locator('.msg-body').first().evaluate(n=>getComputedStyle(n).padding),'7px');
  assert.match(await page.locator(".msg-body").first().evaluate(n=>getComputedStyle(n).backgroundImage),/linear-gradient/);
  assert.deepEqual(colors,[
    ['rgb(101, 67, 33)','rgb(34, 36, 40)','11px 15px','rgb(48, 51, 58)','rgb(255, 255, 255)'],
    ['rgb(18, 52, 86)','rgb(34, 36, 40)','11px 15px','rgb(171, 205, 239)','rgb(255, 255, 255)']
  ]);
 } finally {await browser.close();}
});
