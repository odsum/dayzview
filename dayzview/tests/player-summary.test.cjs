const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const code=fs.readFileSync(require.resolve('../engine.js'),'utf8'),DZVMode=require('../mode.js');
const base='https://engine.example',url=base+'/v1/rooms/alpha',sender={id:'ext',url:'chrome-extension://ext/sidepanel.html',frameId:0};
const profile='👤 Alice\n⭐ Level 4 · 360/800 XP · ❤️ 93\n🤝 Rep 12 · 🚨 clean\n💼 Courier · 🏴 no crew\n💵 Wallet 200 · 🏦 Bank 1234';
function setup({legacy=false,roomWindow=null,nativeRows=[],avatarFetch=null}={}){
  let now=10000,fail=false,gate=null;
  const local={enabled:true,botEnabled:false,serverUrl:base},session={'tab:7':{room:'alpha',url,username:'alice',token:'private-token',enteredAt:100}};
  const requests=[],storage=obj=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,obj[k]])),set:async vals=>Object.assign(obj,vals),remove:async key=>delete obj[key]});
  const chrome={storage:{local:storage(local),session:storage(session)},runtime:{id:'ext',getURL:f=>'chrome-extension://ext/'+f},
    tabs:{get:async()=>({id:7,url:'https://stumblechat.com/room/alpha'}),onRemoved:{addListener(){}},onUpdated:{addListener(){}}}};
  if(roomWindow)chrome.scripting={executeScript:async({func})=>[{result:vm.runInNewContext('('+func.toString()+')()',{
    window:roomWindow,location:{origin:'https://stumblechat.com',pathname:'/room/alpha'},URL,document:{querySelectorAll:()=>nativeRows}
  })}]};
  const fetch=async(u,o)=>{requests.push({u,o});if(u.startsWith('https://stumblechat.com/')&&avatarFetch)return avatarFetch(u,o);if(gate)await gate;if(fail)throw new Error('offline');if(legacy&&u.endsWith('/panel-state'))return{ok:false,status:404,json:async()=>({error:'not found'})};return{ok:true,status:200,json:async()=>({reply:{ok:true,action:'profile.get',text:profile}})};};
  class Clock extends Date{static now(){return now;}}
  const ctx=vm.createContext({chrome,DZVMode,fetch,AbortSignal,Date:Clock,console,crypto,btoa});
  vm.runInContext(code,ctx);
  return {ctx,local,session,requests,advance:ms=>now+=ms,fail:()=>fail=true,setGate:p=>gate=p};
}
const call=(h,s=sender)=>h.ctx.playerSummary({payload:{tabId:7,username:'someone-else'}},s);
test('player stats use the active stored player token, only expose dashboard fields, and are cached',async()=>{
  const h=setup(),r=await call(h);
  assert.deepEqual(JSON.parse(JSON.stringify(r.profile)),{level:4,experience:360,nextLevelAt:800,bank:1234,wallet:200,name:"Alice",health:93,reputation:12,wanted:0,job:"Courier",crew:"no crew"});
  assert.ok(!JSON.stringify(r).includes('private-token'));assert.ok(!JSON.stringify(r).includes('Wallet'));
  assert.equal(h.requests[0].u,url+'/panel-state');assert.equal(h.requests[0].o.headers.authorization,'Bearer private-token');
  assert.equal(h.requests[0].o.method,'GET');assert.equal(h.requests[0].o.body,undefined);
  assert.equal(h.requests.length,1);await call(h);assert.equal(h.requests.length,1);
  h.advance(10000);h.fail();const stale=await call(h);assert.equal(stale.stale,true);assert.equal(stale.profile.bank,1234);
  assert.equal(h.requests.length,2);
});
test('room content scripts, host mode and mismatched seats cannot read personal header stats',async()=>{
  const h=setup();
  assert.equal((await call(h,{id:'ext',url:'https://stumblechat.com/room/alpha',tab:{id:7}})).error,'player panel only');
  h.local.botEnabled=true;assert.equal((await call(h)).off,true);
  h.local.botEnabled=false;h.session['tab:7'].url=base+'/v1/rooms/wrong';assert.equal((await call(h)).off,true);
  assert.equal(h.requests.length,0);
});
test('inflight summary is discarded when operator mode or the active player changes',async()=>{
  const h=setup();let release;
  h.setGate(new Promise(r=>release=r));const pending=call(h);
  await new Promise(setImmediate);h.local.botEnabled=true;release();assert.equal((await pending).off,true);
  h.local.botEnabled=false;h.advance(10000);h.setGate(null);
  h.session['tab:7']={...h.session['tab:7'],username:'bob',token:'new-token',enteredAt:200};
  await call(h);assert.equal(h.requests.at(-1).o.headers.authorization,'Bearer new-token');
});

