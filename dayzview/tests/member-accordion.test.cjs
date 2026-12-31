const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('../core.js'),'utf8');
test('moderators may act on lower ranks including ordinary members, not peers, self or missing targets',()=>{
 const window={addEventListener(){},postMessage(){},DZVCommandText:{ignoreNames:()=>[]}};vm.runInNewContext(code,{window,location:{pathname:'/room/test'}});
 const ctx=window.__SUI_CTX;
 ctx.selfHandle='mod';ctx.users.set('mod',{mod:2});ctx.users.set('regular',{mod:0});ctx.users.set('operator',{mod:1});ctx.users.set('peer',{mod:2});ctx.users.set('owner',{mod:4});ctx.users.set('admin',{mod:5});
 assert.equal(ctx.canModerateUser('regular'),true);assert.equal(ctx.canModerateUser('operator'),true);
 for(const h of ['mod','peer','owner','admin','missing'])assert.equal(ctx.canModerateUser(h),false,h);
 ctx.selfHandle='operator';assert.equal(ctx.canModerateUser('regular'),false);
 ctx.selfHandle='admin';assert.equal(ctx.canModerateUser('owner'),true);
});
test('member accordion puts PM first, places moderation inline and preserves the collapsed avatar rail',()=>{
 const sidebar=fs.readFileSync(require.resolve('../sidebar.js'),'utf8'),theme=fs.readFileSync(require.resolve('../theme.js'),'utf8');
 assert.match(sidebar,/actions\.append\(pm, hide, ignore\)/);
 assert.match(sidebar,/moderation\.append\(closeCam,kick,ban\)/);
 assert.match(sidebar,/actions\.append\(moderation\);details\.append\(actions\)/);
 assert.match(sidebar,/toggle\.setAttribute\('aria-controls',details\.id\)/);
 assert.match(sidebar,/item\.details\.hidden = !expanded/);
 assert.match(sidebar,/item\.moderation\.hidden=!mayModerate;item\.closeCam\.hidden=!onCam/);
 assert.match(theme,/\.side:not\(\.expanded\) :is\(\.member-name,\.member-chevron,\.member-vol,\.member-details\)\{display:none!important\}/);
});
