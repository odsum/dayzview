// Offline Chromium check for the real CSS/flyout interaction. No live room or
// YouTube network traffic. Set DAYZVIEW_TEST_CHROMIUM to a Chromium executable.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;try{({chromium}=require('playwright'));}catch{}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('public and private pills share tint without changing input',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:executable||undefined,args:['--no-sandbox']});
 try {
  const page=await browser.newPage();
  await page.addScriptTag({path:require.resolve('../theme.js')});
  const result=await page.evaluate(()=>{
   const root=document.body.attachShadow({mode:'open'});
   root.innerHTML='<style>'+window.__SUI_THEME+'</style><div class="app"><div class="msg"><span class="msg-text">Public</span></div><div class="pm-line"><span class="pm-bubble">Private</span></div><div class="pm-line outgoing"><span class="pm-bubble">Sent</span></div><div class="dock"><textarea></textarea></div></div>';
   const color=n=>getComputedStyle(n).backgroundColor,input=root.querySelector('textarea'),before=color(input);
   root.querySelector('.app').style.setProperty('--dzv-message-color','rgba(51,102,153,.5)');
   return [before===color(input),...Array.from(root.querySelectorAll('.msg-text,.pm-bubble'),color)];
  });
  assert.deepEqual(result,[true,...Array(3).fill('rgba(51, 102, 153, 0.5)')]);
 } finally {await browser.close();}
});
