// Pure camera geometry: cap displayed pixels, not the incoming WebRTC stream.
(() => {
  'use strict';
  const RATIO = 16 / 9;
  const profiles = Object.freeze({
    performance: Object.freeze({ pixels: 1600 * 900, largest: 960 }),
    balanced: Object.freeze({ pixels: 1920 * 1080, largest: 1280 }),
    full: Object.freeze({ pixels: Infinity, largest: Infinity }),
  });
  const quality = (value) => Object.hasOwn(profiles, value) ? value : 'performance';
  function spansFor(count, mode) {
    const profile = quality(mode);
    const slots = profile === 'full' ? [3, 2, 2, 2] :
      count <= 3 ? [] : count <= 7 ? [2] : [2, 2];
    return Array.from({ length: count }, (_, i) => slots[i] || 1);
  }
  function fitGrid(w, h, spans, mode, devicePixelRatio = 1) {
    if (!(w > 0 && h > 0) || !spans.length) return null;
    mode = quality(mode);
    const profile = profiles[mode];
    const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
    const cells = spans.reduce((sum, s) => sum + s * s, 0);
    const minDim = Math.max(...spans);
    const maxColumns = Math.min(cells, Math.max(minDim, Math.ceil(Math.sqrt(cells * w / h / RATIO)) + 4));
    const maxRows = Math.min(cells, Math.max(minDim, Math.ceil(Math.sqrt(cells * h / w * RATIO)) + 4));
    const maxCell = mode === 'full' ? profile.largest / minDim :
      Math.min(profile.largest / (minDim * dpr), Math.sqrt(profile.pixels * RATIO / cells) / dpr);
    const candidates = [];
    for (let rows = minDim; rows <= maxRows; rows++) {
      for (let columns = minDim; columns <= maxColumns; columns++) {
        if (rows * columns < cells) continue;
        // Whole-pixel boundaries avoid fractional resizing/sampling churn.
        const cellWidth = Math.floor(Math.min(w / columns, h * RATIO / rows, maxCell));
        if (cellWidth >= 1) candidates.push({ rows, columns, cellWidth, unused: rows * columns - cells });
      }
    }
    // Largest fitted surface first, then fewest unoccupied cells and best box utilization.
    candidates.sort((a,b) => b.cellWidth-a.cellWidth || a.unused-b.unused ||
      Math.abs(a.columns/a.rows*RATIO-w/h)-Math.abs(b.columns/b.rows*RATIO-w/h));
    for (const candidate of candidates) {
      const {rows,columns,cellWidth} = candidate;
      const taken = Array.from({length:rows}, () => new Uint8Array(columns));
      const positions = [];
      for (const span of spans) {
        let spot = null;
        for (let row=0; row<=rows-span && !spot; row++) {
          for (let column=0; column<=columns-span && !spot; column++) {
            let free=true;
            for(let dy=0;dy<span&&free;dy++) for(let dx=0;dx<span;dx++) {
              if(taken[row+dy][column+dx]){free=false;break;}
            }
            if(free)spot={row,column,span};
          }
        }
        if(!spot)break;
        for(let dy=0;dy<span;dy++)taken[spot.row+dy].fill(1,spot.column,spot.column+span);
        positions.push(spot);
      }
      if(positions.length===spans.length)return {...candidate,positions,physicalPixels:cells*cellWidth*cellWidth/RATIO*dpr*dpr};
    }
    return null;
  }
  // Center occupied bounds, not the capacity of unused grid cells. Pixel
  // rounding is performed once so opposing margins differ by at most one pixel.
  function centerGrid(w,h,grid){
    const cells=grid.positions,cellW=grid.cellWidth,cellH=cellW/RATIO;
    const minX=Math.min(...cells.map(p=>p.column)),maxX=Math.max(...cells.map(p=>p.column+p.span));
    const minY=Math.min(...cells.map(p=>p.row)),maxY=Math.max(...cells.map(p=>p.row+p.span));
    return {x:Math.round((w-(maxX-minX)*cellW)/2-minX*cellW),y:Math.round((h-(maxY-minY)*cellH)/2-minY*cellH)};
  }
  // Divide the longer normalized axis between contiguous ranked groups.
  // Shared integer boundaries fill incomplete rows without gaps or overlaps.
  function fullRects(w,h,grid){
    const weights=grid.positions.map(p=>p.span);
    const rects=[];
    function split(start,end,left,top,width,height){
      if(end-start===1){rects.push({left,top,width,height});return;}
      const across=width/RATIO>=height;
      const total=weights.slice(start,end).reduce((a,b)=>a+b,0);
      let mid=start+1,sum=weights[start];
      while(mid<end-1 && Math.abs(total-2*(sum+weights[mid]))<Math.abs(total-2*sum)){
        sum+=weights[mid++];
      }
      if(across){
        const cut=Math.round(width*sum/total);
        split(start,mid,left,top,cut,height);
        split(mid,end,left+cut,top,width-cut,height);
      } else {
        const cut=Math.round(height*sum/total);
        split(start,mid,left,top,width,cut);
        split(mid,end,left,top+cut,width,height-cut);
      }
    }
    if(weights.length)split(0,weights.length,0,0,w,h);
    return rects;
  }
  function tileSize(w,h) {
    const size=Math.min(w,h*RATIO);
    return size>=340?'normal':size>=180?'compact':size>=120?'small':'tiny';
  }
  window.DZVCameraLayout={RATIO,profiles,quality,spansFor,fitGrid,centerGrid,fullRects,tileSize};
})();
