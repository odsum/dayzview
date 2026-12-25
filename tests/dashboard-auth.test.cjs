const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../engine.js'),'utf8');
const DZVMode=require('../mode.js');
const key='test-key-'.repeat(5),base='https://engine.example',room='alpha';
const page={id:7,url:'https://stumblechat.com/room/alpha'};
const operator={id:'ext',url:'chrome-extension://ext/operator.html'};
const popup={id:'ext',url:'chrome-extension://ext/popup.html'};
const content={id:'ext',frameId:0,tab:page,url:page.url};
function setup(){
  const local={botEnabled:true,enabled:true,botRoom:' https://stumblechat.com/room/ALPHA ',botKey:' '+key+' ',serverUrl:base+'/'};
  const session={},requests=[];let mode='working',transport={status:'Bot active',connected:true,privateReady:true,members:2};
  const storage=backing=>({
    get:async k=>k===null?{...backing}:Object.fromEntries((Array.isArray(k)?k:[k]).map(k=>[k,backing[k]])),
    set:async values=>Object.assign(backing,values),
    remove:async k=>delete backing[k]
  });
  const chrome={storage:{local:storage(local),session:storage(session)},runtime:{id:'ext',getURL:p=>'chrome-extension://ext/'+p},
    tabs:{query:async()=>[page],onRemoved:{addListener(){}},onUpdated:{addListener(){}}},
    scripting:{executeScript:async()=>[{result:transport}]}};
  const snapshot={registered:true,room,relay:{active:true},city:{name:room},players:[{name:'Alice',active:true}],stats:{players:1}};
  const fetch=async(url,opts)=>{
    requests.push({url,...opts});
    let status=200,data;
    assert.equal(opts.headers.authorization,'Bearer '+key);
    assert.ok(url.startsWith(base+'/v1/rooms/alpha/bot/'));
    if(mode==='all-rejected'){status=401;data={error:'invalid room bot key'};}
    else if(url.endsWith('/start'))data={cursor:0,city:room};
    else if(url.endsWith('/authenticate'))data={authenticated:true,room};
    else if(url.endsWith('/events')){
      if(JSON.parse(opts.body).dashboardOnly===true){
        if(mode==='legacy'){status=400;data={error:'bad event request'};}
        else data=snapshot;
      }else data={cursor:1,events:[]};
    }
    else if(url.endsWith('/dashboard')){
      if(mode==='dashboard-rejected'){status=401;data={error:'invalid room bot key'};}
      else if(mode==='legacy'&&opts.method==='POST'){status=405;data={error:'method not allowed'};}
      else data=snapshot;
    }else throw new Error('unexpected endpoint');
    return {ok:status===200,status,json:async()=>data};
  };
  const ctx=vm.createContext({chrome,DZVMode,fetch,AbortSignal,Date,console});
  vm.runInContext(code,ctx);
  return {ctx,local,session,requests,setMode:m=>mode=m,setTransport:t=>transport=t};
}
test('sidebar uses one normalized room connection and shows stats before relay start',async()=>{
  const {ctx,requests}=setup();
  const data=await ctx.operatorDashboard({},operator);
  assert.equal(data.registered,true);
  assert.equal(data.authenticated,true);
  assert.equal(data.relayVerified,false);
  assert.equal(data.stats.players,1);
  assert.equal(requests[0].url,base+'/v1/rooms/alpha/bot/dashboard');
  assert.equal(requests[0].method,'POST');
  assert.equal(requests[0].cache,'no-store');
  assert.ok(!JSON.stringify(data).includes(key));
  assert.equal((await ctx.operatorAuthenticate({},popup)).authenticated,true);
});
test('live sidebar uses the existing authenticated lease even when the separate dashboard is rejected',async()=>{
  const {ctx,session,requests,setMode}=setup();
  setMode('dashboard-rejected');
  await ctx.botRequest({op:'bot-start',payload:{instance:'one',operator:'host'}},content);
  assert.equal(typeof session['bot-tab:7'].verifiedAt,'number');
  const data=await ctx.operatorDashboard({},operator);
  assert.equal(data.registered,true);
  assert.equal(data.relayVerified,true);
  assert.equal(data.authenticated,true);
  assert.equal(data.stats.players,1);
  assert.equal(requests[1].headers.authorization,requests[0].headers.authorization);
  assert.equal(requests[1].url,base+'/v1/rooms/alpha/bot/events');
  assert.equal(JSON.parse(requests[1].body).dashboardOnly,true);
  assert.ok(!JSON.stringify(data).includes(key));
  // Page scripts cannot read operator data by adding dashboardOnly to an event request.
  await ctx.botRequest({op:'bot-events',payload:{instance:'one',after:0,online:[],dashboardOnly:true}},content);
  assert.equal(JSON.parse(requests.at(-1).body).dashboardOnly,undefined);
  setMode('legacy');
  assert.equal((await ctx.operatorDashboard({},operator)).registered,true);
  assert.deepEqual(requests.slice(-3).map(r=>r.method),['POST','POST','GET']);
});
test('verified key with a failed dashboard is distinguished from real authentication failure',async()=>{
  const {ctx,requests,setMode}=setup();
  setMode('dashboard-rejected');
  let data=await ctx.operatorDashboard({},operator);
  assert.equal(data.status,401);
  assert.equal(data.authenticated,true);
  assert.equal(data.relayVerified,false);
  setMode('all-rejected');
  data=await ctx.operatorDashboard({},operator);
  assert.equal(data.status,401);
  assert.equal(data.authenticated,false);
  assert.equal((await ctx.operatorAuthenticate({},popup)).authenticated,false);
  const prior=requests.length;
  assert.equal((await ctx.operatorDashboard({},content)).error,'operator panel only');
  assert.equal((await ctx.operatorAuthenticate({},content)).error,'operator views only');
  assert.equal(requests.length,prior);
});

test('dashboard keeps city stats when the configured room is observer-only',async()=>{
  const {ctx,setTransport}=setup();
  setTransport({status:'Observer view only · bot not attached',missing:true,connected:false});
  const data=await ctx.operatorDashboard({},operator);
  assert.equal(data.authenticated,true);
  assert.equal(data.transport.missing,true);
  assert.equal(data.transport.connected,false);
  assert.equal(data.stats.players,1);
});

test('operator dashboard can be opened in a normal extension tab, but not by room scripts',async()=>{
  const {ctx}=setup();
  const direct={...operator,tab:{id:22},frameId:0};
  assert.equal((await ctx.operatorDashboard({},direct)).authenticated,true);
  assert.equal((await ctx.operatorDashboard({},content)).error,'operator panel only');
  assert.equal((await ctx.operatorDashboard({},{...direct,frameId:2})).error,'operator panel only');
});
