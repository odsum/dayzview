// Pinch & Squeeze controller. Moves the existing .cam/HTMLVideoElement only.
// No extra streams, captured frames, video elements, track changes or polling.
(() => {
  'use strict';
  const ctx=window.__SUI_CTX, G=window.DZVFluidLayout, auto=window.DZVCameraLayout;
  if(!ctx||!G||!auto)return;
  const equal=(a,b)=>G.same(a,b);
  function create(grid){
    const key=G.storageKey(ctx.roomPath), raw=ctx.store.json(key,[]);
    const prefs=G.decode(Array.isArray(raw)?raw:raw?.preferences),savedSlots=G.decode(raw?.slots);
    let firstLayout=true;
    const records=new Map(), byNode=new Map(), rendered=new Map(), avatars=new Map(), animations=new Map();
    let active=false,bounds=null,metrics=null,layout=new Map(),signature='',seedNext=false,priority=null,gesture=null,frame=0,wheelGesture=null,wheelTimer=0;
    const pointers=new Map(),manualAvatars=new Map();
    let pendingTouch=null;
    let manualHandles=[];
    const rail=ctx.el('div','fluid-avatar-rail');rail.hidden=true;rail.setAttribute('aria-label','Collapsed cameras');
    const railList=ctx.el('div','fluid-avatar-list');rail.append(railList);
    const marker=ctx.el('div','fluid-drop-target');marker.hidden=true;marker.setAttribute('aria-hidden','true');
    const status=ctx.el('span','fluid-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    grid.append(rail,marker,status);
    const announce=text=>{if(status.textContent!==text)status.textContent=text;};
    const enabled=()=>active&&ctx.pinchMode===true&&!ctx.nativeView&&!document.hidden&&!ctx.destroyed;
    function setStyle(node,fields){for(const [prop,value] of Object.entries(fields))if(node.style[prop]!==value)node.style[prop]=value;}
    function rectStyle(node,r){setStyle(node,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});}
    function stopAnimation(node){const a=animations.get(node);if(a){a.cancel?.();animations.delete(node);}}
    function animate(node,dx,dy){
      stopAnimation(node);
      if((Math.abs(dx)+Math.abs(dy))<2||!node.animate||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||(gesture?.kind==='pinch'&&records.get(gesture.id)?.node===node))return;
      const a=node.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration:gesture?.kind==='pinch'?100:140,easing:'cubic-bezier(.2,.75,.25,1)'});
      animations.set(node,a);a.onfinish=()=>{if(animations.get(node)===a)animations.delete(node);};
      a.oncancel=a.onfinish;
    }
    function setAvatar(cam,value){
      if(!!cam.fluidAvatar===value)return;
      cam.fluidAvatar=value;
      cam.node.hidden=value;
      // Inline block!important was set when the site's video was adopted. Only
      // alter display here; never pause, detach, mute or disable its tracks.
      cam.video.style.setProperty('display',value?'none':'block','important');
      if(value)stopAnimation(cam.node);
    }
    function dropAvatar(id){const item=avatars.get(id);if(item){item.button.remove();avatars.delete(id);}}
    function refreshAvatar(id,cam){
      const user=cam.owner==null?null:ctx.users.get(String(cam.owner));
      const name=cam.owner==null?'Unmatched camera':ctx.nameOf(cam.owner)||'Camera';
      const avatarKey=JSON.stringify([name,user?.username,user?.avatar]);
      let item=avatars.get(id);
      if(!item){
        const button=ctx.el('button','fluid-avatar-button');button.type='button';
        item={button,key:'',cam:null};avatars.set(id,item);railList.append(button);
        button.addEventListener('click',()=>restore(id));
      }
      if(item.key!==avatarKey||item.cam!==cam){
        item.key=avatarKey;item.cam=cam;
        item.button.replaceChildren(ctx.createAvatar(name,user,'fluid-avatar'));
        ctx.setLabel(item.button,'Restore camera: '+name);
      }
      item.button.style.setProperty('--voice-color',auto.voiceColor(ctx,cam.owner));
      item.button.classList.toggle('speaking',!!cam.speaking);
    }
    function render(next,animateMoves=false,dragOffset=null){
      if(!metrics||!bounds)return;
      layout=next;
      for(const [id,cam] of records){
        const r=next.get(id),old=rendered.get(id);
        if(!r){setAvatar(cam,true);refreshAvatar(id,cam);rendered.delete(id);continue;}
        dropAvatar(id);setAvatar(cam,false);
        const box=G.pixels(r,metrics);rectStyle(cam.node,box);
        const size=auto.tileSize(box.w,box.h);if(cam.node.dataset.size!==size)cam.node.dataset.size=size;
        if(old&&animateMoves){
          const extra=dragOffset?.id===id?dragOffset:{x:0,y:0};
          if(old.x!==box.x||old.y!==box.y||extra.x||extra.y)animate(cam.node,old.x-box.x+extra.x,old.y-box.y+extra.y);
        }
        rendered.set(id,box);
      }
      for(const id of [...avatars.keys()])if(!records.has(id))dropAvatar(id);
      rail.hidden=avatars.size===0&&manualAvatars.size===0;
      if(!rail.hidden){
        // Horizontal and bottom edges are pure CSS anchors inside .cams, so a
        // sidebar resize cannot leave last-frame X/width on the avatar bar.
        setStyle(rail,{height:Math.min(56,bounds.h)+'px'});
      }
    }
    function refreshManual(handles){
      const keep=new Set(handles);
      for(const [h,b] of manualAvatars)if(!keep.has(h)){b.remove();manualAvatars.delete(h);}
      for(const h of handles){
        const user=ctx.users.get(h),name=ctx.nameOf(h)||'Camera',key=JSON.stringify([name,user?.avatar,user?.username]);
        let b=manualAvatars.get(h);
        if(!b){b=ctx.el('button','fluid-avatar-button hidden-camera-avatar');b.type='button';railList.append(b);manualAvatars.set(h,b);b.addEventListener('click',()=>{if(ctx.cameraCollapsed?.(h))ctx.toggleCameraCollapsed(h);});}
        b.style.setProperty('--voice-color',auto.voiceColor(ctx,h));
        b.classList.toggle('speaking',!!ctx.speakers?.()?.includes(h));
        if(b.dataset.avatarKey!==key){b.dataset.avatarKey=key;const mark=ctx.el('span','hidden-camera-mark');mark.append(ctx.icon('eye-off'));b.replaceChildren(ctx.createAvatar(name,user,'fluid-avatar'),mark);ctx.setLabel(b,'Show '+name+' camera');}
      }
    }
    function solve(animateMoves=false,preferred=prefs,reserved=null){
      if(!bounds)return;
      const mode=auto.quality(ctx.cameraQuality), profile=auto.profiles[mode],dpr=window.devicePixelRatio||1,ids=[...records.keys()];
      if(reserved)ids.sort((a,b)=>Number(reserved.has(b))-Number(reserved.has(a)));
      let s=G.spec(bounds,profile,dpr,manualHandles.length?Math.min(62,bounds.h):0,mode==='full'),next=G.solve(ids,preferred,s,priority);
      if(next.size<ids.length){s=G.spec(bounds,profile,dpr,Math.min(62,bounds.h),mode==='full');next=G.solve(ids,preferred,s,priority);}
      metrics=s;render(next,animateMoves);
    }
    function save(){
      // Only authenticated usernames are durable. Guests/unknown or duplicate
      // camera IDs remain in session memory. Keep the file bounded.
      for(const [id] of records)if(id.startsWith('u:')){savedSlots.delete(id);if(layout.has(id))savedSlots.set(id,G.copy(layout.get(id)));}
      ctx.store.set(key,JSON.stringify({preferences:G.encode(prefs),slots:G.encode(savedSlots)}));
    }
    function prune(){
      const live=new Set([...ctx.cams.values()]);
      for(const [id,cam] of records)if(!live.has(cam)){dropAvatar(id);rendered.delete(id);stopAnimation(cam.node);records.delete(id);byNode.delete(cam.node);cam.fluidAvatar=false;if(id.startsWith('s:'))prefs.delete(id);}
    }
    function identities(tiles){
      const next=new Map();
      for(const cam of [...tiles].sort((a,b)=>a.seq-b.seq)){
        const user=cam.owner==null?null:ctx.users.get(String(cam.owner));
        const account=G.account(user);
        const ephemeral=`s:${cam.seq}:${cam.owner??''}:${cam.ownerWireId??''}:${cam.video.srcObject?.id??''}`;
        const id=account&&!next.has(account)?account:ephemeral;
        next.set(id,cam);
      }
      return next;
    }
    function layoutFor(tiles,b,hiddenHandles=[]){
      if(!ctx.pinchMode)return;
      if(!active){active=true;grid.classList.add('fluid-mode');signature='';firstLayout=true;}
      manualHandles=hiddenHandles;refreshManual(manualHandles);
      const next=identities(tiles);
      const shapePrefix=JSON.stringify([b.x,b.y,b.w,b.h,ctx.cameraQuality,window.devicePixelRatio||1,manualHandles]);
      const shape=shapePrefix+'|'+JSON.stringify([...next].map(([id,c])=>[id,c.seq]));
      if(shape===signature){
        // Nick/avatar changes don't invalidate geometry. No layout or media writes.
        for(const [id] of avatars){const cam=records.get(id);if(cam)refreshAvatar(id,cam);}
        return;
      }
      if(gesture||wheelGesture)cancel(false);
      const priorLayout=new Map(layout);
      const sameBounds=bounds&&b.x===bounds.x&&b.y===bounds.y&&b.w===bounds.w&&b.h===bounds.h;
      const preserve=sameBounds&&metrics&&signature&&signature.startsWith(shapePrefix+'|');
      prune();
      for(const [id,cam] of records)if(next.get(id)!==cam){
        dropAvatar(id);rendered.delete(id);stopAnimation(cam.node);setAvatar(cam,false);
        if(![...next.values()].includes(cam)&&cam.node.isConnected)cam.node.hidden=true;
        if(id.startsWith('s:')&&(![...ctx.cams.values()].includes(cam)||next.has(id)===false&&[...next.values()].includes(cam)))prefs.delete(id);
      }
      const oldSize=seedNext?0:records.size;seedNext=false;records.clear();byNode.clear();for(const [id,cam] of next){records.set(id,cam);byNode.set(cam.node,id);}
      bounds={...b};signature=shape;
      const missing=[...records.keys()].filter(id=>!prefs.has(id));
      if(missing.length){
        // First use inherits the smart/ranked arrangement. Later joins never
        // displace saved cameras merely because the rank changes.
        const rankedIds=tiles.map(c=>byNode.get(c.node));const mode=auto.quality(ctx.cameraQuality);
        const rankGrid=auto.fitGrid(b.w,b.h,auto.spansFor(tiles.length,mode),mode,window.devicePixelRatio||1);
        const seeds=G.seed(rankedIds,rankGrid);
        const initialSpec=G.spec(b,auto.profiles[mode],window.devicePixelRatio||1,0,mode==='full');
        for(const id of missing){
          const p=oldSize?{x:G.COLS-4,y:G.ROWS-3,w:4,h:3}:seeds.get(id)||{x:0,y:0,w:4,h:3};
          prefs.set(id,G.rect({...p,w:Math.max(p.w,Math.min(initialSpec.maxW,initialSpec.minW)),h:Math.max(p.h,Math.min(G.ROWS,initialSpec.minH))}));
        }
      }
      // Limit session leftovers on handle reuse or hidden cameras. Durable
      // layouts are separately bounded when written.
      if(prefs.size>220)for(const id of [...prefs.keys()]){if(prefs.size<=200)break;if(!records.has(id))prefs.delete(id);}
      priority=priority&&records.has(priority)?priority:null;
      if(preserve){
        const desired=new Map(prefs);for(const [id,r] of savedSlots)if(records.has(id)&&!priorLayout.has(id))desired.set(id,r);
        for(const [id,r] of priorLayout)if(records.has(id))desired.set(id,r);
        solve(false,desired,priorLayout);
      }else if(firstLayout&&savedSlots.size){
        const desired=new Map(prefs);for(const [id,r] of savedSlots)if(records.has(id))desired.set(id,r);
        solve(false,desired,savedSlots);
      }else solve(false);
      firstLayout=false;
    }
    function stateSnapshot(){return new Map([...prefs].map(([id,r])=>[id,G.copy(r)]));}
    function rollback(snapshot){prefs.clear();for(const [id,r] of snapshot)prefs.set(id,r);}
    function cancelFrame(){if(frame){cancelAnimationFrame(frame);frame=0;}}
    function clearPreview(){
      for(const cam of records.values())cam.node.classList.remove('fluid-target','fluid-held','fluid-dragging');
      marker.hidden=true;grid.classList.remove('fluid-moving','fluid-pinching');
    }
    function release(){
      const g=gesture;gesture=null;pendingTouch=null;cancelFrame();clearPreview();
      if(g){const cam=records.get(g.id);if(cam)setStyle(cam.node,{transform:''});}
      const ids=[...pointers.keys()];pointers.clear();
      for(const id of ids)try{if(grid.hasPointerCapture?.(id))grid.releasePointerCapture(id);}catch{}
      return g;
    }
    function cancel(redraw=true){
      if(wheelGesture){const w=wheelGesture;wheelGesture=null;if(wheelTimer){ctx.clear(wheelTimer);wheelTimer=0;}cancelFrame();rollback(w.original);priority=w.oldPriority;if(redraw&&active){metrics=w.spec;render(new Map(w.snapshot),false);}else signature='';}
      const g=release();if(!g)return;
      if(g.kind==='pinch'){rollback(g.original);priority=g.oldPriority;if(redraw&&active){metrics=g.spec;render(new Map(g.snapshot),false);}else signature='';}
    }
    function selectTarget(e,allowControls=false){
      const target=e.target; // only blank camera surface, never PM/volume/vote/mod buttons
      if(!target||(!allowControls&&target.closest?.('button,input,select,textarea,label,a,[contenteditable=true]')))return null;
      return byNode.get(target.closest?.('.cam'))??null;
    }
    function local(e){const r=grid.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top};}
    function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
    function capture(id){try{grid.setPointerCapture(id);}catch{}}
    function schedule(fn){if(!frame)frame=requestAnimationFrame(()=>{frame=0;fn();});}
    function updateDrag(){
      const g=gesture;if(!g||g.kind!=='drag'||!g.moved)return;
      const cam=records.get(g.id);if(!cam)return;
      const x=g.latest.x-g.start.x,y=g.latest.y-g.start.y;
      g.offset={id:g.id,x,y};setStyle(cam.node,{transform:`translate3d(${x}px,${y}px,0)`});
      const drop=G.drop(g.snapshot,g.id,G.point(g.latest,g.spec),g.spec);
      if(g.preview?.target!==drop?.target){if(g.preview?.target)records.get(g.preview.target)?.node.classList.remove('fluid-target');if(drop?.target)records.get(drop.target)?.node.classList.add('fluid-target');}
      g.preview=drop;marker.hidden=!drop?.rect;if(drop?.rect)rectStyle(marker,G.pixels(drop.rect,g.spec));
    }
    function pinch(){
      const g=gesture;if(!g||g.kind!=='pinch'||pointers.size!==2)return;
      const [a,b]=[...pointers.values()];const ratio=distance(a,b)/Math.max(1,g.distance);
      const r=G.resize(g.startRect,ratio,g.anchor);
      if(equal(r,prefs.get(g.id)))return;
      prefs.set(g.id,r);priority=g.id;solve(true);
    }
    function commitSnapshot(next,ids){
      // Preserve exact exchange/empty-space placement and avoid a reshuffle
      // on the next periodic owner refresh. Only affected preferences change.
      for(const id of ids){prefs.delete(id);prefs.set(id,G.copy(next.get(id)));}
    }
    function applyDrop(g){
      if(!g?.preview)return false;
      let next;
      if(g.preview.target){next=G.swap(g.snapshot,g.id,g.preview.target);if(!next)return false;commitSnapshot(next,[g.id,g.preview.target]);announce('Cameras swapped');}
      else{next=new Map(g.snapshot);next.set(g.id,g.preview.rect);commitSnapshot(next,[g.id]);announce('Camera moved');}
      // Keep actual slot geometry stable in this viewport; retain desired sizes
      // of squeezed neighbours for a later resize. Re-solving occurs only on
      // viewport/roster change or explicit resize, not rank ticks.
      priority=null;render(next,true,g.offset);save();return true;
    }
    function down(e){
      if(!enabled()||e.button!==0)return;
      if(wheelGesture)finishWheel();
      let id=selectTarget(e);const p=local(e);
      if(!gesture&&e.pointerType==='touch'){
        const hit=selectTarget(e,true);
        if(pendingTouch&&pendingTouch.pointerId!==e.pointerId&&hit===pendingTouch.id&&layout.has(hit)){
          const first=pendingTouch;pendingTouch=null;id=hit;
          const cam=records.get(id);stopAnimation(cam.node);
          pointers.set(first.pointerId,first.point);capture(first.pointerId);
          gesture={kind:'drag',id,first:first.pointerId,pointerType:'touch',start:first.point,latest:first.point,snapshot:new Map(layout),original:stateSnapshot(),spec:metrics,oldPriority:priority,moved:false,preview:null};
        }else if(id==null&&hit!=null&&layout.has(hit)&&!e.target.closest?.('input,select,textarea,label,[contenteditable=true]')){
          pendingTouch={id:hit,pointerId:e.pointerId,point:p};return;
        }else pendingTouch=null;
      }
      if(gesture){
        const g=gesture;if(g.kind==='pinch'||pointers.size!==1||e.pointerType!=='touch'||g.pointerType!=='touch')return;
        const start=g.snapshot.get(g.id);
        if(id!==g.id&&!G.contains(start,G.point(p,g.spec)))return;
        pointers.set(e.pointerId,p);capture(e.pointerId);cancelFrame();clearPreview();
        const cam=records.get(g.id);setStyle(cam.node,{transform:''});stopAnimation(cam.node);
        g.kind='pinch';g.startRect=G.copy(start);const [a,b]=[...pointers.values()];g.distance=distance(a,b);g.anchor=G.point({x:(a.x+b.x)/2,y:(a.y+b.y)/2},g.spec);
        grid.classList.add('fluid-pinching');e.preventDefault();return;
      }
      if(id==null||!layout.has(id)||!metrics)return;
      const cam=records.get(id);stopAnimation(cam.node);
      pointers.set(e.pointerId,p);capture(e.pointerId);
      gesture={kind:'drag',id,first:e.pointerId,pointerType:e.pointerType,start:p,latest:p,snapshot:new Map(layout),original:stateSnapshot(),spec:metrics,oldPriority:priority,moved:false,preview:null};
      cam.node.classList.add('fluid-held');
    }
    function move(e){
      if(pendingTouch?.pointerId===e.pointerId)pendingTouch.point=local(e);
      if(!gesture||!pointers.has(e.pointerId))return;
      const p=local(e);pointers.set(e.pointerId,p);const g=gesture;
      if(g.kind==='pinch'){if(pointers.size===2)schedule(pinch);return;}
      if(e.pointerId!==g.first)return;
      g.latest=p;if(!g.moved&&distance(p,g.start)<5)return;
      if(!g.moved){g.moved=true;records.get(g.id)?.node.classList.add('fluid-dragging');grid.classList.add('fluid-moving');}
      schedule(updateDrag);
    }
    function up(e){
      if(pendingTouch?.pointerId===e.pointerId)pendingTouch=null;
      if(!gesture||!pointers.has(e.pointerId))return;
      const g=gesture;
      if(g.kind==='pinch'){
        pointers.set(e.pointerId,local(e));cancelFrame();if(pointers.size===2)pinch();pointers.delete(e.pointerId);
        if(!pointers.size){release();save();announce(layout.has(g.id)?'Camera resized':'Camera collapsed to avatar');}
        return;
      }
      if(g.moved){g.latest=local(e);cancelFrame();updateDrag();}
      release();if(g.moved&&!applyDrop(g)){const cam=records.get(g.id);if(cam&&g.offset)animate(cam.node,g.offset.x,g.offset.y);}
    }
    function adjust(id,ratio,anchor){
      const start=layout.get(id);if(!start)return;
      const r=G.resize(start,ratio,anchor);if(equal(r,prefs.get(id)))return;
      prefs.set(id,r);priority=id;solve(true);save();announce(layout.has(id)?'Camera resized':'Camera collapsed to avatar');
    }
    function restore(id){
      if(!enabled()||!records.has(id)||!metrics||gesture)return;
      if(wheelGesture)finishWheel();
      // Use the current available grid floor, not the tiny previous preference.
      const p=G.restore(prefs.get(id),metrics);prefs.set(id,p);priority=id;solve(true);save();
      if(layout.has(id))records.get(id)?.node.focus?.({preventScroll:true});
      announce(layout.has(id)?'Camera restored':'Not enough space to restore this camera');
    }
    ctx.listen(grid,'pointerdown',down);ctx.listen(grid,'pointermove',move);ctx.listen(grid,'pointerup',up);
    ctx.listen(grid,'pointercancel',e=>{if(pendingTouch?.pointerId===e.pointerId)pendingTouch=null;if(pointers.has(e.pointerId))cancel();});
    ctx.listen(grid,'lostpointercapture',e=>{if(pointers.has(e.pointerId))cancel();});
    ctx.listen(grid,'dragstart',e=>{if(enabled()&&selectTarget(e)!=null)e.preventDefault();});
    // Desktop precision touchpads report a pinch as a ctrl-modified wheel
    // gesture. Capture only inside the opted-in camera surface, accumulate
    // fractional deltas and write preferences once when the gesture ends.
    function wheelFrame(){
      const w=wheelGesture;if(!w)return;
      const r=G.resize(w.start,Math.exp(-w.delta*.012),w.anchor);
      if(equal(r,prefs.get(w.id)))return;
      prefs.set(w.id,r);priority=w.id;w.changed=true;solve(true);
    }
    function finishWheel(){
      if(!wheelGesture)return;
      cancelFrame();wheelFrame();const w=wheelGesture;wheelGesture=null;
      if(wheelTimer){ctx.clear(wheelTimer);wheelTimer=0;}
      if(w.changed){save();announce(layout.has(w.id)?'Camera resized':'Camera collapsed to avatar');}
    }
    ctx.listen(grid,'wheel',e=>{
      if(!enabled()||gesture||!e.deltaY||(!e.shiftKey&&!e.ctrlKey))return;
      const id=selectTarget(e,true);
      if(e.ctrlKey){
        if(!wheelGesture){if(id==null||!layout.has(id))return;wheelGesture={id,start:G.copy(layout.get(id)),anchor:G.point(local(e),metrics),delta:0,original:stateSnapshot(),oldPriority:priority,snapshot:new Map(layout),spec:metrics,changed:false};}
        e.preventDefault();const w=wheelGesture;w.delta=Math.max(-250,Math.min(250,w.delta+e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)));
        schedule(wheelFrame);if(wheelTimer)ctx.clear(wheelTimer);wheelTimer=ctx.timeout(()=>{wheelTimer=0;finishWheel();},160);return;
      }
      if(wheelGesture)finishWheel();if(id==null||!layout.has(id))return;
      e.preventDefault();adjust(id,e.deltaY>0?.8:1.25,G.point(local(e),metrics));
    },{passive:false,capture:true});
    ctx.listen(grid,'keydown',e=>{
      if(!enabled())return;
      if(e.key==='Escape'&&(gesture||wheelGesture)){e.preventDefault();cancel();return;}
      if(gesture)return;if(wheelGesture)finishWheel();const id=selectTarget(e);if(id==null||!layout.has(id))return;
      if(e.key==='+'||e.key==='='||e.key==='-'){e.preventDefault();adjust(id,e.key==='-'?.8:1.25);return;}
      if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
      const r=layout.get(id),dx=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0,dy=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
      const candidates=[...layout].filter(([other])=>other!==id).map(([other,v])=>{
        const x=v.x+v.w/2-r.x-r.w/2,y=v.y+v.h/2-r.y-r.h/2;
        const aligned=dx?(v.y<r.y+r.h&&v.y+v.h>r.y):(v.x<r.x+r.w&&v.x+v.w>r.x);
        return{other,dir:x*dx+y*dy,d:Math.hypot(x,y),aligned};
      }).filter(v=>v.dir>0).sort((a,b)=>Number(b.aligned)-Number(a.aligned)||a.d-b.d);
      if(candidates.length){e.preventDefault();applyDrop({id,snapshot:new Map(layout),preview:{target:candidates[0].other}});}
    });
    ctx.listen(window,'blur',()=>cancel());ctx.listen(document,'visibilitychange',()=>{if(document.hidden)cancel();});
    ctx.subscribe('nativeView',show=>{if(show)cancel();});
    // The analyser still samples collapsed cameras, so their speaker indicator
    // can follow audio without showing a tiny running video surface.
    function speaker(cam){
      manualAvatars.get(String(cam.owner))?.classList.toggle('speaking',!!cam.speaking);
      if(cam.fluidAvatar){const id=byNode.get(cam.node);avatars.get(id)?.button.classList.toggle('speaking',!!cam.speaking);}}
    function deactivate(){
      if(!active)return;cancel(false);active=false;signature='';priority=null;grid.classList.remove('fluid-mode');
      for(const cam of records.values()){setAvatar(cam,false);stopAnimation(cam.node);setStyle(cam.node,{transform:''});}
      records.clear();byNode.clear();rendered.clear();layout.clear();for(const id of [...avatars.keys()])dropAvatar(id);refreshManual([]);manualHandles=[];rail.hidden=true;marker.hidden=true;
    }
    function reset(){
      cancel(false);prefs.clear();savedSlots.clear();priority=null;signature='';seedNext=true;firstLayout=false;ctx.store.set(key,'[]');ctx.layoutCams?.();announce('Camera layout reset');
    }
    function forget(cam){
      const id=byNode.get(cam.node);if(id==null)return;
      if(gesture||wheelGesture)cancel(false);
      // disposeCam restores the original inline media style immediately after
      // this hook; do not write to a video after it returns to the native page.
      stopAnimation(cam.node);dropAvatar(id);rendered.delete(id);layout.delete(id);records.delete(id);byNode.delete(cam.node);
      cam.fluidAvatar=false;if(id.startsWith('s:'))prefs.delete(id);
      rail.hidden=avatars.size===0&&manualAvatars.size===0;
    }
    ctx.onCleanup(()=>{deactivate();rail.remove();marker.remove();status.remove();for(const node of [...animations.keys()])stopAnimation(node);});
    return {layout:layoutFor,deactivate,cancel,reset,speaker,forget};
  }
  ctx.createFluidCams=create;
})();
