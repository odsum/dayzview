const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
function settingsFixture(storage=new Map()){
 const events=new Map(),timers=[];
 const el=(tag,className,textContent='')=>{
   const props=new Map(),priorities=new Map(),classes=new Set((className||'').split(' '));
   return {tag,className,textContent,children:[],attributes:{},append(...nodes){this.children.push(...nodes);},
     setAttribute(k,v){this.attributes[k]=v;},
     classList:{toggle:(k,v)=>v?classes.add(k):classes.delete(k),contains:k=>classes.has(k)},
     style:{setProperty(k,v,p=''){props.set(k,v);priorities.set(k,p);},removeProperty(k){props.delete(k);priorities.delete(k);},getPropertyValue:k=>props.get(k)||'',getPropertyPriority:k=>priorities.get(k)||''}
   };
 };
 const app=el('div','app'),document={documentElement:el('html'),body:el('body')};
 const ctx={users:new Map(),el,ui:{app},store:{get:(k,d)=>storage.get(k)??d,set:(k,v)=>storage.set(k,v)},onCleanup(){},subscribe:(k,f)=>events.set(k,f),timeout:f=>timers.push(f),icon:()=>el('svg','icon')};
 const window={__SUI_CTX:ctx,DZVArt:{ref:(kind,slug)=>slug,url:slug=>slug?'chrome-extension://test/assets/districts/'+slug+'.webp':null}};
 vm.runInNewContext(source('sidebar.js'),{window,document});
 const setting=ctx.buildGameBackgroundSetting(),[preview,copy,toggle]=setting.children;
 timers.forEach(f=>f());
 return {ctx,app,setting,preview,copy,toggle,events,storage};
}
test('game background switch preserves the custom colour, follows district changes and clears on disconnect',()=>{
 const storage=new Map([['dayzview.backgroundColor','#443322']]);
 const {ctx,app,preview,copy,toggle,events,setting}=settingsFixture(storage);
 const update=()=>events.get('gameScene')();
 ctx.applyPageBackground('#443322',app);
 assert.equal(toggle.checked,false);
 assert.equal(toggle.attributes.role,'switch');
 ctx.gameDistrict={slug:'downtown',name:'Downtown'};update();
 assert.match(preview.style.getPropertyValue('--district-art'),/downtown.webp/);
 assert.equal(app.classList.contains('district-background'),false);
 toggle.checked=true;toggle.onchange();
 assert.equal(storage.get('dayzview.gameBackground'),'true');
 assert.equal(setting.classList.contains('enabled'),true);
 assert.equal(app.classList.contains('district-background'),true);
 assert.match(app.style.getPropertyValue('--district-art'),/downtown.webp/);
 assert.equal(copy.children[1].textContent,'Downtown');
 ctx.gameDistrict={slug:'docks',name:'The Docks'};update();
 assert.match(app.style.getPropertyValue('--district-art'),/docks.webp/);
 assert.equal(copy.children[1].textContent,'The Docks');
 ctx.gameDistrict=null;update();
 assert.equal(app.classList.contains('district-background'),false);
 assert.equal(app.style.getPropertyValue('--district-art'),'');
 assert.equal(copy.children[1].textContent,'Waiting for game location');
 assert.equal(settingsFixture(storage).toggle.checked,true);
 toggle.checked=false;toggle.onchange();
 assert.equal(storage.get('dayzview.gameBackground'),'false');
 assert.equal(app.style.getPropertyValue('background-color'),'#443322');
});
test('visual polish CSS keeps complete nicknames, compact rings, dark backgrounds and uncropped news portraits',()=>{
 const theme=source('theme.js'),news=source('sidepanel.css');
 assert.match(theme,/\.cam-bottom-controls\{[^}]*flex-wrap:wrap/);
 assert.match(theme,/\.cam-bottom-controls \.nick\{[^}]*width:max-content;max-width:100%;min-width:0;flex:0 0 auto/);
 assert.match(theme,/\.cam \.nick \.cam-name\{[^}]*white-space:normal;overflow:visible;overflow-wrap:anywhere;text-overflow:clip/);
 assert.doesNotMatch(theme,/\.cam[^{}]*\.nick\s*\{[^}]*max-width:45%/);
 assert.match(theme,/--ring-size:22px/);
 assert.match(theme,/\.cam-level-row\{[^}]*flex-direction:column/);
 assert.match(theme,/\.cam \.cam-level\{[^}]*opacity:\.33/);
 assert.match(theme,/grid-template-columns:max-content minmax\(0,1fr\);grid-template-rows:minmax\(0,1fr\) auto/);
 assert.match(theme,/\.cam-tools\{[^}]*grid-row:1[^}]*justify-content:safe center[^}]*overflow:auto/);
 assert.match(theme,/\.cam-bottom-controls\{position:relative;grid-column:2;grid-row:2/);
 assert.match(theme,/transition-delay:500ms/);
 assert.match(theme,/\.cam \.cam-level\{position:relative;grid-column:1;grid-row:1 \/ -1;[^}]*justify-self:start;align-self:start;flex-direction:column/);
 assert.match(theme,/\.cam-ring \.ring-progress\{[^}]*stroke-dashoffset:calc\(100 - var\(--pct,0\)\)/);
 assert.match(theme,/--chat-avatar-size: clamp\(36px, 5vw, 48px\)/);
 assert.match(theme,/\.msg-avatar \{[^}]*box-shadow: 0 3px 10px #0006/);
 assert.match(theme,/\.msg-body \{[^}]*padding: 7px;[^}]*box-shadow: 0 3px 10px #0006/);
 assert.match(theme,/\.app\.district-background\{background-image:linear-gradient\(#080d13a3,#080d13bf\),var\(--district-art\)/);
 assert.match(theme,/\.cams \{[^}]*padding: 0/);
 assert.match(theme,/--room-side-inset: 0px/);
 assert.match(theme,/--room-gap: 5px/);
 assert.match(theme,/\.side:not\(\.expanded\) \.media\{width:100%;align-items:center\}/);
 assert.match(theme,/\.cam-action-pill[^}]*border:1px solid/);
 assert.match(theme,/\.cam-location \.icon\{width:calc\(var\(--cam-loc,9px\) \+ 4px\)/);
 assert.match(news,/\.paper\{[^}]*background:#10171e/);
 assert.match(news,/\.paper \.news-portrait \.news-art \.game-art\{object-fit:contain;object-position:center top/);
});

test('on-screen composer includes emoji and Imgur tools, not a YouTube pill',()=>{
 const dock=source('dock.js');assert.doesNotMatch(dock,/shortcut-pills|label: 'YouTube'/);
 assert.match(dock,/dock.append\(dragHandle, mentions, form, picker, attachment\)/);assert.match(dock,/Search emoji/);assert.match(dock,/Paste Imgur link/);
 assert.match(dock,/ctx.youtubeAdd/); // Legacy typed shortcut only; no on-screen control.
});
