const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../engine.js'),'utf8'),DZVMode=require('../mode.js');
const base='https://engine.example',url=base+'/v1/rooms/alpha',page={id:7,url:'https://stumblechat.com/room/alpha'};
const panel={id:'ext',url:'chrome-extension://ext/sidepanel.html',frameId:0},content={id:'ext',url:page.url,tab:page,frameId:0};
function setup(){
  const local={enabled:true,botEnabled:false,serverUrl:base,players:{[base+' alice']:'secret-token'}};
  const session={'tab:7':{room:'alpha',url,username:'alice',token:'secret-token',enteredAt:100}};
  const sent=[],calls=[];
  const storage=obj=>({get:async keys=>Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(k=>[k,obj[k]])),set:async vals=>Object.assign(obj,vals),remove:async key=>delete obj[key]});
  const chrome={storage:{local:storage(local),session:storage(session)},runtime:{id:'ext',getURL:f=>'chrome-extension://ext/'+f},tabs:{get:async()=>page,sendMessage:async(id,msg)=>sent.push({id,msg}),onRemoved:{addListener(){}},onUpdated:{addListener(){}}}};
  const replies={'?work':{ok:true,action:'job.work',text:'Shift complete · earned 40'},'?bank':{ok:true,action:'bank.balance',text:'Your bank balance is 200'},'?me':{ok:true,action:'profile.get',text:'Your profile'},'?bags':{ok:true,action:'inventory.list',text:'Your bags'},'?help':{ok:true,action:'help.get',text:'Full help'},'?shop':{ok:true,action:'shop.list',text:'Goods for sale'},'?failed':{ok:false,action:'job.work',text:'No job'}};
  const fetch=async(u,o)=>{calls.push({u,o});return{ok:true,status:200,json:async()=>({reply:replies[JSON.parse(o.body).text]})};};
  const ctx=vm.createContext({chrome,DZVMode,fetch,AbortSignal,Date,console});vm.runInContext(code,ctx);
  const run=(text,sender=panel,notify=true)=>ctx.engineRequest({op:'command',payload:{tabId:7,username:'alice',messageId:'one',text,notify}},sender);
  return {run,local,session,sent,calls};
}
test('sidebar work and eligible public actions mirror local notification once; private queries never mirror',async()=>{
  const h=setup();
  assert.equal((await h.run('?work')).reply.ok,true);await h.run('?shop');
  for(const cmd of ['?bank','?me','?bags','?help','?failed'])await h.run(cmd);
  await h.run('?work',panel,false);await h.run('?work',content,true);
  const notices=h.sent.filter(x=>x.msg.dayzview==='notice');
  assert.equal(notices.length,2);assert.equal(notices[0].id,7);
  assert.equal(notices[0].msg.reply.action,'job.work');assert.equal(notices[0].msg.reply.text,'Shift complete · earned 40');
  assert.equal(notices[0].msg.username,'alice');assert.ok(!JSON.stringify(notices).includes('secret-token'));
});
test('host mode and mismatched player seat never receive mirrored responses',async()=>{
  const h=setup();h.session['tab:7'].username='bob';await h.run('?work');
  assert.equal(h.sent.length,0);
  h.local.botEnabled=true;assert.equal((await h.run('?work')).off,true);assert.equal(h.calls.length,0);
});
