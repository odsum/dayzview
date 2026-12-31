const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;try{({chromium}=require('playwright'));}catch{}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('reset restores sidebar defaults without erasing rankings or favourites',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:executable||undefined,args:['--no-sandbox']});
 try{
  const p=await browser.newPage();
  const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.route('https://fixture.test/**',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'}));
  await p.goto('https://fixture.test/room/test');
  await p.evaluate(()=>{
   for(const [key,value] of Object.entries({chatSeconds:90,sideColor:'#882233',camWidth:65,pinchMode:true,cameraInfo:false,cameraQuality:'full',gameNotifications:false,gameBackground:true,favorites:'["Nova"]'}))localStorage.setItem('dayzview.'+key,value);
  });
  for(const file of ['command-prefix','filters','core','member-filter','icons','camera-layout','theme','native','chat','youtube','sidebar'])await p.addScriptTag({path:require.resolve('../'+file+'.js')});
  const result=await p.evaluate(()=>{
   const ctx=window.__SUI_CTX;
   const dummy=()=>document.createElement('div');
   ctx.pm={total:0};ctx.buildPrivateInbox=()=>({wrap:dummy(),inbox:dummy(),rail:dummy(),refreshVisibility(){},closePicker(){}});
   ctx.activity.set('1',{msgs:7});
   ctx.applyCameraInfo=v=>ctx.cameraInfo=v;ctx.applyCamsWidth=v=>ctx.width=v;
   ctx.applyPinchMode=v=>ctx.pinchMode=v;ctx.applyCameraQuality=v=>ctx.cameraQuality=v;
   ctx.resetPinchLayout=()=>ctx.layoutReset=true;
   const {side,renderSpeakers,speakerOverlay}=ctx.buildSidebar();
   ctx.users.set('1',{nick:'Nova',namebackgroundcolor:'#be2378'});
   ctx.speakers=()=>['1'];ctx.nameOf=()=> 'Nova';renderSpeakers();
   if(speakerOverlay.firstElementChild.style.backgroundColor)throw new Error('Personal colour leaked into the speaker monitor');
   const reset=side.querySelector('.settings-reset-row button:last-child');
   window.confirm=()=>false;reset.click();
   const previous=ctx.store.get('dayzview.chatSeconds');
   window.confirm=()=>true;reset.click();
   return [previous,ctx.store.get('dayzview.chatSeconds'),ctx.width,ctx.cameraInfo,ctx.cameraQuality,ctx.pinchMode,ctx.layoutReset,ctx.gameNotifications,ctx.store.get('dayzview.gameBackground'),ctx.store.get('dayzview.sideColor'),ctx.activity.get('1').msgs,ctx.store.json('dayzview.favorites')];
  });
  assert.deepEqual(errors,[]);
  assert.deepEqual(result,['90','20',100,true,'performance',false,true,true,'false',null,7,['Nova']]);
 }finally{await browser.close();}
});
