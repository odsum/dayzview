const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx={F:()=>({gamePrefix:'$'})};
vm.runInNewContext(fs.readFileSync(require.resolve('../game.js'),'utf8'),{window:{__SUI_CTX:ctx,DZVCommandText:require('../command-prefix.js'),DZV:{ITEMS:[]}}});
const picks=(label,rows,visual)=>Array.from(ctx.game.picks({label,rows,ok:true,visual}).keys());
test('complete multiword commands and numeric shortcuts, never partial subcommands',()=>{
  assert.deepEqual(picks('Heist',['🤫 Job planned at bank. Others: ?heist join, then you: ?heist go']),['heist join','heist go']);
  assert.ok(picks('Property',['#1 House · ?property buy 1','?property collect · Rent stores 6 hours']).includes('property buy 1'));
  assert.deepEqual(picks('Grow',['At the dealer shop: ?grow start 1','?harvest <plot> · ?grow abandon <plot>']),['grow start 1']);
  assert.deepEqual(picks('People',['💬 Contact: I want you in North Side Crew. ?crew join North Side Crew · familiar']),['crew join North Side Crew']);
  assert.deepEqual(picks('Power',['• Alice Bob · ?vote Alice Bob']),['vote Alice Bob']);
  assert.deepEqual(picks('Police',['🔎 Case #2 · 🚔 ?arrest Alice Bob']),['arrest Alice Bob']);
});
test('dynamic NPC names use server data rather than artwork names',()=>{
  assert.deepEqual(picks('City',['📍 Downtown','🏪 Bank','👥 A new NPC'],{people:[{name:'A new NPC',npc:true},{name:'Other Player',npc:false}]}),['talk A new NPC']);
});