test('court and hospital HUD summaries distinguish recovery from bail availability',()=>{
  const h=setup(),make=text=>h.ctx.parsePlayerSummary({ok:true,action:'profile.get',text});
  const recovery=make(profile.replace('👤 Alice','👤 Alice (🏥 hospital)')+'\n🏥 Hospital: 100s left');
  assert.equal(recovery.name,'Alice');assert.equal(recovery.hospital.remainingSeconds,100);assert.equal(recovery.jail,undefined);
  const hearing=make(profile.replace('👤 Alice','👤 Alice (🔒 in jail)')+'\n⚖️ Court hearing: 90s · Bail unavailable');
  assert.equal(hearing.name,'Alice');assert.equal(hearing.court.remainingSeconds,90);assert.equal(hearing.jail,undefined);
  const sentence=make(profile+'\n🔒 Jail: 135s left · Bail 300 · Repeat offence');
  assert.equal(sentence.jail.bailCost,300);assert.equal(sentence.jail.repeat,true);assert.equal(sentence.court,undefined);
});
test('live catalogue only uses the matching panel seat and discards a switched player',async()=>{
  const h=setup(),req={op:'catalog',payload:{tabId:7,username:'alice'}};
  const page={id:'ext',url:'https://stumblechat.com/room/alpha',tab:{id:7}};
  assert.equal((await h.ctx.engineRequest(req,page)).error,'Player panel only');
  assert.equal(h.requests.length,0);
  await h.ctx.engineRequest(req,sender);
  assert.equal(h.requests[0].u,url+'/catalog');
  assert.equal(h.requests[0].o.headers.authorization,'Bearer private-token');
  let release;h.setGate(new Promise(r=>release=r));
  const pending=h.ctx.engineRequest(req,sender);
  await new Promise(setImmediate);
  h.session['tab:7']={...h.session['tab:7'],username:'bob',token:'other-token',enteredAt:200};
  release();assert.equal((await pending).off,true);
});

test('old server fallback only attempts a profile command after a 404',async()=>{
  const h=setup({legacy:true});const r=await call(h);
  assert.equal(r.profile.bank,1234);
  assert.equal(h.requests[0].u,url+'/panel-state');
  assert.equal(h.requests[1].u,url+'/commands');
  assert.equal(JSON.parse(h.requests[1].o.body).text,'?me');
});

