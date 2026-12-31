const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={};vm.runInNewContext(fs.readFileSync(require.resolve('../camera-presence.js'),'utf8'),{window});const api=window.DZVCameraPresence;
test('room game HUD clamps health and never copies private data, ignores guests, clears stale roster',()=>{
 const ctx={emit:k=>assert.equal(k,'gameLevels')};
 api.update(ctx,[{username:'ALICE',level:5,health:130,name:'Alice',status:'active',district:{slug:'docks',name:'The Docks'},bank:500},{username:'bogus',level:0}]);
 const p=api.player(ctx.gamePresence,{username:'alice',guest:0});assert.equal(p.health,120);assert.equal(p.level,5);assert.equal(p.district.slug,'docks');assert.equal(p.bank,undefined);assert.equal(ctx.gamePresence.size,1);
 assert.equal(api.player(ctx.gamePresence,{username:'alice',guest:1}),null);
 api.update(ctx,[]);assert.equal(ctx.gamePresence.size,0);
});
test('fight and mug are available only with current district data and active characters',()=>{
 const p={name:'Player',level:4,status:'active',district:{slug:'docks',name:'The Docks'}};
 assert.equal(api.availability(p,p),'');
 assert.match(api.availability({...p,district:{slug:'market'}},p),/Travel to The Docks/);
 assert.match(api.availability(p,{...p,status:'jailed'}),/unavailable/);
 assert.match(api.availability(null,p),/not available/);
 const legacy=api.read([{username:'player',level:3}]).get('player');assert.equal(legacy.health,null);assert.ok(api.availability(p,legacy));
});
test('identical player snapshots do not trigger unnecessary HUD writes',()=>{
 let emissions=0;
 const ctx={emit:()=>emissions++};
 const player={username:'Alice',level:4,name:'Alice',health:90,district:{slug:'docks',name:'Docks'},status:'active'};
 api.update(ctx,[player]);const first=ctx.gamePresence;
 api.update(ctx,[{...player,district:{...player.district}}]);assert.equal(emissions,1);assert.equal(ctx.gamePresence,first);
 api.update(ctx,[{...player,health:80}]);assert.equal(emissions,2);
 api.update(ctx,[{...player,health:80,district:{slug:'market',name:'Market'}}]);assert.equal(emissions,3);
 api.update(ctx,[]);api.update(ctx,[]);assert.equal(emissions,4);
});
