// Shared presentation vocabulary. The server's canonical text is not the room prefix.
(() => {
  'use strict';
  const WIRE='?';
  const commands='help join link me profile inv inventory bag bags use map look news talk go travel shop buy sell pawn market street unsell gift transfer rob bank deposit withdraw weapons gear equip unequip repair upgrade licence license prices deal stash skills academy train properties property estate home vault court hospital treat grow plant harvest jobs apply work quit hustle accept deliver gig fight mug steal bail heist search cases investigate arrest patrol crew ranks leaderboard career event challenge election campaign vote cars garage car gym';
  const words=new Set(commands.split(' '));
  const valid=p=>typeof p==='string'&&/^[!?$#%~^.:;@+_-]{1,3}$/.test(p);
  const display=(text,prefix)=>{
    const p=valid(prefix)?prefix:WIRE;
    return String(text??'').replace(/(^|[\s([·→:])\?([a-z]+)(?=$|[^a-z0-9_])/gi,(all,boundary,verb)=>words.has(verb.toLowerCase())?boundary+p+verb:all);
  };
  const template=(text,prefix=WIRE)=>String(text).replace(/\[\[([a-z]+)\]\]/gi,(_,verb)=>(valid(prefix)?prefix:WIRE)+verb);
  // Normalize only recognized, correctly prefixed verbs. The engine owns argument validation.
  const parse=(value,prefix,{relay=false}={})=>{
    if(typeof value!=='string'||!valid(prefix))return null;
    const text=value.trim();if(!text.startsWith(prefix))return null;
    const raw=text.slice(prefix.length).trim();
    const m=/^([a-z]+)(?:\s+([\s\S]*))?$/i.exec(raw);
    const verb=m?.[1].toLowerCase();
    if(!verb||!words.has(verb)||raw.length>=200)return null;
    return {command:verb,arg:m[2]??'',wire:WIRE+verb+(m[2]?' '+m[2]:'')};
  };
  // Unknown, explicitly prefixed command attempts reach the engine for usage.
  // Keep loose question marks, money, and other prefixes on the chat path.
  const attempt=(value,prefix)=>{
    const known=parse(value,prefix);if(known)return known;
    if(typeof value!=='string'||!valid(prefix))return null;
    const text=value.trim();
    if(!text.startsWith(prefix))return null;
    const body=text.slice(prefix.length),m=/^([a-z][a-z0-9_-]{0,29})(?:\s+([\s\S]*))?$/i.exec(body);
    if(!m||body.length>=200)return null;
    return {command:m[1].toLowerCase(),arg:m[2]??'',wire:WIRE+m[1].toLowerCase()+(m[2]?' '+m[2]:''),unknown:true};
  };
  // Avoid counting other text games, even when their verb is unfamiliar.
  // Require punctuation immediately followed by a verb; currency, links,
  // normal punctuation followed by whitespace, and mentions are not commands.
  const commandLike=(value,prefix)=>{const text=String(value??'').trim();
    if(parse(text,prefix))return true;
    return /^[!?$%~^/:;+_-]{1,3}[a-z][a-z0-9_-]{0,29}(?:\s|$)/i.test(text) ||
      /^[.#@]{1,3}[a-z]+(?:\s|$)/i.test(text)&&words.has(text.replace(/^[.#@]+/,'').split(/\s/)[0].toLowerCase());
  };
  const ignoreNames=value=>[...new Set((Array.isArray(value)?value:String(value??'').split(/[,\n]/)).map(x=>String(x).trim().toLowerCase()).filter(Boolean))].slice(0,100);
  const ignored=(list,...names)=>names.some(n=>n!=null&&list.includes(String(n).trim().toLowerCase()));
  const api={WIRE,words,valid,display,template,parse,attempt,commandLike,ignoreNames,ignored};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(typeof window!=='undefined')window.DZVCommandText=api;
})();
