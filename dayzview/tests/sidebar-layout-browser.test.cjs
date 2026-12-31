// Offline fixture: actual theme, app mount, dock, and ResizeObserver. Run with
// Playwright's Chromium or set DAYZVIEW_TEST_CHROMIUM to a local Chromium binary.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
let chromium;
try { ({chromium}=require('playwright')); } catch {}
const executable=process.env.DAYZVIEW_TEST_CHROMIUM||'';
const available=!!chromium&&(fs.existsSync(executable)||fs.existsSync(chromium.executablePath()));
test('collapsed rail reserves 5px and expanded sidebar does not resize cameras or avatar bar',{skip:!available},async()=>{
 const browser=await chromium.launch({headless:true,executablePath:fs.existsSync(executable)?executable:undefined,args:['--no-sandbox']});
 try {
  const page=await browser.newPage({viewport:{width:1280,height:800},reducedMotion:'reduce'});
  await page.setContent('<!doctype html><html><body></body></html>');
  await page.evaluate(()=>{
   const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
   const store=new Map([['dayzview:dock-position','{"left":8,"top":50}']]);
   const ctx=window.__SUI_CTX={
    el,users:new Map(),cams:new Map(),roomPath:"/room/fixture",nameOf:h=>"User "+h,createAvatar:(name,u,cls)=>el("span",cls,name[0]),setLabel:(node,label)=>node.setAttribute("aria-label",label),timeout:(fn,ms)=>setTimeout(fn,ms),clear:id=>clearTimeout(id),F:()=>({gamePrefix:'$'}),store:{get:(k,d)=>store.get(k)??d,set:(k,v)=>store.set(k,v),json:(k,d)=>store.has(k)?JSON.parse(store.get(k)):d},
    icon:name=>el('span','icon',name.slice(0,1)),subscribe(){},emit(){},listen:(node,type,fn,opts)=>node.addEventListener(type,fn,opts),
    buildSidebar(){const side=el('aside','side'),speakerOverlay=el('aside','speaking');speakerOverlay.append(el('span','speaking-pill','A long speaker name'));return {side,speakerOverlay,renderMembers(){},renderSpeakers(){}};},
    buildMedia:()=>({box:el('div'),sync(){}}),onCleanup(){},updateOrder(){},flushChat(){},syncCams(){},interval(){},
    layoutCalls:0,layoutCams(){
      ctx.layoutCalls++;
      if(!ctx.ui||!ctx.fluidCamera)return;
      const box=ctx.ui.cams;
      if(!box.clientWidth||!box.clientHeight)return;
      ctx.fluidCamera.layout([...ctx.cams.values()],{x:0,y:8,w:box.clientWidth,h:box.clientHeight-8});
    }
   };

  });
  for(const name of ['theme.js','camera-layout.js','fluid-layout.js','fluid-cams.js','dock.js','main.js'])await page.addScriptTag({path:require.resolve('../'+name)});
  // Stress a real fluid layout with enough cameras to guarantee avatar-only
  // tiles even at wide desktop sizes. Videos have no network/audio tracks.
  await page.evaluate(()=>{
    const ctx=__SUI_CTX;
    ctx.pinchMode=true;
    for(let i=0;i<48;i++){
      const node=ctx.el('div','cam'),video=ctx.el('video');
      node.append(video);ctx.ui.cams.append(node);
      ctx.users.set(String(i),{username:'user'+i,nick:'User '+i,guest:0});
      ctx.cams.set(video,{seq:i,owner:String(i),node,video});
    }
    ctx.fluidCamera=ctx.createFluidCams(ctx.ui.cams);ctx.layoutCams();
  });
  await page.keyboard.press('a'); // opens dock with old saved X under the rail
  const check=async(expanded,width,camWidth=100)=>{
   await page.setViewportSize({width,height:600});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   const change=await page.evaluate(({expanded,camWidth})=>{
    const ctx=__SUI_CTX,side=ctx.ui.side;
    const before=ctx.layoutCalls,oldWidth=ctx.ui.cams.clientWidth;
    side.classList.toggle('expanded',expanded);
    ctx.syncRoomLayout();
    const newWidth=ctx.ui.cams.clientWidth;
    return {before,changed:oldWidth!==newWidth};
   },{expanded,camWidth});
   if(change.changed)await page.waitForFunction(before=>__SUI_CTX.layoutCalls>before,change.before);
   await page.evaluate(camWidth=>__SUI_CTX.applyCamsWidth(camWidth),camWidth);
   const boxes=await page.evaluate(()=>{
    const {side,railSlot,stage,cams,dock}=__SUI_CTX.ui;
    const rect=e=>{const {left,right,width}=e.getBoundingClientRect();return {left,right,width};};
    const rail=cams.querySelector('.fluid-avatar-rail:not([hidden])');
    return {side:rect(side),railSlot:rect(railSlot),stage:rect(stage),cams:rect(cams),dock:rect(dock),chat:rect(stage.querySelector('.chat')),speaking:rect(stage.querySelector('.speaking')),rail:rail?rect(rail):null,tiles:[...cams.querySelectorAll('.cam:not([hidden])')].map(rect)};
   });
   const epsilon=1;
   assert.ok(Math.abs(boxes.stage.left-boxes.railSlot.right-5)<epsilon,JSON.stringify(boxes));
   if(!expanded){
    assert.ok(Math.abs(boxes.stage.left-boxes.side.right-5)<epsilon,JSON.stringify(boxes));
   }else{
    assert.ok(boxes.side.right>boxes.stage.left,'expanded sidebar may cover cameras');
   }
   const diagnostics=await page.evaluate(()=>__SUI_CTX.layoutDiagnostics());
   assert.equal(diagnostics.revision,'sidebar-rail-5px-v3');
   assert.ok(Math.abs(diagnostics.gutter-5)<epsilon);
   assert.equal(diagnostics.overlap,false);
   assert.ok(boxes.stage.width>0,JSON.stringify(boxes));
   for(const name of ['cams','dock','chat','speaking']){
    if(name==='cams'&&camWidth===0)continue;
    assert.ok(boxes[name].left>=boxes.stage.left-epsilon,name+JSON.stringify(boxes));
    assert.ok(boxes[name].right<=boxes.stage.right+epsilon,name+JSON.stringify(boxes));
   }
   assert.ok(Math.abs(boxes.cams.width-boxes.stage.width*camWidth/100)<epsilon,JSON.stringify({width,camWidth,cam:boxes.cams,stage:boxes.stage}));
   if(camWidth>0){
    if(width<=900)assert.ok(boxes.rail,'avatar rail must actually exist at narrower test sizes');
    if(boxes.rail){
      assert.ok(boxes.rail.left>=boxes.cams.left-epsilon);
      assert.ok(boxes.rail.right<=boxes.cams.right+epsilon);
      assert.ok(Math.abs(boxes.rail.width-boxes.cams.width)<epsilon);
    }
    for(const tile of boxes.tiles)assert.ok(tile.left>=boxes.cams.left-epsilon&&tile.right<=boxes.cams.right+epsilon,JSON.stringify({width,camWidth,tile,cam:boxes.cams}));
   }
   return boxes;
  };
  for(const width of [1920,1280,901,900,768,480,375,320,240]){
   const collapsed=await check(false,width);
   const expanded=await check(true,width);
   assert.ok(Math.abs(expanded.stage.width-collapsed.stage.width)<1,'hover must not resize the stage');
   if(collapsed.rail&&expanded.rail)assert.ok(Math.abs(expanded.rail.width-collapsed.rail.width)<1);
   await check(true,width,50);
   await check(true,width,0);
   await check(false,width);
  }
  // Drag the dock toward the sidebar: it must stop on the stage boundary.
  await check(false,1280);
  const handle=await page.locator('#sui-host .dock-drag-handle').boundingBox();
  assert.ok(handle);
  await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
  await page.mouse.down();await page.mouse.move(1,handle.y+handle.height/2);await page.mouse.up();
  const dock=await page.locator('#sui-host .dock').boundingBox();
  const stage=await page.locator('#sui-host .room-stage').boundingBox();
  assert.ok(dock.x>=stage.x-1);
 }finally{await browser.close();}
});
