const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const main=fs.readFileSync(require.resolve('../main.js'),'utf8');
function mount(storage){
 const callbacks=[],events=[],observed=[];
 class Element{
  constructor(className=""){this.className=className;this.children=[];this.dataset={};const styles=new Map();this.style={setProperty:(k,v)=>styles.set(k,v),getPropertyValue:k=>styles.get(k)};this.classList={toggle(){},contains(){return false;}};}
  getBoundingClientRect(){return this.rect??{left:0,right:0,width:0};}
  append(...nodes){this.children.push(...nodes);}attachShadow(){return new Element();}remove(){}
 }
 const document={readyState:'complete',hidden:false,documentElement:new Element(),adoptedStyleSheets:[]};
 const ctx={el:(tag,className)=>new Element(className),store:{get:(k,d)=>storage.get(k)??d,set:(k,v)=>storage.set(k,String(v))},
   subscribe(){},emit:(...args)=>events.push(args),layoutCams(){},buildSidebar:()=>({side:new Element(),speakerOverlay:new Element(),renderMembers(){},renderSpeakers(){}}),
   buildMedia:()=>({box:new Element(),sync(){}}),buildDock:()=>({dock:new Element()}),icon:()=>new Element(),onCleanup:f=>callbacks.push(f),
   updateOrder(){},flushChat(){},listen(){},syncCams(){},interval(){}};
 const window={__SUI_CTX:ctx,__SUI_THEME:'',DZVCameraLayout:{quality:v=>v||'performance'}};
 vm.runInNewContext(main,{window,document,CSSStyleSheet:class{replaceSync(){}},ResizeObserver:class{observe(node){observed.push(node);}disconnect(){}}});
 return {ctx,events,callbacks,observed};
}
test('camera info defaults on, toggles without relayout and persists across room reload',()=>{
 const store=new Map();const first=mount(store);
 assert.equal(first.ctx.ui.app.dataset.cameraInfo,'true');
 let layouts=0;first.ctx.layoutCams=()=>layouts++;
 first.ctx.applyCameraInfo(false);
 assert.equal(first.ctx.ui.app.dataset.cameraInfo,'false');
 assert.equal(store.get('dayzview.cameraInfo'),'false');
 assert.equal(layouts,0,'HUD switch does not touch video geometry');
 const second=mount(store);
 assert.equal(second.ctx.ui.app.dataset.cameraInfo,'false');
 second.ctx.applyCameraInfo(true);
 assert.equal(store.get('dayzview.cameraInfo'),'true');
 assert.equal(mount(store).ctx.ui.app.dataset.cameraInfo,'true');
});
test('camera info switch is wired in sidebar and CSS only hides labels and speaking outline',()=>{
 const sidebar=fs.readFileSync(require.resolve('../sidebar.js'),'utf8'),theme=fs.readFileSync(require.resolve('../theme.js'),'utf8');
 assert.match(sidebar,/settingsRow\.append\(background,notificationSetting,cameraInfoSetting\)/);
 assert.match(sidebar,/cameraInfoButton\.onclick=\(\)=>ctx\.applyCameraInfo\?\.\(ctx\.cameraInfo===false\)/);
 assert.match(theme,/data-camera-info=false\] \.cam :is\(\.cam-level,\.cam-bottom-controls\)\{display:none!important\}/);
 assert.doesNotMatch(theme,/data-camera-info=false[^{}]*\.cam-tools[^{}]*\{[^{}]*(?:display:none|visibility:hidden)/);
});

test('Pinch & Squeeze is off by default, persists and schedules a layout only when toggled',()=>{
 const store=new Map(),first=mount(store);assert.equal(first.ctx.pinchMode,false);
 let layouts=0,disabled=0;first.ctx.layoutCams=()=>layouts++;first.ctx.fluidCamera={deactivate:()=>disabled++};
 first.ctx.applyPinchMode(true);assert.equal(store.get('dayzview.pinchMode'),'true');assert.equal(layouts,1);assert.equal(mount(store).ctx.pinchMode,true);
 first.ctx.applyPinchMode(false);assert.equal(disabled,1);assert.equal(layouts,2);assert.equal(mount(store).ctx.pinchMode,false);
 const sidebar=fs.readFileSync(require.resolve('../sidebar.js'),'utf8');assert.match(sidebar,/Pinch & Squeeze Mode/);assert.match(sidebar,/ctx\.applyPinchMode\?\.\(pinchToggle.checked\)/);
});

