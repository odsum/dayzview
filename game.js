// game.js — the city game: which game commands exist and how a notification card looks. Pure parsing and DOM building; chat.js owns the plumbing.
// Everything shown comes from the engine's own text. Nothing is rolled or invented here.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { el } = ctx;
  const A = window.DZVArt;

  // label -> [icon, tone]
  const KINDS = {
    People:['users','city'], City: ['city', 'city'], Profile: ['user', 'city'], Bag: ['bag', 'city'], Shop: ['bag', 'cash'],
    Bank: ['bank', 'cash'], Job: ['briefcase', 'cash'], Hustle: ['zap', 'cash'], Street: ['coin', 'cash'],
    Stash: ['bag', 'crew'], Grow: ['bag','cash'], Skills:['star','gold'], Property:['home','gold'], Home:['home','gold'], Hospital:['heart','law'], Court:['badge','law'], Power:['star','gold'], Gear: ['target', 'heat'], Crime: ['rob', 'heat'], Heist: ['bank', 'heat'],
    Police: ['badge', 'law'], Crew: ['users', 'crew'], Join: ['log-in', 'city'], News: ['city', 'city'],
    Alert: ['bell', 'heat'], 'Level up': ['star', 'gold'], Help: ['bell', 'city'], Server: ['zap', 'heat'],
  };

  // Engine action and event names -> label.
  const AREA = { help: 'Help', profile: 'Profile', inventory: 'Bag', city: 'City', npc:'People', shop: 'Shop', item: 'Bag', bank: 'Bank',
    gear: 'Gear', street: 'Street', stash: 'Stash', grow:'Grow', skills:'Skills', training:'Skills', estate:'Property', home:'Home', hospital:'Hospital', power:'Power', police: 'Police', job: 'Job', hustle: 'Hustle', crime: 'Crime',
    heist: 'Heist', crew: 'Crew', player: 'Join', organization: 'Crew', character: 'News', engine: 'Server' };
  const EXACT = { 'character.levelled_up': 'Level up', 'police.wanted.changed': 'Alert', 'police.released': 'Alert',
    'police.court':'Court','court.verdict':'Court','energy.crash':'Alert','crime.mugged': 'Alert', 'home.raid.alert':'Alert', 'estate.home':'Home','estate.select':'Home','estate.travel':'Home','estate.deposit':'Home','estate.withdraw':'Home','estate.store':'Home','estate.take':'Home', 'npc.economy':'News','npc.crime':'News', 'city.news':'News', 'character.travelled': 'City' };
  const labelOf = (action) => EXACT[action] ?? AREA[String(action).split('.')[0]] ?? 'News';

  // First word of a command -> label, so a card can wait for its answer.
  const WORDS = {};
  for (const [label, words] of Object.entries({
    Help: 'help', Join: 'join', Profile: 'me profile', Bag: 'inv inventory bag bags use', City: 'map look go travel', People:'talk', News:'news', Shop: 'shop buy sell pawn market unsell', Trade: 'gift transfer',
    Bank: 'bank deposit withdraw', Gear: 'weapons gear equip unequip repair upgrade licence license', Street: 'prices deal',
    Stash: 'stash', Grow:'grow plant harvest', Skills:'skills academy train', Property:'properties property estate', Home:'home vault', Hospital:'hospital treat', Power:'ranks leaderboard career event challenge election campaign vote', Job: 'jobs apply work quit', Hustle: 'hustle accept deliver gig', Crime: 'fight mug rob steal bail',
    Heist: 'heist', Police: 'search cases investigate arrest patrol', Court:'court', Crew: 'crew',
  })) for (const word of words.split(' ')) WORDS[word] = label;

  const commandOf = (text) => {
    const parsed=window.DZVCommandText.attempt(text,String(ctx.F().gamePrefix||'?'));
    return parsed?{command:parsed.command,arg:parsed.arg}:null;
  };

  // ---- Drawing ----
  const div = (cls, ...kids) => { const d = el('div', cls); d.append(...kids.filter(Boolean)); return d; };

  function bar(label, cur, max, kind) {
    const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 0;
    const track = el('span', 'note-track'), fill = el('i');
    fill.style.width = `${pct}%`;
    track.append(fill);
    return div(`note-bar ${kind}${kind === 'hp' && pct < 35 ? ' low' : ''}`,
      el('small', '', label), track, el('b', '', `${cur}/${max}`));
  }

  // A drain bar that runs for the wait's length.
  function drain(seconds) {
    const track = el('span', 'note-track'), fill = el('i', 'drain');
    fill.style.animationDuration = `${Math.max(1, seconds)}s`;
    track.append(fill);
    return div('note-bar wait', track);
  }

  const displayText=s=>window.DZVCommandText.display(s,ctx.F().gamePrefix);
  function body(p) {
    const [first = '', ...rest] = p.rows;
    const nodes = [];
    const gain = p.ok && first.concat(' ', rest.join(' ')).match(/💵 \+(\d+)|💵 Take (\d+)|take (\d+)/i);
    nodes.push(el('div', 'note-lead', displayText(first)));
    if (gain) nodes.push(el('div', 'note-money', `+$${Number(gain[1] ?? gain[2] ?? gain[3]).toLocaleString('en-US')}`));
    for (const row of rest) {
      const parts = row.split(' · ');
      const rowNode = parts.length > 1 ? div('note-chips', ...parts.map((x) => el('span', 'note-chip', displayText(x)))) : el('div', 'note-row', displayText(row));
      const art = A?.primary({ label: p.label, rows: [row] });
      const img = A?.image(art);
      nodes.push(img ? div('note-entity-row', img, rowNode) : rowNode);
    }
    const all = p.rows.join(' · ');
    const xp = all.match(/(\d+)\/(\d+) XP/), hp = all.match(/❤️ (\d+)(?:\/(\d+))?(?!\d| lost)/), wait = !p.ok && all.match(/\((\d+)s\)/);
    if (p.label === 'Profile' && xp) nodes.push(bar('XP', Number(xp[1]), Number(xp[2]), 'xp'));
    if ((p.label === 'Profile' || p.label === 'Bag') && hp) nodes.push(bar('HP', Number(hp[1]), Number(hp[2]??100), 'hp'));
    if (wait) nodes.push(drain(Number(wait[1])));
    return nodes;
  }

  // Anything listed in an answer that can be acted on: [button text, command].
  function picks(p) {
    const found = new Map(), { ITEMS = [], MISSIONS = [] } = window.DZV ?? {};
    if (p.label === 'Help') return found;
    if(p.rows[0]?.startsWith('🏠 Home alert')){found.set('home status','Security log');return found;}
    const academy=p.label==='Skills'&&p.rows.map(r=>/\?go ([a-z0-9_-]+) to attend/i.exec(r)).find(Boolean);if(academy){found.set('go '+academy[1],'Travel to Academy');return found;}
    if(!p.ok){if(p.rows.some(r=>r.includes('You are in jail')))found.set('bail','Bail out');if(p.rows.some(r=>/\?court\b/.test(r)))found.set('court','Check court');if(p.rows.some(r=>/\?hospital\b/.test(r)))found.set('hospital','Check recovery');if(p.rows.some(r=>/\?home go\b/.test(r)))found.set('home go','Go home');const go=p.rows.join(' ').match(/\?go ([a-z0-9_-]+)\b/);if(go)found.set('go '+go[1],'Travel · '+go[1]);return found;}
    for (const part of p.rows.flatMap((r) => r.split(' · '))) {
      const has = (s) => part.toLowerCase().includes(s.toLowerCase());
      // Only produce actionable, complete commands. Never turn documentation
      // placeholders or the next word of prose into command arguments.
      const item = ITEMS.find((i) => has(i.name)) ?? A?.entry(A?.match(part,['item'])[0]);
      const verb = { Shop: 'buy', Bag: item?.meta?.slot ? 'equip' : 'use' }[p.label];
      let explicit=false;
      const add=(cmd,label=cmd)=>{found.set(cmd,label);explicit=true;};
      for(const m of part.matchAll(/\?(market (?:buy|cancel)|property (?:buy|sell|mortgage)|home|grow (?:start|plant|abandon|harvest)|hustle (?:run|accept|complete)|gig|accept|deliver|patrol|investigate|plant|harvest) (\d+)\b/gi))add(m[1].toLowerCase()+' '+m[2],m[1]==='property buy'?'Buy #'+m[2]:m[1]==='property sell'?'Sell #'+m[2]:m[1]+' '+m[2]);
      for(const m of part.matchAll(/\?(go|travel|buy|pawn|use|equip|unequip|vault store|vault take|repair|train|apply|treat|deal|stash put|stash take) ([a-z0-9_-]+)(?: (\d+))?\b/gi))add(m[1].toLowerCase()+' '+m[2]+(m[3]?' '+m[3]:''));
      for(const m of part.matchAll(/\?(heist (?:plan|join|go)|property collect|home (?:go|status|security|alarm|police|patrol)|crew (?:leave|info)|help full)\b/gi))add(m[1].toLowerCase());
      for(const m of part.matchAll(/\?(map|jobs|work|skills|academy|properties|vault|ranks|career|event|challenge|election|campaign|court|hospital|bail|look|news|cases|hustle|grow)(?=$|[,.;]|\s+(?:to|for|or|again|and)\b)/gi))add(m[1].toLowerCase());
      const invitation=part.match(/\?crew join (.+)$/i);
      if(invitation&&invitation[1]&&!/[<>]/.test(invitation[1]))add('crew join '+invitation[1].replaceAll('"',''),'Join '+invitation[1]);
      const target=part.match(/\?arrest (.+)$/i);
      if(target&&target[1]&&!/[<>]/.test(target[1]))add('arrest '+target[1].replaceAll('"',''),'Arrest '+target[1]);
      if(!explicit&&item?.meta?.growSeed&&p.label==='Bag')add('plant 1','Plant one seed');
      else if(!explicit&&item&&verb&&(verb!=='use'||item.meta?.heal||item.meta?.substance))add(verb+' '+item.key,verb[0].toUpperCase()+verb.slice(1)+' '+item.name);
    }
    if (p.label === 'Hustle' && p.ok) for (const row of p.rows) {
      const code = row.match(/^#(\d+)\s/);
      if (code) {
        const travel=row.match(/\?go ([a-z0-9_-]+)\b/);if(travel){found.set('go '+travel[1],'Travel · '+travel[1]);continue;}
        const quick=/\?gig \d+/.test(row);
        const verb=quick?'gig':/⏳ yours/.test(row)?'deliver':'accept';
        found.set(`${verb} ${code[1]}`, `${quick?'Do gig':verb === 'deliver' ? 'Deliver' : 'Accept'} #${code[1]}`);
      }
    }
    if(p.label==='Hospital')for(const line of p.rows)for(const m of line.matchAll(/\?treat ([a-z0-9_-]+)/gi))found.set('treat '+m[1],'Treat · '+m[1]);
    if(p.label==='Court'&&p.rows.some(r=>/\?bail\b/.test(r)))found.set('bail','Pay bail');
    if(p.label==='City'&&Array.isArray(p.visual?.people)){
      for(const n of p.visual.people.filter(n=>n.npc).slice(0,6))found.set('talk '+n.name.replaceAll('"',''),'Talk · '+n.name);
    }else if(p.label==='City')for(const line of p.rows.filter(r=>r.startsWith('👥'))){
      for(const r of (A?.match(line,['npc'])??[]).slice(0,6)){const name=A.entry(r)?.name;if(name)found.set('talk '+name.replaceAll('"',''),'Talk · '+name);}
    }
    if(p.label==='Job'){
      if(p.rows[0]?.startsWith('💼 Jobs'))for(const line of p.rows.slice(1)){
        const key=/^([a-z][a-z0-9_-]*):/.exec(line)?.[1];if(key)found.set('apply '+key,'Apply · '+key);
      }
      if(p.rows[0]?.includes('You are now a')||p.rows[0]?.includes('Shift done'))found.set('work','Work shift');
    }
    if(p.label==='Power')for(const r of p.rows){
      const candidate=r.match(/^• (.+) · \?vote (.+)$/);
      if(candidate&&candidate[1]===candidate[2])found.set('vote '+candidate[1],'Vote '+candidate[1]);
    }
    if(p.label==='Power' && p.rows.some(r=>/\?challenge\b/.test(r)))found.set('challenge','Participate');
    if(p.label==='Grow')for(const row of p.rows){
      const code=row.match(/^#(\d+)\s+✅ Ready .* · here$/u);
      if(code)found.set('harvest '+code[1],'Harvest #'+code[1]);
    }
    return found;
  }

  function pickRow(p) {
    const buttons = [...picks(p)].map(([cmd, text]) => {
      const b = el('button', 'note-pick', text);
      b.type = 'button';
      if(ctx.canAct){b.dataset.cmd=cmd;b.dataset.label=text;const why=ctx.canAct(cmd);b.disabled=!!why;b.title=why||text;}
      else b.onclick = () => (ctx.pick ?? ctx.play)?.(`${ctx.F().gamePrefix || '?'}${cmd}`);
      return b;
    });
    return buttons.length ? div('note-chips', ...buttons) : null;
  }

  // Everything chat.js needs to (re)draw one card.
  function view(action) {
    const p = action.parsed;
    const label = p?.label ?? WORDS[action.command] ?? 'City';
    const [icon, tone] = KINDS[label] ?? KINDS.News;
    const nodes = p ? [...body(p), pickRow(p)].filter(Boolean) : [
      el('div', 'note-cmd', `${ctx.F().gamePrefix || '?'}${action.command}${action.arg ? ` ${action.arg}` : ''}`),
      el('div', 'note-wait', 'Word is going round…')];
    const art = A?.primary({ rows: p?.rows ?? [], label, visual: p?.visual, command: action.command, arg: action.arg }) ?? null;
    return { label, icon, art, tone: p && !p.ok ? 'denied' : tone, who: action.username, nodes,
      lifetime: p && p.rows.length > 2 ? 14000 : null };
  }

  ctx.wire = { labelOf };
  ctx.game = { commandOf, view, picks };
})();
