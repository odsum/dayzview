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
    Stash: ['bag', 'crew'], Grow: ['bag','cash'], Skills:['star','gold'], Power:['star','gold'], Gear: ['target', 'heat'], Crime: ['rob', 'heat'], Heist: ['bank', 'heat'],
    Police: ['badge', 'law'], Crew: ['users', 'crew'], Join: ['log-in', 'city'], News: ['city', 'city'],
    Alert: ['bell', 'heat'], 'Level up': ['star', 'gold'], Help: ['bell', 'city'], Server: ['zap', 'heat'],
  };

  // Engine action and event names -> label.
  const AREA = { help: 'Help', profile: 'Profile', inventory: 'Bag', city: 'City', npc:'People', shop: 'Shop', item: 'Bag', bank: 'Bank',
    gear: 'Gear', street: 'Street', stash: 'Stash', grow:'Grow', skills:'Skills', power:'Power', police: 'Police', job: 'Job', hustle: 'Hustle', crime: 'Crime',
    heist: 'Heist', crew: 'Crew', player: 'Join', organization: 'Crew', character: 'News', engine: 'Server' };
  const EXACT = { 'character.levelled_up': 'Level up', 'police.wanted.changed': 'Alert', 'police.released': 'Alert',
    'crime.mugged': 'Alert', 'npc.crime':'News', 'city.news':'News', 'character.travelled': 'City' };
  const labelOf = (action) => EXACT[action] ?? AREA[String(action).split('.')[0]] ?? 'News';

  // First word of a command -> label, so a card can wait for its answer.
  const WORDS = {};
  for (const [label, words] of Object.entries({
    Help: 'help', Join: 'join', Profile: 'me profile', Bag: 'inv inventory bag bags use', City: 'map look go travel', People:'talk', News:'news', Shop: 'shop buy sell',
    Bank: 'bank deposit withdraw', Gear: 'weapons gear equip unequip repair upgrade licence license', Street: 'prices deal',
    Stash: 'stash', Grow:'grow plant harvest', Skills:'skills', Power:'ranks leaderboard career event challenge election campaign vote', Job: 'jobs apply work quit', Hustle: 'hustle accept deliver gig', Crime: 'fight mug steal bail',
    Heist: 'heist', Police: 'search cases investigate arrest patrol', Crew: 'crew',
  })) for (const word of words.split(' ')) WORDS[word] = label;

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const commandOf = (text) => {
    const prefix = String(ctx.F().gamePrefix || '?');
    const m = String(text ?? '').match(new RegExp(`^\\s*${escapeRe(prefix)}([a-z]+)(?:\\s+(\\S.{0,60}?))?\\s*$`, 'i'));
    const command = m?.[1].toLowerCase();
    return command && Object.hasOwn(WORDS, command) ? { command, arg: m[2] || '' } : null;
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
    const gain = p.ok && first.concat(' ', rest.join(' ')).match(/💵 \+(\d+)|take (\d+)/);
    nodes.push(el('div', 'note-lead', displayText(first)));
    if (gain) nodes.push(el('div', 'note-money', `+$${Number(gain[1] ?? gain[2]).toLocaleString('en-US')}`));
    for (const row of rest) {
      const parts = row.split(' · ');
      const rowNode = parts.length > 1 ? div('note-chips', ...parts.map((x) => el('span', 'note-chip', displayText(x)))) : el('div', 'note-row', displayText(row));
      const art = A?.primary({ label: p.label, rows: [row] });
      const img = A?.image(art);
      nodes.push(img ? div('note-entity-row', img, rowNode) : rowNode);
    }
    const all = p.rows.join(' · ');
    const xp = all.match(/(\d+)\/(\d+) XP/), hp = all.match(/❤️ (\d+)(?!\d| lost)/), wait = !p.ok && all.match(/\((\d+)s\)/);
    if (p.label === 'Profile' && xp) nodes.push(bar('XP', Number(xp[1]), Number(xp[2]), 'xp'));
    if ((p.label === 'Profile' || p.label === 'Bag') && hp) nodes.push(bar('HP', Number(hp[1]), 100, 'hp'));
    if (wait) nodes.push(drain(Number(wait[1])));
    return nodes;
  }

  // Anything listed in an answer that can be acted on: [button text, command].
  function picks(p) {
    const found = new Map(), { ITEMS = [], MISSIONS = [] } = window.DZV ?? {};
    if (p.label === 'Help') return found;
    if(!p.ok){const go=p.rows.join(' ').match(/\?go (downtown|market|docks|industrial)\b/);if(go)found.set('go '+go[1],'Travel · '+go[1]);return found;}
    for (const part of p.rows.flatMap((r) => r.split(' · '))) {
      const has = (s) => part.toLowerCase().includes(s.toLowerCase());
      const hint = part.match(/\?([a-z]+) ([a-z0-9_]+)/i);
      const item = ITEMS.find((i) => has(i.name)) ?? A?.entry(A.match(part,['item'])[0]);
      const verb = { Shop: 'buy', Bag: item?.meta.slot ? 'equip' : 'use' }[p.label];
      const sellAll=part.match(/\?deal greenleaf (\d+)/);
      if(sellAll)found.set('deal greenleaf '+sellAll[1],'Sell harvest');
      else if (/\?grow start 1\b/.test(part))found.set('grow start 1','Start plot');
      else if (hint && Object.hasOwn(WORDS, hint[1])) found.set(`${hint[1]} ${hint[2]}`, `${hint[1]} ${hint[2]}`);
      else if(item?.meta.growSeed&&p.label==='Bag')found.set('plant 1','Plant one seed');
      else if (item && verb) found.set(`${verb} ${item.key}`, `${verb[0].toUpperCase()}${verb.slice(1)} ${item.name}`);
    }
    if (p.label === 'Hustle' && p.ok) for (const row of p.rows) {
      const code = row.match(/^#(\d+)\s/);
      if (code) {
        const travel=row.match(/\?go (downtown|market|docks|industrial)\b/);if(travel){found.set('go '+travel[1],'Travel · '+travel[1]);continue;}
        const quick=/\?gig \d+/.test(row);
        const verb=quick?'gig':/⏳ yours/.test(row)?'deliver':'accept';
        found.set(`${verb} ${code[1]}`, `${quick?'Do gig':verb === 'deliver' ? 'Deliver' : 'Accept'} #${code[1]}`);
      }
    }
    if(p.label==='City')for(const line of p.rows.filter(r=>r.startsWith('👥'))){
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
      b.onclick = () => (ctx.pick ?? ctx.play)?.(`${ctx.F().gamePrefix || '?'}${cmd}`);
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
  ctx.game = { commandOf, view };
})();
