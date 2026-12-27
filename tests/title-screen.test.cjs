const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../title-screen.js'),'utf8');
function harness(operator=false){
  const timers=new Map(),nodes=[],listeners=new Map();let next=0;
  const el=tag=>({tag,children:[],append(...kids){this.children.push(...kids)},attachShadow(){return this.shadow=el('shadow')},setAttribute(){},remove(){this.removed=true;}});
  const win={DZVArt:{titleUrl:()=> 'chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/assets/ui/title-screen.webp'},DZV_HOST_VIEW:operator,
    addEventListener:(n,f)=>listeners.set(n,f),removeEventListener:(n,f)=>{if(listeners.get(n)===f)listeners.delete(n)},postMessage(){}};
  const doc={documentElement:{append(n){nodes.push(n)}},createElement:el};
  vm.runInNewContext(code,{window:win,document:doc,location:{origin:'https://stumblechat.com'},setTimeout(fn,ms){timers.set(++next,{fn,ms});return next},clearTimeout(id){timers.delete(id)}});
  return {win,nodes,timers};
}
test('title plays once after image load, disappears after two seconds, never in operator mode',()=>{
  const {win,nodes,timers}=harness();win.DZVTitle.show();win.DZVTitle.show();
  assert.equal(nodes.length,1);const [style,img]=nodes[0].shadow.children;
  assert.match(style.textContent,/pointer-events:none/);assert.match(style.textContent,/2s ease-in-out/);
  img.onload();assert.equal(img.className,'run');assert.equal(timers.size,1);
  const timer=[...timers.values()][0];assert.equal(timer.ms,2000);timer.fn();assert.equal(nodes[0].removed,true);
  win.DZVTitle.show();assert.equal(nodes.length,1);
  const host=harness(true);host.win.DZVTitle.show();assert.equal(host.nodes.length,0);
});
test('cancelling pending splash never displays a later image',()=>{
  const {win,nodes,timers}=harness();win.DZVTitle.show();win.DZVTitle.hide();
  nodes[0].shadow.children[1].onload();assert.equal(timers.size,0);assert.equal(nodes[0].removed,true);
});
