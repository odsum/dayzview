// Pinch & Squeeze geometry. Pure, bounded integer-cell packing; no DOM/media dependencies.
(() => {
  'use strict';
  const COLS=16, ROWS=12, GAP=3, MAX_SAVED=100;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  const copy=r=>({x:r.x,y:r.y,w:r.w,h:r.h});
  const same=(a,b)=>!!a&&!!b&&a.x===b.x&&a.y===b.y&&a.w===b.w&&a.h===b.h;
  function rect(raw){
    if(!raw||!['x','y','w','h'].every(k=>Number.isFinite(raw[k])))return null;
    const w=clamp(Math.round(raw.w),1,COLS),h=clamp(Math.round(raw.h),1,ROWS);
    return {x:clamp(Math.round(raw.x),0,COLS-w),y:clamp(Math.round(raw.y),0,ROWS-h),w,h};
  }
  function account(user){
    if(!user||![false,0,'0','false'].includes(user.guest))return null;
    const name=typeof user.username==='string'?user.username.trim().toLowerCase():'';
    return name&&name.length<=80&&name!=='guest'?'u:'+name:null;
  }
  const storageKey=room=>'dayzview.pinchLayout.v1:'+String(room||'/').toLowerCase();
  function decode(raw){
    const result=new Map();
    if(!Array.isArray(raw))return result;
    for(const entry of raw.slice(-MAX_SAVED)){
      if(!Array.isArray(entry)||typeof entry[0]!=='string'||!entry[0].startsWith('u:')||entry[0].length>82)continue;
      const r=rect(entry[1]);if(r)result.set(entry[0],r);
    }
    return result;
  }
  function encode(prefs){return [...prefs].filter(([id,r])=>typeof id==='string'&&id.startsWith('u:')&&rect(r)).slice(-MAX_SAVED).map(([id,r])=>[id,rect(r)]);}
  // The custom canvas uses the same display budgets as the ranked layout. The
  // total canvas is conservatively capped, even if part of it is unused.
  function spec(bounds,profile,dpr=1,rail=0,full=false){
    const w=Math.max(0,Math.floor(bounds.w)),h=Math.max(0,Math.floor(bounds.h-rail));
    dpr=Number.isFinite(dpr)&&dpr>0?dpr:1;
    // Spend the display budget on width first. Keep the rail outside the video area.
    const scale=w&&h?Math.min(1,profile.pixels/(w*h*dpr*dpr)):0;
    const width=w,height=Math.floor(h*scale),cw=width/COLS,ch=height/ROWS;
    // Keep the horizontal drag surface aligned with the visible grid.
    const maxW=clamp(Math.floor((profile.largest/(full?1:dpr)+GAP)/Math.max(cw,.001)),1,COLS);
    // Compact viewports use a smaller readability floor, not illegibly tiny video.
    const minWidth=w<500?88:118,minHeight=w<500?60:76;
    return {x:bounds.x+Math.floor((w-width)/2),y:bounds.y+Math.floor((h-height)/2),w:width,h:height,cw,ch,maxW,
      minW:Math.ceil((minWidth+GAP)/Math.max(cw,.001)),minH:Math.ceil((minHeight+GAP)/Math.max(ch,.001)),rail};
  }
  function pixels(r,s){
    const x=Math.round(s.x+r.x*s.cw),y=Math.round(s.y+r.y*s.ch);
    return {x,y,w:Math.max(0,Math.floor(s.x+(r.x+r.w)*s.cw)-x-GAP),h:Math.max(0,Math.floor(s.y+(r.y+r.h)*s.ch)-y-GAP)};
  }
  const point=(p,s)=>({x:(p.x-s.x)/s.cw,y:(p.y-s.y)/s.ch});
  const contains=(r,p)=>p.x>=r.x&&p.x<r.x+r.w&&p.y>=r.y&&p.y<r.y+r.h;
  const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
  function occupancy(placed){
    const rows=new Uint32Array(ROWS);
    for(const r of placed.values())put(rows,r);
    return rows;
  }
  const mask=r=>((1<<r.w)-1)<<r.x;
  function put(rows,r){const m=mask(r);for(let y=r.y;y<r.y+r.h;y++)rows[y]|=m;}
  function free(rows,r){if(r.x<0||r.y<0||r.x+r.w>COLS||r.y+r.h>ROWS)return false;const m=mask(r);for(let y=r.y;y<r.y+r.h;y++)if(rows[y]&m)return false;return true;}
  function eligible(p,s){return !!p&&p.w>=s.minW&&p.h>=s.minH&&s.maxW>=s.minW&&s.minH<=ROWS;}
  function cap(p,s){return rect({...p,w:Math.min(p.w,s.maxW)});}
  function locate(rows,w,h,anchor,p=null){
    let best=null,score=Infinity;
    for(let y=0;y<=ROWS-h;y++)for(let x=0;x<=COLS-w;x++){
      const r={x,y,w,h};if(p&&!contains(r,p))continue;
      const d=Math.abs(x-anchor.x)+Math.abs(y-anchor.y);
      if(d>=score||!free(rows,r))continue;best=r;score=d;
      if(!score)return best;
    }
    return best;
  }
  function findRoom(p,s,rows,drop=null){
    if(!eligible(p,s))return null;p=cap(p,s);
    if(!drop&&free(rows,p))return p;
    const dims=[];
    for(let w=p.w;w>=s.minW;w--)for(let h=p.h;h>=s.minH;h--)dims.push([w,h]);
    dims.sort((a,b)=>b[0]*b[1]-a[0]*a[1]||Math.abs(a[0]/a[1]-p.w/p.h)-Math.abs(b[0]/b[1]-p.w/p.h));
    for(const [w,h] of dims){
      const anchor=drop?{x:Math.round(drop.x-w/2),y:Math.round(drop.y-h/2)}:p;
      const r=locate(rows,w,h,anchor,drop);if(r)return r;
    }
    return null;
  }
  // Reserve existing positions first. Only conflicting tiles are displaced;
  // every camera keeps its desired size, so shrinking the focus can restore others.
  function solve(ids,prefs,s,priority=null){
    const placed=new Map(),rows=new Uint32Array(ROWS),pending=[];
    const ordered=priority!=null&&ids.includes(priority)?[priority,...ids.filter(id=>id!==priority)]:ids;
    for(const id of ordered){
      const p=prefs.get(id);if(!eligible(p,s))continue;
      const r=cap(p,s);
      if(free(rows,r)){put(rows,r);placed.set(id,r);}else pending.push(id);
    }
    for(const id of pending){const r=findRoom(prefs.get(id),s,rows);if(r){put(rows,r);placed.set(id,r);}}
    return placed;
  }
  function seed(ids,ranked){
    const result=new Map();if(!ranked)return result;
    ranked.positions.forEach(({row,column,span},i)=>{
      if(i>=ids.length)return;
      const x=Math.round(column/ranked.columns*COLS),y=Math.round(row/ranked.rows*ROWS);
      const w=Math.max(1,Math.round((column+span)/ranked.columns*COLS)-x),h=Math.max(1,Math.round((row+span)/ranked.rows*ROWS)-y);
      result.set(ids[i],rect({x,y,w,h}));
    });return result;
  }
  function swap(layout,a,b){
    if(a===b||!layout.has(a)||!layout.has(b))return null;
    const result=new Map(layout);result.set(a,copy(layout.get(b)));result.set(b,copy(layout.get(a)));return result;
  }
  function drop(layout,id,p,s){
    if(!layout.has(id)||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>=COLS||p.y<0||p.y>=ROWS)return null;
    for(const [target,r] of layout)if(contains(r,p))return target===id?null:{target};
    const others=new Map(layout);others.delete(id);
    const r=findRoom(layout.get(id),s,occupancy(others),p);return r?{rect:r}:null;
  }
  function resize(start,ratio,anchor){
    if(!Number.isFinite(ratio)||ratio<=0)return copy(start);
    const w=clamp(Math.round(start.w*ratio),1,COLS),h=clamp(Math.round(start.h*ratio),1,ROWS);
    const p=anchor||{x:start.x+start.w/2,y:start.y+start.h/2};
    const fx=clamp((p.x-start.x)/start.w,0,1),fy=clamp((p.y-start.y)/start.h,0,1);
    return rect({x:p.x-w*fx,y:p.y-h*fy,w,h});
  }
  function restore(pref,s){
    const p=pref||{x:0,y:0,w:4,h:3};
    return rect({...p,w:Math.min(s.maxW,Math.max(p.w,s.minW,5)),h:Math.max(p.h,s.minH,3)});
  }
  window.DZVFluidLayout={COLS,ROWS,GAP,rect,copy,same,account,storageKey,decode,encode,spec,pixels,point,contains,overlaps,solve,seed,swap,drop,resize,restore};
})();
