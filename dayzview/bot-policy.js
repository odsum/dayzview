// Pure, conservative relay limits. UTF-8 byte cap also bounds JS characters.
(() => {
  'use strict';
  const LIMIT = 180, GAP = 3000, PER_MINUTE = 12, MAX_QUEUE = 64;
  const encoder = new TextEncoder(), bytes = s => encoder.encode(s).length;
  const commands=typeof module!=='undefined'&&module.exports?require('./command-prefix.js'):window.DZVCommandText;
  const {words,valid:validPrefix,display,template}=commands;
  function command(text, prefix, allowUnknown=false) {
    return (allowUnknown?commands.attempt(text,prefix):commands.parse(text,prefix,{relay:true}))?.wire??null;
  }
  const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
  // Preserve list rows: at most three entries per message, fewer if UTF-8 limits require it.
  function pages(s, prefix='?', max=LIMIT) {
    const tag='🎮 ',cap=max-bytes(tag),out=[];
    if(cap<4)return out;
    let row='',count=0;
    const flush=()=>{if(row)out.push(tag+row);row='';count=0;};
    for(const raw of String(s??'').split(/\r?\n|\s+\|\s+/)){
      const entry=display(clean(raw),prefix);if(!entry)continue;
      if(count>=3 || row&&bytes(row+' · '+entry)>cap)flush();
      if(bytes(entry)<=cap){row+=(row?' · ':'')+entry;count++;continue;}
      // Split long individual rows without splitting a Unicode code point.
      for(const word of entry.split(' ')){
        if(row&&bytes(row+' '+word)>cap)flush();
        if(bytes(word)>cap){for(const char of word){if(bytes(row+char)>cap)flush();row+=char;}}
        else row+=(row?' ':'')+word;
      }
      flush();
    }
    flush();return out;
  }
  function queue(now=()=>Date.now()) {
    const items=[], sent=[];
    let last=-Infinity;
    return {
      get size(){return items.length;},
      push(item) { if(items.length>=MAX_QUEUE)return false; items.push({...item,at:now()});return true; },
      pushBatch(batch){if(!batch.length||batch.length+items.length>MAX_QUEUE)return false;for(const item of batch)items.push({...item,at:now()});return true;},
      remove(predicate){for(let i=items.length-1;i>=0;i--)if(predicate(items[i]))items.splice(i,1);},
      take() {
        const t=now();
        while(sent.length && t-sent[0]>=60000)sent.shift();
        for(let i=items.length-1;i>=0;i--)if(t-items[i].at>(items[i].priority?360000:45000))items.splice(i,1);
        if(!items.length || t-last<GAP || sent.length>=PER_MINUTE)return null;
        const i=items.findIndex(x=>x.priority);
        const item=items.splice(i<0?0:i,1)[0];
        last=t;sent.push(t);return item;
      },
      clear(){items.length=0;},
    };
  }
  const REMINDER_MIN=60*60000, REMINDER_MAX=80*60000;
  const reminderDelay=(random=Math.random)=>REMINDER_MIN+Math.floor(random()*(REMINDER_MAX-REMINDER_MIN+1));
  // A room/city label and both commands must fit in a single UTF-8 capped chat message.
  function recruitment(city,repeat=false,privateReplies=true,random=Math.random){
    let name='';
    for(const char of clean(city).replace(/\?/g,'')){
      if(bytes(name+char)>64)break;name+=char;
    }
    const place='City of '+(name.trim()||'this room');
    if(!repeat)return template(place+' — [[join]] or [[hustle]] to join · [[help]] for guide.');
    const options=[
      place+' is open! Join the game: [[join]] or [[hustle]] · Quick guide: [[help]]',
      'New in '+place+'? Type [[join]] or [[hustle]] to start playing. Need help? [[help]]',
      place+' needs hustlers! Explore, work & build your story. [[join]] or [[hustle]] to join · [[help]] for guide.',
      'Ready to play in '+place+'? Join with [[join]] or [[hustle]] or learn the basics with [[help]].'
    ];
    return template(options[Math.min(options.length-1,Math.floor(random()*options.length))]);
  }
  const intro=template('NSS City Game: [[join]] or [[hustle]] to join · [[help]] for a quick guide. Explore in public; bank, bag and full help go by PM. The host can read PMs.');
  const guide=template('Start: [[join]] or [[hustle]] to join · [[jobs]] · [[work]] · [[ranks]] · [[event]] · [[election]]. PM: [[help]] full, [[bank]], [[vote]] NAME.');
  const publicGuide=template('Start: [[join]] or [[hustle]] to join · [[look]] · [[jobs]] · [[ranks]] · [[election]]. Personal commands need PM transport.');
  const api={LIMIT,GAP,PER_MINUTE,MAX_QUEUE,bytes,validPrefix,command,pages,queue,intro,guide,publicGuide,template,REMINDER_MIN,REMINDER_MAX,reminderDelay,recruitment};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  if(typeof window!=='undefined')window.DZVBotPolicy=api;
})();
