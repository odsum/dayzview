// game.js — understands the "cocaine_model" game bot: which ?commands exist, how to read its replies,
// and how to draw them as D&D-style cards. Pure parsing and DOM building; chat.js owns the plumbing.
// Everything shown comes from the bot's own text. Nothing is rolled or invented here.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { el } = ctx;

  // ---- Commands the players type. `expects` = reply kinds that answer it (cooldowns answer any). ----
  const COMMANDS = {
    hunt:     { title: 'Hunt',          sub: 'Survival · WIS check',    tone: 'loot',   expects: ['hunt'] },
    boss:     { title: 'Boss Raid',     sub: 'Melee attack · STR',      tone: 'combat', expects: ['boss', 'bossmiss'] },
    skill:    { title: 'Class Skill',   sub: 'Special ability',         tone: 'combat', expects: ['skill'] },
    lugo:     { title: 'Relic',         sub: 'Lugo B · legendary',      tone: 'relic',  expects: ['finisher', 'ko', 'relicfail', 'relichit'] },
    laws:     { title: 'Relic',         sub: 'Laws · legendary',        tone: 'relic',  expects: ['finisher', 'ko', 'relicfail', 'relichit'] },
    lotus:    { title: 'Relic',         sub: 'Lotus Boom · legendary',  tone: 'relic',  expects: ['finisher', 'ko', 'relicfail', 'relichit'] },
    blicky:   { title: 'Relic',         sub: 'Blicky · legendary',      tone: 'relic',  expects: ['finisher', 'ko', 'relicfail', 'relichit'] },
    buy:      { title: 'Merchant',      sub: 'Armory · CHA haggle',     tone: 'loot',   expects: ['buy'] },
    deposit:  { title: 'Vault',         sub: 'Deposit',                 tone: 'bank',   expects: ['bank', 'bankfail'] },
    withdraw: { title: 'Vault',         sub: 'Withdraw',                tone: 'bank',   expects: ['bank', 'bankfail'] },
    vault:    { title: 'Vault',         sub: 'Inventory',               tone: 'bank',   expects: ['vault'] },
    robvault: { title: 'Vault Heist',   sub: 'Thievery · DEX check',    tone: 'warn',   expects: ['counterblast', 'bankfail'] },
    heal:     { title: 'Healing',       sub: 'Medicine · WIS check',    tone: 'heal',   expects: ['heal'] },
    stats:    { title: 'Character Sheet', sub: 'Adventurer record',     tone: 'sheet',  expects: ['stats'] },
    rob:      { title: 'Rob',           sub: 'Sleight of Hand · DEX',   tone: 'warn',   expects: ['rob', 'robfail'] },
    steal:    { title: 'Steal',         sub: 'Stealth · DEX check',     tone: 'warn',   expects: ['rob', 'robfail'] },
    mob:      { title: 'Mob',           sub: 'Intimidation · CHA',      tone: 'warn',   expects: ['rob', 'robfail'] },
  };
  const commandOf = (text) => {
    const prefix = String(ctx.F().gamePrefix || '?');
    const escapedPrefix = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const commandRe = new RegExp(`^\\s*${escapedPrefix}(${Object.keys(COMMANDS).join('|')})(?:\\s+(\\S.{0,40}?))?\\s*$`, 'i');
    const m = String(text ?? '').match(commandRe);
    return m ? { command: m[1].toLowerCase(), arg: m[2] || '' } : null;
  };
  const accepts = (command, kind) => kind === 'cooldown' || kind === 'generic' ||
    !!COMMANDS[command]?.expects.includes(kind);

  // ---- Reading replies ----
  const num = Number;
  const RELIC = "([A-Z][A-Z' ]*[A-Z])";
  const splitItems = (s) => String(s || '').split(/(?=\p{Extended_Pictographic})/u).map((x) => x.trim()).filter(Boolean)
    .map((piece) => {
      const m = piece.match(/^(\p{Extended_Pictographic}️?)\s*(.*)$/u);
      if (!m || !m[2]) return null;
      return /^\d+$/.test(m[2]) ? { icon: m[1], count: num(m[2]) } : { icon: m[1], name: m[2] };
    }).filter(Boolean);

  // Ordered: the first rule that matches wins. Each returns the fields the cards need.
  const RULES = [
    ['levelup', /🎉\s*(.+?) leveled up to Lv\.(\d+)!/, (m) => ({ actor: m[1], plain: true, level: num(m[2]) })],
    ['cooldown', /⏳\s*@(\w+)\s+(.+?)\s*(?:—\s*wait\s+(\d+)s|\((\d+)s left\))/,
      (m) => ({ actor: m[1], what: m[2], seconds: num(m[3] ?? m[4]) })],
    ['counterblast', /RELIC COUNTER-BLAST!\s*@(\w+)'s\s+(.+?)\s+hit\s+@(\w+)\s+on attempt #(\d+)\D+?HALF \((\d+)%\)(?:.*?Jail at (\d+) attempts)?/,
      (m) => ({ actor: m[3], owner: m[1], relic: m[2], attempt: num(m[4]), percent: num(m[5]), jailAt: m[6] ? num(m[6]) : null })],
    ['finisher', new RegExp(`${RELIC}\\s+FINISHER!!\\s*@(\\w+) slew (.+?) for (\\d+) dmg!(?:\\s*Loot:\\s*(.*))?$`),
      (m) => {
        const tail = m[5] || '';
        const stolen = tail.match(/\[RELIC STOLEN\]\s*@(\w+) snatched the 1-of-1 (.+?) from @(\w+)(?: \(boss (.+?)\))?!/);
        const lvl = tail.match(/LVL UP!\s*@(\w+) hit Lv\.(\d+)/);
        return { actor: m[2], relic: m[1], boss: m[3], dmg: num(m[4]), coins: num(tail.match(/\+🪙(\d+)/)?.[1] ?? 0) || null,
          stolen: stolen && { relic: stolen[2], from: stolen[3] }, lvlup: lvl && { actor: lvl[1], level: num(lvl[2]) } };
      }],
    ['ko', new RegExp(`${RELIC}\\W*KO!!\\s*@(\\w+) dropped @(\\w+) for (\\d+) dmg & took 🪙(\\d+)(?:\\s*\\(@\\w+ respawned at (\\d+) HP\\))?`),
      (m) => ({ actor: m[2], relic: m[1], target: m[3], dmg: num(m[4]), took: num(m[5]), respawn: m[6] ? num(m[6]) : null })],
    ['relichit', new RegExp(`${RELIC}!!\\s*@(\\w+) hit @(\\w+) for (\\d+) dmg!\\s*\\(@\\w+ at (\\d+)\\/(\\d+) HP\\)`),
      (m) => ({ actor: m[2], relic: m[1], target: m[3], dmg: num(m[4]), targetHp: num(m[5]), targetMax: num(m[6]) })],
    ['relicfail', /@(\w+) doesn't hold the 1-of-1 (.+?) \(held by @(\w+)\)/,
      (m) => ({ actor: m[1], relic: m[2], holder: m[3] })],
    ['skill', new RegExp(`${RELIC}!\\s*@(\\w+) \\w+ (.+?) for (\\d+) dmg(?: \\(\\+(\\d+) HP\\))? \\(Boss: (\\d+)\\/(\\d+)\\)!(.*)$`),
      (m) => ({ actor: m[2], skill: m[1], boss: m[3], dmg: num(m[4]), heal: m[5] ? num(m[5]) : null,
        bossHp: num(m[6]), bossMax: num(m[7]), enraged: /ENRAGED/.test(m[8]) })],
    ['bossmiss', /MISS!\s*@(\w+)'s attack missed (.+?)—\s*BOSS COUNTERED for -(\d+) HP \((\d+)\/(\d+)\)(?: & -(\d+) ATK \(ATK:(\d+)\))?/,
      (m) => ({ actor: m[1], boss: m[2], hpLoss: num(m[3]), hp: num(m[4]), hpMax: num(m[5]), atkLoss: m[6] ? num(m[6]) : null, atk: m[7] ? num(m[7]) : null })],
    ['boss', /@(\w+) hit (.+?) for (\d+) dmg \(Boss: (\d+)\/(\d+)\)(?: & took -(\d+) HP \((\d+)\/(\d+)\))?/,
      (m) => ({ actor: m[1], boss: m[2], dmg: num(m[3]), bossHp: num(m[4]), bossMax: num(m[5]),
        hpLoss: m[6] ? num(m[6]) : null, hp: m[7] ? num(m[7]) : null, hpMax: m[8] ? num(m[8]) : null })],
    ['hunt', /@(\w+) beat (.+?) \(-(\d+) HP, (\d+)\/(\d+)\) -> (.*)$/,
      (m) => ({ actor: m[1], monster: m[2], hpLoss: num(m[3]), hp: num(m[4]), hpMax: num(m[5]),
        coins: m[6].match(/\+🪙(\d+)/)?.[1] != null ? num(m[6].match(/\+🪙(\d+)/)[1]) : null,
        xp: m[6].match(/\+(\d+)\s*XP/)?.[1] != null ? num(m[6].match(/\+(\d+)\s*XP/)[1]) : null,
        potions: m[6].match(/\+🧪(\d+)/)?.[1] != null ? num(m[6].match(/\+🧪(\d+)/)[1]) : null })],
    ['buy', /@(\w+) bought (\d+)x (.+?) \((.*?)\) for 🪙(\d+)! \(🪙(\d+) left\)/,
      (m, text) => ({ actor: m[1], icon: text.match(/^\s*(\S+)\s/)?.[1] || '🛒', qty: num(m[2]), item: m[3], effect: m[4], cost: num(m[5]), left: num(m[6]) })],
    ['heal', /@(\w+) used (\d+)x Potion\(s\) and healed \+(\d+) HP \((\d+)\/(\d+), 🧪(\d+) left\)/,
      (m) => ({ actor: m[1], used: num(m[2]), healed: num(m[3]), hp: num(m[4]), hpMax: num(m[5]), left: num(m[6]) })],
    ['bank', /@(\w+) (deposited|withdrew) 🪙(\d+).*?Wallet: 🪙(\d+).*?Vault: 🪙(\d+)/,
      (m) => ({ actor: m[1], verb: m[2], amount: num(m[3]), wallet: num(m[4]), vault: num(m[5]) })],
    ['bankfail', /@(\w+) has no (\w+) to (deposit|withdraw)/, (m) => ({ actor: m[1], what: m[2], verb: m[3] })],
    ['vault', /@(\w+)'s Vault:\s*(.*?)\s+—/, (m) => ({ actor: m[1], items: m[2].split('|').map((s) => s.trim()).flatMap(splitItems) })],
    ['stats', /@(\w+) \[(.+?) Lv\.(\d+)\] HP:(\d+)\/(\d+) ATK:(\d+) DEF:(\d+) ARM:(\d+) 🪙(\d+) 🧪(\d+)(?:\s*\|\s*Bag:\[(.*?)\])?(?:\s*\|\s*Vault:\[(.*?)\])?\s*(?:\((\d+)W\/(\d+)L\s*(.*?)\))?/,
      (m) => ({ actor: m[1], cls: m[2], level: num(m[3]), hp: num(m[4]), hpMax: num(m[5]), atk: num(m[6]), def: num(m[7]), arm: num(m[8]),
        coins: num(m[9]), potions: num(m[10]), bag: splitItems(m[11]), vault: splitItems(m[12]),
        wins: m[13] ? num(m[13]) : null, losses: m[14] ? num(m[14]) : null, relics: splitItems(m[15]) })],
    ['rob', /WALLET WIPED!\s*@(\w+) mugged @(\w+) and took their WALLET \(🪙(\d+)\)!(?:\s*\(Wallet: 🪙(\d+)\))?/,
      (m) => ({ actor: m[1], victim: m[2], amount: num(m[3]), wallet: m[4] ? num(m[4]) : null })],
    ['robfail', /@(\w+) needs (\d+)🪙\+ to be worth robbing/, (m) => ({ actor: null, target: m[1], needs: num(m[2]) })],
  ];

  function classify(text) {
    const t = String(text ?? '').replace(/\s+/g, ' ').trim();
    for (const [kind, re, read] of RULES) {
      const m = t.match(re);
      if (m) return { kind, raw: t, ...read(m, t) };
    }
    return { kind: 'generic', raw: t, actor: t.match(/@(\w+)/)?.[1] ?? null };
  }

  // ---- What we have learned about each in-game character (real values from the bot's own replies) ----
  const profiles = new Map();
  const profileOf = (name) => (name ? profiles.get(String(name).toLowerCase()) : undefined);
  function learn(p) {
    const put = (name, values) => {
      if (!name) return;
      const key = String(name).toLowerCase();
      let o = profiles.get(key);
      if (!o) {
        o = {};
        profiles.set(key, o);
        if (profiles.size > 200) profiles.delete(profiles.keys().next().value);   // bounded
      }
      for (const [k, v] of Object.entries(values)) if (v != null) o[k] = v;
    };
    switch (p.kind) {
      case 'stats': put(p.actor, { cls: p.cls, level: p.level, hp: p.hp, hpMax: p.hpMax, atk: p.atk, def: p.def, arm: p.arm }); break;
      case 'hunt': case 'boss': case 'bossmiss': case 'heal': put(p.actor, { hp: p.hp, hpMax: p.hpMax }); break;
      case 'levelup': put(p.actor, { level: p.level }); break;
      case 'finisher': if (p.lvlup) put(p.lvlup.actor, { level: p.lvlup.level }); break;
    }
  }

  // ---- Drawing ----
  const fmt = (v) => Number(v).toLocaleString('en-US');
  const div = (cls, ...kids) => { const d = el('div', cls); d.append(...kids.filter(Boolean)); return d; };
  // Text goes through ctx.rich so the bot's 🪙 / 🧪 / 🔥 … show as icons.
  const t = (tag, cls, text) => { const n = el(tag, cls); n.append(ctx.rich(text)); return n; };
  const chip = (text, cls = '') => t('span', cls ? `dnd-chip ${cls}` : 'dnd-chip', text);
  const chips = (...items) => div('dnd-chips', ...items.filter(Boolean).map((c) => (typeof c === 'string' ? chip(c) : chip(c[0], c[1]))));
  const lead = (text, cls = '') => t('div', cls ? `dnd-lead ${cls}` : 'dnd-lead', text);
  const note = (text, cls = '') => t('div', cls ? `dnd-note ${cls}` : 'dnd-note', text);
  const stamp = (text, cls) => el('span', `dnd-stamp ${cls}`, text);
  const ribbon = (text, cls = '') => t('div', cls ? `dnd-ribbon ${cls}` : 'dnd-ribbon', text);
  const big = (value, label, cls = '') => div(cls ? `dnd-big ${cls}` : 'dnd-big', t('b', '', value), el('small', '', label));
  const pill = (icon, items) => items.filter((i) => i.count != null).map((i) => `${i.icon} ${fmt(i.count)}`);

  function bar(label, cur, max, kind = 'hp') {
    const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 0;
    const wrap = el('div', `dnd-bar ${kind}${kind === 'hp' && pct < 35 ? ' low' : ''}`);
    const fill = el('i');
    fill.style.width = `${pct}%`;
    const track = el('span', 'dnd-track');
    track.append(fill);
    wrap.append(el('small', '', label), track, el('b', '', `${fmt(cur)}/${fmt(max)}`));
    return wrap;
  }
  const stat = (label, value) => div('dnd-stat', el('small', '', label), el('b', '', fmt(value)));
  const relicTitle = (p) => ({ title: 'Relic', sub: `${p.relic} · legendary`, tone: 'relic' });

  const VIEWS = {
    hunt: (p) => ({ title: 'Hunt', sub: 'Survival · WIS check', tone: 'loot', nodes: [
      stamp('VICTORY', 'hit'), lead(p.monster),
      chips(p.coins != null && `+🪙${fmt(p.coins)}`, p.xp != null && `+${fmt(p.xp)} XP`, p.potions != null && `+🧪${p.potions}`, `−${p.hpLoss} HP`),
      bar('HP', p.hp, p.hpMax)] }),

    boss: (p) => ({ title: 'Boss Raid', sub: 'Melee attack · STR', tone: 'combat', nodes: [
      stamp('HIT', 'hit'), lead(p.boss), big(`−${fmt(p.dmg)}`, 'damage', 'hit'),
      bar('Boss', p.bossHp, p.bossMax, 'boss'),
      p.hp != null && bar('HP', p.hp, p.hpMax)] }),

    bossmiss: (p) => ({ title: 'Boss Raid', sub: 'Melee attack · STR', tone: 'combat', nodes: [
      stamp('MISS', 'miss'), lead(p.boss), note('The boss counters!'),
      chips(`−${p.hpLoss} HP`, p.atkLoss != null && `−${p.atkLoss} ATK → ${p.atk}`),
      bar('HP', p.hp, p.hpMax)] }),

    skill: (p) => ({ title: 'Class Skill', sub: p.skill, tone: 'combat', nodes: [
      p.enraged && ribbon('🔥 ENRAGED — hits harder & dodges more', 'warn'),
      lead(p.boss), big(`−${fmt(p.dmg)}`, 'damage', 'hit'),
      p.heal != null && chips(`+${p.heal} HP`),
      bar('Boss', p.bossHp, p.bossMax, 'boss')] }),

    finisher: (p) => ({ ...relicTitle(p), nodes: [
      ribbon('FINISHER', 'gold'), lead(`Slew ${p.boss}`), big(`−${fmt(p.dmg)}`, 'damage', 'hit'),
      chips(p.coins != null && `+🪙${fmt(p.coins)} loot`),
      p.stolen && ribbon(`🔫 RELIC STOLEN — ${p.stolen.relic} from @${p.stolen.from}`, 'relic'),
      p.lvlup && ribbon(`🌟 LEVEL UP — Lv ${p.lvlup.level}`, 'gold')] }),

    ko: (p) => ({ ...relicTitle(p), nodes: [
      ribbon('KNOCKOUT', 'danger'), lead(`@${p.target} goes down`), big(`−${fmt(p.dmg)}`, 'damage', 'hit'),
      chips(p.took ? `took 🪙${fmt(p.took)}` : 'took 🪙0', p.respawn != null && `respawns at ${p.respawn} HP`)] }),

    relichit: (p) => ({ ...relicTitle(p), nodes: [
      lead(`@${p.target} is struck`), big(`−${fmt(p.dmg)}`, 'damage', 'hit'), bar('HP', p.targetHp, p.targetMax)] }),

    relicfail: (p) => ({ title: 'Relic', sub: `${p.relic} · 1-of-1`, tone: 'relic', nodes: [
      stamp('NO RELIC', 'miss'), note(`Not held by @${p.actor}`), chips(`held by @${p.holder}`)] }),

    cooldown: (p) => ({ title: 'Cooldown', sub: p.what, tone: 'warn', nodes: [
      big(`${p.seconds}s`, 'until ready', 'warn'), cooldownBar(p.seconds)] }),

    buy: (p) => ({ title: 'Merchant', sub: 'Armory', tone: 'loot', nodes: [
      lead(`${p.icon} ${p.qty}× ${p.item}`), note(p.effect), chips(`−🪙${fmt(p.cost)}`, `🪙${fmt(p.left)} left`)] }),

    heal: (p) => ({ title: 'Healing', sub: 'Medicine · WIS check', tone: 'heal', nodes: [
      big(`+${fmt(p.healed)}`, 'HP restored', 'heal'), bar('HP', p.hp, p.hpMax), chips(`🧪 ×${p.used} used`, `🧪 ${p.left} left`)] }),

    bank: (p) => ({ title: 'Vault', sub: p.verb === 'deposited' ? 'Deposit' : 'Withdraw', tone: 'bank', nodes: [
      big(`🪙${fmt(p.amount)}`, p.verb, 'bank'), chips(`Wallet 🪙${fmt(p.wallet)}`, `Vault 🪙${fmt(p.vault)}`)] }),

    bankfail: (p) => ({ title: 'Vault', sub: p.verb === 'deposit' ? 'Deposit' : 'Withdraw', tone: 'bank', nodes: [
      stamp('EMPTY', 'miss'), note(`No ${p.what} to ${p.verb}`)] }),

    vault: (p) => ({ title: 'Vault', sub: 'Inventory', tone: 'bank', nodes: [
      chips(...p.items.map((i) => (i.count != null ? `${i.icon} ${fmt(i.count)}` : [`${i.icon} ${i.name}`, 'relic'])))] }),

    counterblast: (p) => ({ title: 'Vault Heist', sub: 'Thievery · DEX check', tone: 'warn', nodes: [
      ribbon('⚡ RELIC COUNTER-BLAST', 'danger'), note(`@${p.owner}'s ${p.relic} struck @${p.actor}`),
      big(`−${p.percent}%`, 'of wallet, vault & inventory', 'hit'),
      chips(`attempt ${p.attempt}${p.jailAt ? ` of ${p.jailAt}` : ''}`, p.jailAt && `jail at ${p.jailAt}`)] }),

    stats: (p) => ({ title: 'Character Sheet', sub: `${p.cls} · Lv ${p.level}`, tone: 'sheet', nodes: [
      bar('HP', p.hp, p.hpMax),
      div('dnd-stats', stat('ATK', p.atk), stat('DEF', p.def), stat('ARM', p.arm)),
      chips(`🪙 ${fmt(p.coins)}`, `🧪 ${fmt(p.potions)}`, p.wins != null && `${p.wins}W / ${p.losses}L`),
      p.bag.length > 0 && note('Bag', 'label'), p.bag.length > 0 && chips(...pill('', p.bag)),
      p.vault.length > 0 && note('Vault', 'label'),
      p.vault.length > 0 && chips(...p.vault.map((i) => (i.count != null ? `${i.icon} ${fmt(i.count)}` : [`${i.icon} ${i.name}`, 'relic']))),
      p.relics.length > 0 && note('Relics', 'label'),
      p.relics.length > 0 && chips(...p.relics.map((i) => [`${i.icon} ${i.name ?? ''}`.trim(), 'relic']))] }),

    rob: (p) => ({ title: 'Heist', sub: 'Thievery check', tone: 'warn', nodes: [
      ribbon('WALLET WIPED', 'danger'), note(`@${p.actor} mugged @${p.victim}`), big(`🪙${fmt(p.amount)}`, 'taken', 'bank'),
      p.wallet != null && chips(`Wallet 🪙${fmt(p.wallet)}`)] }),

    robfail: (p) => ({ title: 'Heist', sub: 'Thievery check', tone: 'warn', nodes: [
      stamp('NOT WORTH IT', 'miss'), note(`@${p.target} needs 🪙${p.needs}+ to be worth robbing`)] }),

    levelup: (p) => ({ title: 'Level Up', sub: 'Ding!', tone: 'sheet', nodes: [
      ribbon('🎉 LEVEL UP', 'gold'), big(`Lv ${p.level}`, p.actor, 'gold')] }),

    generic: (p) => ({ title: 'The Bot Speaks', sub: 'Game master', tone: 'loot', nodes: [note(p.raw)] }),
  };

  // A drain bar that runs for the cooldown's length (no animation if the person prefers reduced motion).
  function cooldownBar(seconds) {
    const track = el('span', 'dnd-track');
    const fill = el('i', 'drain');
    fill.style.animationDuration = `${Math.max(1, seconds)}s`;
    track.append(fill);
    return div('dnd-bar cooldown', track);
  }

  function waiting(action) {
    const meta = COMMANDS[action.command] || { title: 'Action', sub: '', tone: 'loot' };
    return { title: meta.title, sub: meta.sub, tone: meta.tone, nodes: [
      note(`${ctx.F().gamePrefix || '?'}${action.command}${action.arg ? ` ${action.arg}` : ''}`, 'cmd'), note('The dice are rolling…', 'waiting')] };
  }

  // Everything chat.js needs to (re)draw one card.
  function view(action) {
    const p = action.parsed;
    const body = p ? VIEWS[p.kind](p) : waiting(action);
    const actor = p?.actor ?? null;
    const profile = profileOf(actor);
    const hero = div('dnd-hero');
    hero.append(el('span', 'dnd-name', actor ? (p.plain ? actor : `@${actor}`) : action.name));
    if (profile?.cls) hero.append(el('span', 'dnd-class', profile.cls));
    if (profile?.level != null) hero.append(el('span', 'dnd-level', `Lv ${profile.level}`));
    if (actor && action.command && actor.toLowerCase() !== String(action.name).toLowerCase()) {
      hero.append(el('span', 'dnd-via', `via ${action.name}`));
    }
    return { ...body, hero, lifetime: p && (p.kind === 'stats' || p.kind === 'vault') ? 12000 : null };
  }

  ctx.game = { commandOf, classify, accepts, learn, view, profiles };
  ctx.onCleanup(() => profiles.clear());
})();
