const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const window={};
vm.runInNewContext(fs.readFileSync(require.resolve('../camera-layout.js'),'utf8'),{window});
const g=window.DZVCameraLayout;
test('ranked tile grids fit and do not overlap for 1–50 cameras, varied viewport sizes and DPR',()=>{
  for(const [w,h] of [[1280,800],[1920,1080],[3840,2160],[800,1000],[320,440],[200,110],[1600,200],[200,1600]]){
    for(const count of [1,2,3,4,7,8,12,20,32,50])for(const mode of ['performance','balanced','full'])for(const dpr of [1,1.25,2,3]){
      const spans=g.spansFor(count,mode),a=g.fitGrid(w,h,spans,mode,dpr);
      assert.ok(a,`no layout ${w}x${h}, ${count}, ${mode}, ${dpr}`);
      assert.equal(a.positions.length,count);
      assert.ok(a.columns*a.cellWidth<=w+1e-8);
      assert.ok(a.rows*a.cellWidth/g.RATIO<=h+1e-8);
      const occupied=new Set();
      a.positions.forEach(({row,column,span},i)=>{
        assert.equal(span,spans[i]);assert.ok(row+span<=a.rows&&column+span<=a.columns);
        for(let y=row;y<row+span;y++)for(let x=column;x<column+span;x++){
          const id=y*a.columns+x;assert.equal(occupied.has(id),false);occupied.add(id);
        }
      });
      if(mode!=='full'){
        assert.ok(a.physicalPixels<=g.profiles[mode].pixels+1e-6);
        assert.ok(a.cellWidth*Math.max(...spans)*dpr<=g.profiles[mode].largest+1e-6);
      } else assert.ok(a.cellWidth*Math.max(...spans)<=1920);
      assert.ok(Number.isInteger(a.cellWidth));
    }
  }
});
test('quality defaults safely and profiles bound surfaces without changing media tracks',()=>{
  assert.equal(g.quality(null),'performance');assert.equal(g.quality('__proto__'),'performance');
  const measures=['performance','balanced','full'].map(mode=>{
    const result=g.fitGrid(3840,2160,g.spansFor(12,mode),mode,2);
    return result.physicalPixels;
  });
  assert.ok(measures[0]<measures[1]&&measures[1]<measures[2],measures.join(','));
  assert.equal(g.fitGrid(0,100,[1],'performance'),null);
  assert.equal(g.fitGrid(100,100,[],'performance'),null);
});
test('hover action tiers follow actual tile dimensions, not window size',()=>{
  assert.equal(g.tileSize(400,225),'normal');
  assert.equal(g.tileSize(200,112),'compact');
  assert.equal(g.tileSize(260,146),'compact');
  assert.equal(g.tileSize(330,185),'compact');
  assert.equal(g.tileSize(155,85),'small');
  assert.equal(g.tileSize(100,55),'tiny');
  assert.equal(g.tileSize(500,50),'tiny');
});
test('layout script is registered before camera controller for every custom mode',()=>{
  const source=fs.readFileSync(require.resolve('../background.js'),'utf8');
  assert.match(source,/'camera-layout\.js','fluid-layout\.js','fluid-cams\.js','cams\.js'/);
});
test('actual occupied camera grid is centered on all four sides across responsive viewports',()=>{
 for(const [w,h] of [[1280,800],[1920,1080],[320,650],[2000,200],[300,200]])for(const count of [1,2,3,5,9,20])for(const mode of ['performance','balanced','full']){
  const a=g.fitGrid(w,h,g.spansFor(count,mode),mode,2),p=g.centerGrid(w,h,a),ch=a.cellWidth/g.RATIO;
  const left=Math.min(...a.positions.map(t=>p.x+t.column*a.cellWidth)),right=Math.max(...a.positions.map(t=>p.x+(t.column+t.span)*a.cellWidth));
  const top=Math.min(...a.positions.map(t=>p.y+t.row*ch)),bottom=Math.max(...a.positions.map(t=>p.y+(t.row+t.span)*ch));
  assert.ok(Math.abs(left-(w-right))<=1.01);assert.ok(Math.abs(top-(h-bottom))<=1.01);
 }
});
