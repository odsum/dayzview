const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const win={};for(const name of ['camera-layout.js','fluid-layout.js'])vm.runInNewContext(fs.readFileSync(require.resolve('../'+name),'utf8'),{window:win});
const G=win.DZVFluidLayout,A=win.DZVCameraLayout;
const box=(x,y,w,h)=>({x,y,w,h});const json=x=>JSON.parse(JSON.stringify(x));
const spec=(w=1280,h=800,mode='performance',dpr=1,rail=0)=>G.spec({x:8,y:8,w,h},A.profiles[mode],dpr,rail,mode==='full');
test('custom geometry honors display budgets and never overlaps/resizes beyond grid for crowded rooms',()=>{
 for(const count of [1,4,10,20,50])for(const [w,h] of [[1280,800],[1920,1080],[320,440],[250,120],[3840,2160]])for(const mode of ['performance','balanced','full'])for(const dpr of [1,2]){
  const s=spec(w,h,mode,dpr,55),ids=Array.from({length:count},(_,i)=>'u:'+i),prefs=new Map(ids.map((id,i)=>[id,box(i%4*4,Math.floor(i/4)%4*3,Math.min(16,i===0?12:4),i===0?10:3)]));
  const layout=G.solve(ids,prefs,s,ids[0]);let area=0;
  for(const [id,r] of layout){
   assert.ok(ids.includes(id));assert.ok(r.x>=0&&r.y>=0&&r.x+r.w<=16&&r.y+r.h<=12);assert.ok(r.w>=s.minW&&r.h>=s.minH);
   assert.ok([...layout].every(([other,b])=>other===id||!G.overlaps(r,b)));
   const p=G.pixels(r,s);assert.ok(p.x>=8&&p.y>=8&&p.x+p.w<=w+8&&p.y+p.h<=h+8);area+=p.w*p.h*dpr*dpr;
   assert.ok(p.w*(mode==='full'?1:dpr)<=A.profiles[mode].largest);
  }
  assert.ok(area<=A.profiles[mode].pixels+1e-8);
 }
});
test('swap exchanges exact slots and valid empty space drop does not move other cameras',()=>{
 const s=spec(),a=box(0,0,6,6),b=box(6,0,5,4),layout=new Map([['a',a],['b',b]]);
 const hit=G.drop(layout,'a',{x:8,y:2},s);assert.equal(hit.target,'b');
 const swapped=G.swap(layout,'a','b');assert.deepEqual(json(swapped.get('a')),b);assert.deepEqual(json(swapped.get('b')),a);
 const move=G.drop(layout,'a',{x:13,y:9},s);assert.ok(move.rect);assert.ok(!G.overlaps(move.rect,b));assert.ok(G.contains(move.rect,{x:13,y:9}));
 assert.equal(G.drop(layout,'a',{x:-1,y:3},s),null);assert.equal(G.drop(layout,'a',{x:1,y:1},s),null);
});
test('pinch focus preserves unrelated anchors, squeezes neighbors and restores preferred positions after shrink',()=>{
 const s=spec(),ids=['a','b','c','d'],prefs=new Map([['a',box(0,0,8,6)],['b',box(8,0,8,6)],['c',box(0,6,8,6)],['d',box(8,6,8,6)]]);
 const original=G.solve(ids,prefs,s);assert.equal(original.size,4);
 const bigger=G.resize(prefs.get('a'),2,{x:2,y:2});prefs.set('a',bigger);
 const zoom=G.solve(ids,prefs,s,'a');assert.ok(zoom.size<4);assert.equal(zoom.get('a').w,s.maxW);
 prefs.set('a',box(0,0,8,6));const recovered=G.solve(ids,prefs,s,'a');assert.equal(recovered.size,4);assert.deepEqual(json([...recovered]),json([...original]));
 prefs.set('a',box(0,0,1,1));assert.equal(G.solve(ids,prefs,s,'a').has('a'),false);
 prefs.set('a',G.restore(prefs.get('a'),s));assert.equal(G.solve(ids,prefs,s,'a').has('a'),true);
});
test('room storage sanitizes bounds, persists named accounts only, guest and malformed keys are excluded',()=>{
 assert.equal(G.account({username:'ALICE',guest:0}),'u:alice');assert.equal(G.account({username:'guest',guest:1}),null);assert.equal(G.account({username:'x',guest:true}),null);assert.equal(G.account({username:'unknown-status'}),null);
 assert.notEqual(G.storageKey('/room/A'),G.storageKey('/room/B'));
 const decoded=G.decode([['s:1',box(0,0,2,2)],['u:alice',box(-9,50,100,100)],['u:b',box(0,0,NaN,3)],['__proto__',box(0,0,1,1)]]);
 assert.deepEqual(json([...decoded]),[['u:alice',box(0,0,16,12)]]);
 assert.deepEqual(json(G.encode(new Map([['u:a',box(0,0,3,3)],['s:2',box(0,0,3,3)]]))),[['u:a',box(0,0,3,3)]]);
});
test('performance pinch canvas uses full width and centres vertically above the avatar rail',()=>{
 const s=G.spec({x:8,y:8,w:1600,h:1000},{pixels:1600*900,largest:960},2,62);
 assert.equal(s.x,8);assert.equal(s.w,1600);
 assert.ok(Math.abs((s.y-8)-(938-s.h-(s.y-8)))<=1);
});
