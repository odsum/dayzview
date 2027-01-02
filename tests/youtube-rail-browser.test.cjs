// Offline Chromium check for the real CSS/flyout interaction. No live room or
// YouTube network traffic. Set DAYZVIEW_TEST_CHROMIUM to a Chromium executable.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;try{({chromium}=require('playwright'));}catch{}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('YouTube rail hover, add, collapsed announcement and responsive popover bounds',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:800,height:600}});
  await page.route('https://i.ytimg.com/**',route=>route.abort());
  await page.setContent('<!doctype html><html><body><input id="youtube-volume-slider" type="range" value="100"></body></html>');
  await page.evaluate(()=>{
   const events=new Map(),el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
   window.sent=[];
   window.__SUI_CTX={el,clamp:(v,l=0,h=100)=>Math.max(l,Math.min(h,+v)),users:new Map(),selfHandle:'me',roomSocket:{readyState:1,send:s=>sent.push(JSON.parse(s))},
    subscribe:(k,f)=>{let list=events.get(k)||[];list.push(f);events.set(k,list);},emit:(k,...args)=>{for(const f of events.get(k)||[])f(...args);},
    listen:(node,k,f,o)=>node.addEventListener(k,f,o),timeout:(f,m)=>setTimeout(f,m),clear:id=>clearTimeout(id),onCleanup(){}};
   let volume=100;window.YouTubePlayer={getVolume:()=>volume,setVolume:v=>volume=v};
  });
  for(const file of ['theme.js','icons.js','youtube.js'])await page.addScriptTag({path:require.resolve('../'+file)});
  await page.evaluate(()=>{
   const ctx=__SUI_CTX,host=document.createElement('div'),root=host.attachShadow({mode:'open'}),style=document.createElement('style');
   style.textContent=__SUI_THEME;document.body.append(host);root.append(style);
   const app=ctx.el('div','app'),slot=ctx.el('div','rail-slot'),stage=ctx.el('div','room-stage'),side=ctx.el('aside','side');
   const ui=ctx.buildYoutube();ui.setAccess(true);side.append(ui.rail,ui.section);slot.append(side,ui.flyouts);app.append(slot,stage);root.append(app);
   window.fixture={ctx,ui,stage,side};
  });
  const rail=page.locator('.yt-rail'),fly=page.locator('.yt-rail-popover'),form=page.locator('.yt-quick-add'),notice=page.locator('.yt-rail-notice');
  await rail.hover();await fly.waitFor({state:'visible'});assert.equal(await form.isVisible(),false);
  assert.equal((await fly.boundingBox()).width,360);
  assert.equal(await page.locator('.yt-rail-volume').inputValue(),'20');
  await rail.click();await form.waitFor({state:'visible'});
  assert.equal((await form.locator('.ibtn').boundingBox()).width,40);
  assert.equal((await form.locator('button').boundingBox()).width,40);
  await form.locator('input').fill('Example search');await form.locator('input').press('Enter');
  assert.equal(await page.evaluate(()=>sent.some(m=>m.type==='add'&&m.id==='Example search')),true);
  await fly.waitFor({state:'hidden'});
  await page.evaluate(()=>{fixture.ctx.emit('youtube',{type:'play',id:'ABCDEFGHIJK',queueid:1,title:'Example track',username:'DJ'});fixture.ctx.tickYoutube();});
  await notice.waitFor({state:'visible'});
  assert.match(await notice.textContent(),/Example track.*Queued by DJ/);
  assert.equal((await notice.boundingBox()).width,450);
  assert.equal((await notice.locator('.yt-thumb').boundingBox()).width,126);
  assert.equal(await notice.locator('.yt-notice-meta b').evaluate(n=>getComputedStyle(n).fontSize),'22px');
  assert.equal((await page.locator('.yt-volume-pill .ibtn').first().boundingBox()).width,40);
  for(const width of [800,375,240]){
   await page.setViewportSize({width,height:500});
   await page.mouse.move(width-2,2);await rail.hover();await fly.waitFor({state:'visible'});
   const preview=fly.locator(".yt-rail-preview");assert.equal(await preview.isVisible(),true);assert.equal(await preview.textContent(),"Example track");assert.ok((await preview.boundingBox()).y<(await fly.locator(".yt-volume-pill").boundingBox()).y);
   const f=await fly.boundingBox(),r=await rail.boundingBox(),s=await page.locator('.room-stage').boundingBox();
   assert.ok(f.x>=r.x+r.width);assert.ok(f.x+f.width<=width+1);assert.ok(f.y>=0&&f.y+f.height<=500);
   assert.ok(Math.abs(s.x-67)<1,'popover must not move the camera stage');
  }
  await page.evaluate(()=>{fixture.side.classList.add('expanded');fixture.ui.setExpanded(true);});
  assert.equal(await notice.isVisible(),false);assert.equal(await fly.isVisible(),false);
  await page.evaluate(()=>fixture.ctx.emit('youtube',{type:'play',id:'ZYXWVUTSRQP',queueid:2,title:'Expanded'}));
  assert.equal(await notice.isVisible(),false);
  await page.evaluate(()=>{fixture.ctx.tickYoutube();});
  const close=page.locator('.yt-now-close'),card=page.locator('.yt-head'),title=page.locator('.yt-now-title');
  await close.waitFor({state:'visible'});
  const c=await close.boundingBox(),panel=await card.boundingBox(),t=await title.boundingBox();
  assert.ok(c.x+c.width<=panel.x+panel.width+1 && c.y>=panel.y-1,'close button stays in the header beside the volume controls');
  assert.ok(t.y>=c.y+c.height-1||t.x+t.width<=c.x+1,'title cannot sit under close button');
  await page.waitForFunction(()=>{fixture.ctx.tickYoutube();return !fixture.side.querySelector(".yt-now-close").disabled;},{},{timeout:6000});
  await close.click();
  assert.equal(await page.evaluate(()=>sent.some(m=>m.type==='remove'&&m.id===2)),true);
  assert.equal(await close.isDisabled(),true);
 }finally{await browser.close();}
});
