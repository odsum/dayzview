// Sidebar filtering never mutates the underlying room/camera ranking.
(() => {
  'use strict';
  const options=[['ranked','Ranked'],['favorites','Favorites'],['muted','Muted'],['admin','Admin'],['owner','Owner'],['super','Super'],['mod','Moderator'],['operator','Operator'],['member','Member'],['guest','Guest']];
  function filter(order, {choice='ranked',exists=()=>true,role=()=>null,volume=()=>100,isSelf=()=>false,favorite=()=>false}={}){
    const ranked=order.filter(exists),ranks=new Map(ranked.map((handle,i)=>[handle,i]));
    const selected=options.some(([key])=>key===choice)?choice:'ranked';
    const list=ranked.filter(h=>selected==='ranked'||(selected==='favorites'?favorite(h):selected==='muted'?!isSelf(h)&&Number(volume(h))===0:(role(h)||'member')===selected));
    return {ranked,ranks,list,choice:selected};
  }
  const api={options,filter};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.DZVMemberFilter=api;
})();
