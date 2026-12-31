// One narrow public DTO for both the player and operator event feed.
(() => {
  'use strict';
  function read(players) {
    const result=new Map();
    for(const p of Array.isArray(players)?players:[]){
      if(typeof p?.username!=='string'||! /^[a-z0-9_.-]{2,32}$/i.test(p.username)||!Number.isSafeInteger(p.level)||p.level<1)continue;
      const district=typeof p.district?.slug==='string'&&typeof p.district?.name==='string'?{slug:p.district.slug,name:p.district.name}:null;
      result.set(p.username.toLowerCase(),{level:p.level,name:typeof p.name==='string'?p.name:null,health:Number.isInteger(p.health)?Math.max(0,Math.min(120,p.health)):null,xp:Number.isInteger(p.xp)?Math.max(0,Math.min(100,p.xp)):null,healthValue:Number.isSafeInteger(p.healthValue)?p.healthValue:null,maxHealth:Number.isSafeInteger(p.maxHealth)?p.maxHealth:null,experience:Number.isSafeInteger(p.experience)?p.experience:null,nextLevelAt:Number.isSafeInteger(p.nextLevelAt)?p.nextLevelAt:null,district,status:p.status??null});
    }
    return result;
  }
  function player(map,user){return user&&Number(user.guest)!==1&&typeof user.username==='string'&&user.username.toLowerCase()!=='guest'?map?.get(user.username.toLowerCase()):null;}
  function availability(me,target){
    if(!me||!target?.name||!me.district||!target.district)return 'Game player not available';
    if(me.status!=='active'||target.status!=='active')return 'Player unavailable';
    if(me.district.slug!==target.district.slug)return 'Travel to '+target.district.name+' first';
    return '';
  }
  function update(ctx,players){
    const next=read(players), old=ctx.gamePresence;
    if(old && old.size===next.size && [...next].every(([key,p])=>{
      const before=old.get(key);
      return before && before.level===p.level && before.name===p.name && before.health===p.health && before.xp===p.xp &&
        before.healthValue===p.healthValue && before.maxHealth===p.maxHealth && before.experience===p.experience && before.nextLevelAt===p.nextLevelAt && before.status===p.status && before.district?.slug===p.district?.slug && before.district?.name===p.district?.name;
    }))return;
    ctx.gamePresence=next;
    ctx.gameLevels=new Map([...ctx.gamePresence].map(([u,p])=>[u,p.level]));
    ctx.emit?.('gameLevels');
  }
  window.DZVCameraPresence={read,player,availability,update};
})();