test('player summary uses only live room accounts, preserves native avatar URL and ignores nicknames and stale handles',async()=>{
 const native=(handle,username,src)=>({getAttribute:k=>handle,querySelector:s=>s==='img'?(src?{getAttribute:()=>src}:null):{textContent:username}});
 const snap={users:[['1',{username:'ActualAccount',nick:'NotTheAccount',avatar:1}],['2',{username:'NoPicture',avatar:0}],['3',{username:'Unknown',nick:'FakeName'}],['4',{username:'Guest123',guest:1,avatar:1}],['5',{username:'External',avatar:'https://external.example/a.png'}]]};
 const window={DZVRoomSession:{snapshot:()=>snap},__SUI_CTX:{roomPath:'/room/alpha',roomSocket:{readyState:1},users:new Map([['6',{username:'Stale',avatar:1}]])}};
 const rows=[native('1','ActualAccount','/profile/actualaccount/cached/small_avatar.webp?v=3'),native('3','PreviousAccount','/profile/previousaccount/cached/small_avatar.webp'),native('7','Offline','/profile/offline/cached/small_avatar.webp')];
 const h=setup({roomWindow:window,nativeRows:rows});
 assert.deepEqual(JSON.parse(JSON.stringify((await call(h)).roomAvatars)),{
   actualaccount:{online:true,avatar:'https://stumblechat.com/profile/actualaccount/cached/small_avatar.webp?v=3'},
   nopicture:{online:true,avatar:false},
   unknown:{online:true,avatar:'https://stumblechat.com/profile/unknown/cached/small_avatar.webp'},
   external:{online:true,avatar:'https://stumblechat.com/profile/external/cached/small_avatar.webp'}
 });
 const regular=setup({roomWindow:{wss:{readyState:1}},nativeRows:[native('8','RegularUser','/profile/regularuser/cached/small_avatar.webp')]});
 assert.equal((await call(regular)).roomAvatars.regularuser.online,true);
 const disconnected=setup({roomWindow:{wss:{readyState:3}},nativeRows:rows});
 assert.deepEqual(JSON.parse(JSON.stringify((await call(disconnected)).roomAvatars)),{});
});


test('avatar fallback is scoped to the active player panel, bounded and cached without engine credentials',async()=>{
 const bytes=Uint8Array.from([82,73,70,70,1,2,3,4,87,69,66,80]);
 const h=setup({avatarFetch:async()=>new Response(bytes,{headers:{'content-type':'image/webp','content-length':String(bytes.length)}})});
 const avatar=(username,s=sender)=>h.ctx.profileAvatar({payload:{tabId:7,username}},s);
 assert.equal((await avatar('ALICE')).data,'data:image/webp;base64,'+Buffer.from(bytes).toString('base64'));
 assert.equal(h.requests.length,1);assert.equal(h.requests[0].u,'https://stumblechat.com/profile/alice/cached/small_avatar.webp');
 assert.equal(h.requests[0].o.headers,undefined);assert.equal(h.requests[0].o.redirect,'error');
 await avatar('alice');assert.equal(h.requests.length,1);
 assert.equal((await avatar('alice',{...sender,url:'https://stumblechat.com/room/alpha'})).error,'player panel only');
 await avatar('https://evil.example');await avatar('..');assert.equal(h.requests.length,1);
 h.local.botEnabled=true;assert.equal((await avatar('alice')).data,undefined);
 const bad=setup({avatarFetch:async()=>new Response('<html>Not an avatar</html>',{headers:{'content-type':'text/html'}})});
 assert.equal((await bad.ctx.profileAvatar({payload:{tabId:7,username:'alice'}},sender)).data,undefined);
 const oversized=setup({avatarFetch:async()=>new Response(new Uint8Array(300*1024),{headers:{'content-type':'image/webp'}})});
 assert.equal((await oversized.ctx.profileAvatar({payload:{tabId:7,username:'alice'}},sender)).data,undefined);
});

test('large avatars use the canonical account URL, fall back to small and keep a separate cache',async()=>{
 const h=setup({avatarFetch:async(u)=>u.endsWith('/large_avatar.webp')?new Response('',{status:404}):new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/webp'}})});
 const avatar=size=>h.ctx.profileAvatar({payload:{tabId:7,username:'alice',size}},sender);
 const result=await avatar('large');assert.match(result.data,/^data:image\/webp/);
 assert.deepEqual(h.requests.map(r=>r.u),['https://stumblechat.com/profile/alice/cached/large_avatar.webp','https://stumblechat.com/profile/alice/cached/small_avatar.webp']);
 await avatar('large');assert.equal(h.requests.length,2);await avatar('small');assert.equal(h.requests.length,3);
});
