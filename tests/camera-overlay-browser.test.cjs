// Actual CSS geometry and delayed hit-testing, using offline test tiles.
// Run with Playwright Chromium (or DAYZVIEW_TEST_CHROMIUM).
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;try{({chromium}=require('playwright'));}catch{}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('camera overlay centers, fits beside the reserved HUD column, wraps and delays across all tile sizes',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--no-sandbox']});
 try{
  const page=await browser.newPage({viewport:{width:900,height:600}});
  await page.setContent('<!doctype html><html><body><div id="host"></div></body></html>');
  await page.addScriptTag({path:require.resolve('../theme.js')});
  await page.evaluate(()=>{
   const root=document.getElementById('host').attachShadow({mode:'open'});
   const style=document.createElement('style');style.textContent=window.__SUI_THEME;root.append(style);
   const app=document.createElement('div');app.className='app';root.append(app);
   const buttons=count=>Array.from({length:count},(_,i)=>'<button class="ibtn glass">'+i+'</button>').join('');
   app.innerHTML='<div class="cam" data-user="u" tabindex="0" style="top:20px;left:20px"><video></video>'+
    '<div class="cam-level"><span class="cam-level-text">LV 5</span><div class="cam-level-row"><span class="cam-stat-row"><span class="cam-health" style="--pct:60" title="Health: 60% (60/100)"><svg class="icon"></svg></span><span class="cam-stat-value">80/100</span></span><span class="cam-stat-row"><span class="cam-xp" style="--pct:40" title="Experience: 40% (400/1000)"><svg class="icon"></svg></span><span class="cam-stat-value">40/100</span></span></div></div>'+
    '<div class="cam-tools"><div class="cam-center-actions">'+Array.from({length:3},()=>'<div class="cam-action-pill">'+buttons(2)+'</div>').join('')+'</div><div class="cam-hover-controls"><label class="cam-hover-volume"><input type="range" class="range cam-hover-volume-range"></label><div class="cam-hover-actions">'+buttons(1)+'</div></div><div class="cam-moderation-actions">'+buttons(3)+'</div></div>'+
    '<div class="cam-bottom-controls"><span class="cam-location">Downtown</span><span class="nick"><span class="cam-name">Nickname_Long_16</span></span></div></div>';
  });
  for(const [quality,fit] of [["full","cover"],["balanced","contain"],["performance","contain"]]){
   await page.locator(".app").evaluate((app,q)=>app.dataset.cameraQuality=q,quality);
   assert.equal(await page.locator(".cam video").evaluate(video=>getComputedStyle(video).objectFit),fit);
  }
  await page.locator(".app").evaluate(app=>delete app.dataset.cameraQuality);
  const styleCheck=await page.evaluate(()=>{
   const root=document.getElementById('host').shadowRoot,cam=root.querySelector('.cam');
   const borders=['.cam-hover-controls','.cam-hover-volume','.cam-hover-volume-range'].map(sel=>getComputedStyle(cam.querySelector(sel)).borderTopWidth);
   const button=document.createElement('button');button.className='fluid-avatar-button speaking';
   root.querySelector('.app').append(button);
   const fallback=getComputedStyle(button).borderColor;
   button.style.setProperty('--voice-color','#be2378');
   const ring=getComputedStyle(button).borderColor;
   button.remove();
   return {borders,fallback,ring};
  });
  assert.deepEqual(styleCheck,{borders:['0px','0px','0px'],fallback:'rgb(74, 222, 128)',ring:'rgb(190, 35, 120)'});
  const check=async(size,w,h)=>{
   await page.mouse.move(850,550);await page.waitForTimeout(500);
   await page.evaluate(({size,w,h})=>{const c=document.getElementById('host').shadowRoot.querySelector('.cam');Object.assign(c.style,{width:w+'px',height:h+'px'});c.dataset.size=size;},{size,w,h});
   await page.mouse.move(20+w/2,20+h/2);
   const state=()=>page.evaluate(()=>{
    const c=document.getElementById('host').shadowRoot.querySelector('.cam'),r=e=>{const {left,right,top,bottom,width,height}=e.getBoundingClientRect();return {left,right,top,bottom,width,height};},t=c.querySelector('.cam-tools'),b=c.querySelector('.cam-bottom-controls'),l=c.querySelector('.cam-level'),g=c.querySelector('.cam-center-actions');
    const levelText=getComputedStyle(c.querySelector('.cam-level-text')),values=[...c.querySelectorAll('.cam-stat-value')].map(n=>getComputedStyle(n).display);
    return {cam:r(c),tools:r(t),bottom:r(b),level:r(l),levelText:r(c.querySelector('.cam-level-text')),health:r(c.querySelector('.cam-health')),xp:r(c.querySelector('.cam-xp')),group:r(g),visibility:getComputedStyle(t).visibility,childVisibility:getComputedStyle(g).visibility,scroll:t.scrollHeight>=t.clientHeight,ring:getComputedStyle(c.querySelector('.cam-health')).backgroundColor,healthPointer:getComputedStyle(c.querySelector('.cam-health')).pointerEvents,levelBorder:levelText.borderTopWidth,levelBorderColor:levelText.borderTopColor,levelBackground:levelText.backgroundColor,levelFont:levelText.fontSize,camFont:getComputedStyle(c).getPropertyValue('--cam-font'),valueDisplays:values};
   });
   const before=await state();assert.equal(before.visibility,'hidden');assert.equal(before.childVisibility,'hidden');
   await page.waitForTimeout(550);
   const a=await state();assert.equal(a.visibility,'visible');assert.equal(a.childVisibility,'visible');
   assert.ok(a.tools.left>=a.cam.left && a.tools.right<=a.cam.right);
   assert.ok(a.tools.bottom<=a.bottom.top+1 && a.tools.width>=a.cam.width-2,'controls occupy the full camera above the nickname');
   assert.ok(Math.abs(a.health.top-a.xp.top)<=1,'health and experience rings share a row');
   assert.ok(a.health.right<a.xp.left,'the rings have spacing between them');
   assert.ok(a.levelText.right<a.health.left,'the ring pair sits beside the level pill');
   assert.equal(a.healthPointer,'auto','the health ring can show its native tooltip');
   assert.deepEqual(a.valueDisplays,['none','none'],'health and XP pills stay hidden on hover');
   assert.equal(a.levelBorder,'1px');assert.equal(a.levelBorderColor,'rgb(255, 255, 255)');
   assert.equal(a.levelBackground,'rgba(0, 0, 0, 0)');
   assert.ok(parseFloat(a.levelFont)<parseFloat(a.camFont),'level text is smaller than the camera overlay font');
   assert.ok(Math.abs((a.group.left+a.group.right)/2-(a.tools.left+a.tools.right)/2)<=8);
   assert.ok(a.level.left-a.cam.left<=12);assert.equal(a.ring,'rgba(0, 0, 0, 0)');
   assert.ok(a.scroll);
  };
  for(const [size,w,h] of [['normal',450,338],['compact',230,173],['small',150,112],['tiny',94,70]])await check(size,w,h);
 }finally{await browser.close();}
});
