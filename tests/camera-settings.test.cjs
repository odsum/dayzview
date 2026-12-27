const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const main=fs.readFileSync(require.resolve('../main.js'),'utf8');
function mount(storage){
 const callbacks=[],events=[];
 class Element{
  constructor(){this.dataset={};const styles=new Map();this.style={setProperty:(k,v)=>styles.set(k,v),getPropertyValue:k=>styles.get(k)};this.classList={toggle(){}};}
  append(){}attachShadow(){return new Element();}remove(){}
 }
 const document={readyState:'complete',hidden:false,documentElement:new Element(),adoptedStyleSheets:[]};
 const ctx={el:()=>new Element(),store:{get:(k,d)=>storage.get(k)??d,set:(k,v)=>storage.set(k,String(v))},
   subscribe(){},emit:(...args)=>events.push(args),layoutCams(){},buildSidebar:()=>({side:new Element(),speakerOverlay:new Element(),renderMembers(){},renderSpeakers(){}}),
   buildMedia:()=>({box:new Element(),sync(){}}),buildDock:()=>({dock:new Element()}),icon:()=>new Element(),onCleanup:f=>callbacks.push(f),
   updateOrder(){},flushChat(){},listen(){},syncCams(){},interval(){}};
 const window={__SUI_CTX:ctx,__SUI_THEME:'',DZVCameraLayout:{quality:v=>v||'performance'}};
 vm.runInNewContext(main,{window,document,CSSStyleSheet:class{replaceSync(){}},ResizeObserver:class{observe(){}disconnect(){}}});
 return {ctx,events,callbacks};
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
 assert.doesNotMatch(theme,/data-camera-info=false[^{}]*\.cam-tools/);
});
