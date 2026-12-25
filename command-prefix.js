// Shared presentation vocabulary. The server's canonical text is not the room prefix.
(() => {
  'use strict';
  const WIRE='?';
  const commands='help join me profile inv inventory bag bags use map look news talk go travel shop buy sell bank deposit withdraw weapons gear equip unequip repair upgrade licence license prices deal stash skills grow plant harvest jobs apply work quit hustle accept deliver gig fight mug steal bail heist search cases investigate arrest patrol crew ranks leaderboard career event challenge election campaign vote more';
  const words=new Set(commands.split(' '));
  const valid=p=>typeof p==='string'&&/^[!?$#%~^.:;@+_-]{1,3}$/.test(p);
  const display=(text,prefix)=>{
    const p=valid(prefix)?prefix:WIRE;
    return String(text??'').replace(/(^|[\s([·→:])\?([a-z]+)(?=$|[^a-z0-9_])/gi,(all,boundary,verb)=>words.has(verb.toLowerCase())?boundary+p+verb:all);
  };
  const template=(text,prefix=WIRE)=>String(text).replace(/\[\[([a-z]+)\]\]/gi,(_,verb)=>(valid(prefix)?prefix:WIRE)+verb);
  const api={WIRE,words,valid,display,template};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.DZVCommandText=api;
})();
