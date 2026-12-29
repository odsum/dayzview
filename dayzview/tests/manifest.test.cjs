const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('extension manifest is valid MV3 JSON and local entrypoints exist',()=>{
  const root=path.resolve(__dirname,'..');
  const m=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
  assert.equal(m.manifest_version,3);
  assert.match(m.version,/^\d+\.\d+\.\d+$/);
  const sources=[m.background.service_worker,m.action.default_popup,m.side_panel.default_path,...Object.values(m.icons),...Object.values(m.action.default_icon),...(m.content_scripts??[]).flatMap(s=>[...(s.js??[]),...(s.css??[])])];
  for(const name of sources)assert.ok(fs.existsSync(path.join(root,name)),name);
});
