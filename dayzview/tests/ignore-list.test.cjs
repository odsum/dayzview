const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const P=require('../command-prefix.js');
test('popup ignores exact names case-insensitively in custom chat and score path, including live list changes',()=>{
  const subscriptions={},stats={},removed=[];
  const users=new Map([['1',{username:'BOT_One',nick:'Helper'}],['2',{username:'other',nick:'Other'}]]);
  const cfg={ignoredChatNicks:P.ignoreNames('bot_one'),gamePrefix:'$'};
  const ctx={users,native:{},F:()=>cfg,subscribe:(name,callback)=>subscriptions[name]=callback,
    onCleanup(){},emit(){},nameOf:h=>users.get(String(h))?.nick,statsOf:h=>stats[h]??=( {msgs:0} ),
    chatNameIgnored:(h,nick)=>P.ignored(cfg.ignoredChatNicks,nick,users.get(String(h))?.username)};
  vm.runInNewContext(fs.readFileSync(require.resolve('../chat.js'),'utf8'),{window:{__SUI_CTX:ctx,DZVCommandText:P}});
  // No UI yet; visible chat is queued, but listed names must not even be counted.
  subscriptions.chat({stumble:'msg',handle:1,text:'Bot announcement'});
  assert.equal(stats[1],undefined);
  subscriptions.chat({stumble:'msg',handle:2,text:'Hello'});
  assert.equal(stats[2].msgs,1);
  const row={dataset:{user:'2'},querySelector:()=>({textContent:'Other'}),remove:()=>removed.push('other')};
  cfg.ignoredChatNicks=['other'];
  ctx.ui={log:{querySelectorAll:()=>[row]}};
  subscriptions['ignore-list']();
  assert.deepEqual(removed,['other']);
  subscriptions.chat({stumble:'msg',handle:2,text:'Ignored now'});
  assert.equal(stats[2].msgs,1);
  cfg.ignoredChatNicks=[];
  ctx.ui=null;
  subscriptions.chat({stumble:'msg',handle:1,text:'Visible again'});
  assert.equal(stats[1].msgs,1);
});
