// Pure, conservative relay limits. UTF-8 byte cap also bounds JS characters.
(() => {
  'use strict';
  const LIMIT = 180, GAP = 3000, PER_MINUTE = 12, MAX_QUEUE = 16;
  const encoder = new TextEncoder(), bytes = s => encoder.encode(s).length;
  const commands=typeof module!=='undefined'&&module.exports?require('./command-prefix.js'):window.DZVCommandText;
  const {words,valid:validPrefix,display,template}=commands;
  function command(text, prefix) {
    if (typeof text !== 'string' || !prefix || !text.startsWith(prefix)) return null;
    const raw = text.slice(prefix.length).trim();
    const verb = /^([a-z]+)(?:\s|$)/i.exec(raw)?.[1].toLowerCase();
    return words.has(verb) && raw.length < 200 ? '?' + raw : null;
  }
  const clean = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim();
  function pages(s, prefix='?', max=LIMIT) {
    const content = display(clean(s),prefix);
    const tag = '🎮 ', suffix = ' · '+prefix+'more';
    const cap = max - bytes(tag+suffix);
    const out = [];
    let row = '';
    for (const word of content.split(' ')) {
      if (row && bytes(row+' '+word)>cap) {out.push(row);row='';}
      if (bytes(word)>cap) {
        for (const char of word) {
          if (bytes(row+char)>cap) {out.push(row);row='';}
          row+=char;
        }
      } else row+=(row?' ':'')+word;
    }
    if(row)out.push(row);
    return out.map((part,i)=>tag+part+(i<out.length-1?suffix:''));
  }
  function queue(now=()=>Date.now()) {
    const items=[], sent=[];
    let last=-Infinity;
    return {
      get size(){return items.length;},
      push(item) { if(items.length>=MAX_QUEUE)return false; items.push({...item,at:now()});return true; },
      take() {
        const t=now();
        while(sent.length && t-sent[0]>=60000)sent.shift();
        for(let i=items.length-1;i>=0;i--)if(t-items[i].at>45000)items.splice(i,1);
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
    if(!repeat)return template(place+' — [[hustle]] to join · [[help]] for guide.'+(privateReplies?' Bank, bag & full help via PM (host can read).':' Public gameplay is open.'));
    const options=[
      place+' is open! Join the game: [[hustle]] · Quick guide: [[help]]',
      'New in '+place+'? Type [[hustle]] to start playing. Need help? [[help]]',
      place+' needs hustlers! Explore, work & build your story. [[hustle]] to join · [[help]] for guide.',
      'Ready to play in '+place+'? Join with [[hustle]] or learn the basics with [[help]].'
    ];
    return template(options[Math.min(options.length-1,Math.floor(random()*options.length))]);
  }
  const intro=template('NSS City Game: [[hustle]] to join · [[help]] for a quick guide. Explore in public; bank, bag and full help go by PM. The host can read PMs.');
  const guide=template('Start: [[hustle]] to join · [[jobs]] · [[work]] · [[ranks]] · [[election]]. PM: [[help]] full, [[bank]], [[event]], [[vote]] NAME.');
  const publicGuide=template('Start: [[hustle]] to join · [[look]] · [[jobs]] · [[ranks]] · [[election]]. Personal commands need PM transport.');
  const api={LIMIT,GAP,PER_MINUTE,MAX_QUEUE,bytes,validPrefix,command,pages,queue,intro,guide,publicGuide,template,REMINDER_MIN,REMINDER_MAX,reminderDelay,recruitment};
  if(typeof module!=='undefined' && module.exports)module.exports=api;
  if(typeof window!=='undefined')window.DZVBotPolicy=api;
})();