test('permanent rail slot and stage are separate children; only rail/camera sizing is observed',()=>{
 const {ctx,observed}=mount(new Map());
 assert.deepEqual(ctx.ui.app.children,[ctx.ui.railSlot,ctx.ui.stage]);
 assert.deepEqual(ctx.ui.railSlot.children,[ctx.ui.side]);
 assert.equal(ctx.ui.stage.className,'room-stage');
 assert.ok(ctx.ui.stage.children.includes(ctx.ui.cams));
 assert.ok(ctx.ui.stage.children.includes(ctx.ui.dock));
 assert.ok(ctx.ui.stage.children.some(el=>el.className==='chat'));
 assert.deepEqual(observed,[ctx.ui.railSlot,ctx.ui.cams]);
 ctx.applyCamsWidth(50);
 assert.equal(ctx.ui.app.style.getPropertyValue('--cams-width'),'50%');
 ctx.applyCamsWidth(0);
 assert.equal(ctx.ui.app.dataset.camerasHidden,'true');
 const theme=fs.readFileSync(require.resolve('../theme.js'),'utf8');
 assert.match(theme,/--room-gap: 5px/);
 assert.match(theme,/\.rail-slot \{[^}]*width: var\(--rail\)[^}]*overflow: visible/);
 assert.match(theme,/\.side\.expanded \{ width: var\(--panel\)/);
 assert.doesNotMatch(theme,/expanded[^{}]*\.room-stage\s*\{/);
 assert.match(theme,/--stage-left: max\(var\(--fallback-left\), var\(--measured-left, 0px\)\)/);
 assert.match(theme,/\.room-stage \{[^}]*position: absolute[^}]*left: var\(--stage-left\)[^}]*overflow: hidden; contain: paint/);
 assert.match(theme,/\.fluid-avatar-rail\{position:absolute;left:0;right:0;bottom:0;width:auto;max-width:100%/);
 assert.match(theme,/left: clamp\(0px, calc\(var\(--dock-x, 0px\) - var\(--stage-left\)\)/);

});

test('sidebar build exposes a measured gutter on demand, not a guessed value',()=>{
 const {ctx}=mount(new Map());
 ctx.ui.side.rect={left:0,right:62,width:62};
 ctx.ui.railSlot.rect={left:0,right:62,width:62};
 ctx.ui.stage.rect={left:67,right:500,width:433};
 ctx.ui.cams.rect={left:67,right:500,width:433};
 const result=ctx.layoutDiagnostics();
 assert.equal(result.revision,'sidebar-rail-5px-v3');
 assert.equal(result.gutter,5);
 assert.equal(result.active,true);
 ctx.ui.stage.rect={left:60,right:500,width:440};
 assert.equal(ctx.layoutDiagnostics().gutter,-2,'overlap must be reported as a negative gap');
 assert.equal(ctx.layoutDiagnostics().overlap,true);
 // The expanded menu may cover cameras, but the permanent slot and avatar
 // rail must still be outside the collapsed sidebar.
 ctx.ui.side.classList.contains=name=>name==='expanded';
 ctx.ui.side.rect={left:0,right:304,width:304};
 ctx.ui.stage.rect={left:67,right:500,width:433};
 const avatar={getBoundingClientRect:()=>({left:67,right:500,width:433})};
 ctx.ui.cams.querySelector=()=>avatar;
 const expanded=ctx.layoutDiagnostics();
 assert.equal(expanded.gutter,5);
 assert.equal(expanded.sidebarGap,-237);
 assert.equal(expanded.overlap,false,'intentional expanded overlay is not a bug');
 assert.equal(expanded.avatarRail.left,67);
 avatar.getBoundingClientRect=()=>({left:0,right:500,width:500});
 assert.equal(ctx.layoutDiagnostics().overlap,true,'avatar rail crossing the reserved strip is a bug');
 ctx.applyCamsWidth(0);
 assert.equal(ctx.layoutDiagnostics().avatarRail,null,'zero-width hidden camera surface has no active rail');
});

test('permanent rail border determines stage inset; expanded width does not relayout',()=>{
 const {ctx}=mount(new Map()),{app,side,railSlot,stage}=ctx.ui;
 app.rect={left:0,right:1280,width:1280};
 let relayouts=0;ctx.layoutCams=()=>relayouts++;
 for(const [width,expected] of [[62,67],[51,56],[48.25,53.25],[62,67]]){
   railSlot.rect=side.rect={left:0,right:width,width};
   assert.equal(ctx.syncRoomLayout(),true);
   assert.equal(stage.style.getPropertyValue('--measured-left'),expected+'px');
   assert.equal(ctx.syncRoomLayout(),false,'no redundant geometry writes');
 }
 assert.equal(relayouts,4);
 side.rect={left:0,right:304,width:304};
 assert.equal(ctx.syncRoomLayout(),false,'expanded menu may cover stage but never change its width');
 assert.equal(stage.style.getPropertyValue('--measured-left'),'67px');
 assert.equal(relayouts,4);
 ctx.nativeView=true;
 side.rect={left:0,right:0,width:0};
 assert.equal(ctx.syncRoomLayout(),false,'native controls cannot reset the reserved space');
});
