// chat.js — message bubbles, avatars, Imgur previews, game cards and join/exit cards.
// What the game bot's lines mean and how a card looks is in game.js; this file is the plumbing.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, el, node } = ctx;
  const N = ctx.native;

  const MESSAGE_LIFETIME = 5000;
  const CARD_LIFETIME = 7000;
  const ROOM_LIFETIME = 7000;
  const ROOM_COALESCE_MS = 2500;  // joins/leaves this close together share one card
  const ROOM_DEDUPE_MS = 4000;    // the same event arriving as a frame and as a system line shows once
  const FADE_MS = 350;
  const MAX_ROWS = 120;
  const MAX_CARDS = 50;
  const MAX_PENDING = 100;

  const pending = [];     // messages that arrive before the UI exists
  const pendingYoutube = [];
  const rpgCards = [];    // open actions, oldest first, awaiting a reply from the game bot
  const expiry = new Map(); // node -> {at, removeAt, onExpire}; one sweeper replaces a timer per item
  let seq = 0, rpgSeq = 0;
  let lastYoutubeAdd = '';
  let lastYoutubeAddAt = 0;
  ctx.expiry = expiry;

  const EMOJI_START = /^[\p{Emoji_Presentation}\p{Extended_Pictographic}\p{Regional_Indicator}]/u;
  const isGameBot = (m) => {
    const sender = m.handle != null ? users.get(String(m.handle)) : null;
    const f = ctx.F();
    const configured = Array.isArray(f.gameMasters) && f.gameMasters.length
      ? f.gameMasters
      : ['cocaine_model'];
    const names = configured.map((v) => String(v).toLowerCase());
    return [sender?.username, sender?.nick, m.username, m.nick, m.handle]
      .some((v) => v != null && names.includes(String(v).toLowerCase()));
  };

  // ---- Filtering (filters.js decides; this just applies it) ----
  // Returns the (possibly modified) frame to show, or null to hide it.
  function filter(m, who) {
    const f = ctx.F();
    const lc = (x) => String(x).toLowerCase();
    const text = String(m.text ?? '');
    const gamePrefix = String(f.gamePrefix || '?');
    if ((f.hideTypes || []).includes(m.stumble)) return null;
    if (f.hideQuestionMarkMessages && text.trimStart().startsWith(gamePrefix) && !ctx.game.commandOf(text)) return null;
    if (f.hideGameMasterEmojiMessages && EMOJI_START.test(text) && isGameBot(m)) return null;
    const names = [who, m.handle].filter((x) => x != null).map(lc);
    if ((f.blockUsers || []).some((b) => names.includes(lc(b)))) return null;
    if (f.onlyUsers && !f.onlyUsers.some((b) => names.includes(lc(b)))) return null;
    const t = lc(text);
    if ((f.textExcludes || []).some((x) => t.includes(lc(x)))) return null;
    if (f.textIncludes && !f.textIncludes.some((x) => t.includes(lc(x)))) return null;
    return (f.custom ? f.custom(m, who) : m) || null;
  }

  // ---- Fade-out sweeper: items are scheduled here instead of owning two timers each ----
  function scheduleExpiry(item, lifetime, onExpire) {
    item.classList.remove('expiring');
    expiry.set(item, { at: Date.now() + lifetime, removeAt: 0, onExpire });
  }
  ctx.sweepExpiry = (now) => {
    for (const [item, e] of expiry) {
      if (!item.isConnected) { expiry.delete(item); continue; }
      if (!e.removeAt && now >= e.at) {
        item.classList.add('expiring');
        e.removeAt = now + FADE_MS;
        e.onExpire?.();
      } else if (e.removeAt && now >= e.removeAt) {
        item.remove();
        expiry.delete(item);
      }
    }
  };
  const drop = (item) => {
    const e = expiry.get(item);
    expiry.delete(item);
    item.remove();
    e?.onExpire?.();
  };

  // ---- Avatars ----
  ctx.createAvatar = (name, user, cls = 'msg-avatar') => {
    const avatar = el('span', cls);
    avatar.append(el('span', `${cls}-fallback`, name.trim().charAt(0).toUpperCase() || '?'));
    const value = user?.avatar;
    const username = typeof user?.username === 'string' ? user.username.trim() : '';
    const raw = typeof value === 'string' && value.trim() ? value.trim()
      : username ? `/profile/${encodeURIComponent(username)}/cached/small_avatar.webp` : null;
    if (!raw) return avatar;
    try {
      const url = new URL(raw, location.origin);
      if (url.protocol === 'https:' && !url.username && !url.password) {
        const image = el('img');
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        image.onload = () => avatar.classList.add('has-image');
        image.onerror = () => image.remove();
        avatar.append(image);
        image.src = url.href;
      }
    } catch { /* invalid avatar URLs use the initials fallback */ }
    return avatar;
  };

  // ---- Messages ----
  function imgurThumbnails(text) {
    const found = [];
    const pattern = /(?:^|[^a-z0-9_@.-])((?:https?:\/\/)?(?:(?:www|i)\.)?imgur\.com\/[^\s<>"']+)/gi;
    for (const match of String(text ?? '').matchAll(pattern)) {
      const link = match[1].replace(/[.,!?;:)\]}]+$/, '');
      let url;
      try { url = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`); } catch { continue; }
      if (!['imgur.com', 'www.imgur.com', 'i.imgur.com'].includes(url.hostname.toLowerCase())) continue;
      const image = url.pathname.match(/^\/([a-z0-9]{5,12})(?:\.(jpg|jpeg|png|gif|webp|avif))?\/?$/i);
      if (!image) continue;
      const [, id, extension = 'jpg'] = image;
      found.push({ href: url.href, src: `https://i.imgur.com/${id}t.${extension}` });
      if (found.length === 3) break;
    }
    return found;
  }

  function addMessage(userId, name, text, lifetime = MESSAGE_LIFETIME) {
    const ui = ctx.ui;
    if (!ui) {
      pending.push([userId, name, text, lifetime]);
      if (pending.length > MAX_PENDING) pending.shift();
      return;
    }
    const system = userId === 'system';
    const row = node('div', system ? 'msg system' : 'msg', `msg:${++seq}`, userId);
    const body = el('div', 'msg-body');
    const nameElement = el('b', 'msg-name', name);
    const textElement = el('div', 'msg-text', text);
    body.append(nameElement, textElement);

    if (!system) {
      const member = N.member(userId);
      const nameBackground = N.color(member, 'namebackgroundcolor');
      const background = N.color(member, 'backgroundcolor');
      const messageText = N.color(member, 'messagetextcolor');
      nameElement.style.backgroundColor = background;
      nameElement.style.color = messageText;
      textElement.style.backgroundColor = nameBackground;
      textElement.style.color = messageText;
    }

    const thumbnails = imgurThumbnails(text);
    if (thumbnails.length) {
      const previews = el('div', 'msg-thumbnails');
      for (const t of thumbnails) {
        const link = el('a', 'msg-thumbnail-link');
        link.href = t.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const image = el('img', 'msg-thumbnail');
        image.alt = 'Imgur image preview';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.referrerPolicy = 'no-referrer';
        image.src = t.src;
        link.append(image);
        previews.append(link);
      }
      body.append(previews);
    }
    if (system) row.append(body);
    else {
      const avatar = ctx.createAvatar(name, users.get(String(userId)));
      const member = N.member(userId);
      avatar.style.border = `2px solid ${N.color(member, 'backgroundcolor') || N.color(member, 'namebackgroundcolor') || '#2b3246'}`;
      row.append(avatar, body);
    }

    const stick = Math.abs(ui.log.scrollTop) < 40;
    ui.log.prepend(row);
    while (ui.log.childElementCount > MAX_ROWS) drop(ui.log.lastElementChild);
    if (stick) ui.log.scrollTop = 0;
    scheduleExpiry(row, lifetime);
  }

  // ---- Placing items in the log ----
  function place(item, lifetime, onExpire) {
    const log = ctx.ui.log;
    if (!item.isConnected) {
      const stick = Math.abs(log.scrollTop) < 40;
      log.prepend(item);
      while (log.childElementCount > MAX_ROWS) drop(log.lastElementChild);
      if (stick) log.scrollTop = 0;
    }
    scheduleExpiry(item, lifetime, onExpire);
  }

  // ---- Game cards ----
  function d20Icon() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    for (const points of ['12,1.5 21.5,7 21.5,17 12,22.5 2.5,17 2.5,7', '12,6.5 17,15.5 7,15.5']) {
      const shape = document.createElementNS(NS, 'polygon');
      shape.setAttribute('points', points);
      svg.append(shape);
    }
    return svg;
  }

  // The frame is built once; only its text and body are redrawn when the bot answers (no flicker).
  function buildCard(action) {
    const card = node('section', 'rpg-card', `rpg:${action.id}`, action.userId);
    const die = el('span', 'dnd-die rolling');
    die.append(d20Icon());
    const title = el('b'), sub = el('small');
    const heading = el('div', 'dnd-title');
    heading.append(title, sub);
    const head = el('header', 'dnd-head');
    head.append(die, heading);
    const hero = el('div', 'dnd-hero');
    const body = el('div', 'dnd-body');
    card.append(head, hero, body);
    action.refs = { card, die, title, sub, hero, body };
  }

  function drawCard(action) {
    const r = action.refs, v = ctx.game.view(action);
    r.card.dataset.action = action.command || '';
    r.card.dataset.kind = action.parsed?.kind || 'waiting';
    r.card.dataset.tone = v.tone;
    r.card.title = action.raw || '';                  // hover shows the bot's exact words
    r.die.classList.toggle('rolling', !action.parsed);
    r.title.textContent = v.title;
    r.sub.textContent = v.sub;
    r.hero.replaceWith(v.hero);
    r.hero = v.hero;
    r.body.replaceChildren(...v.nodes.filter(Boolean));
    return v;
  }

  function mountCard(action) {
    if (!ctx.ui) return;
    if (!action.refs) buildCard(action);
    const v = drawCard(action);
    place(action.refs.card, v.lifetime ?? CARD_LIFETIME, () => {
      const i = rpgCards.indexOf(action);
      if (i !== -1) rpgCards.splice(i, 1);            // replies after expiry no longer match this card
    });
  }

  function pushCard(action) {
    rpgCards.push(action);
    while (rpgCards.length > MAX_CARDS) {
      const old = rpgCards.shift();
      if (old.refs) drop(old.refs.card);
    }
    mountCard(action);
  }

  function addCommandCard({ command, arg }, userId, name) {
    if (!ctx.gameNotifications) return;
    pushCard({ id: ++rpgSeq, command, arg, userId, name, parsed: null, raw: null, refs: null });
  }

  // The bot answers in the order commands were sent, so the oldest card that expects this kind of reply gets it.
  // A reply nobody is waiting for (a late answer, a level-up announcement) becomes a card of its own.
  function onBotReply(text, handle, author) {
    if (!ctx.gameNotifications) return;
    const parsed = ctx.game.classify(text);
    ctx.game.learn(parsed);
    const waiting = rpgCards.find((a) => !a.parsed && ctx.game.accepts(a.command, parsed.kind));
    if (waiting) {
      waiting.parsed = parsed;
      waiting.raw = parsed.raw;
      mountCard(waiting);
    } else if (parsed.kind !== 'generic') {
      pushCard({ id: ++rpgSeq, command: null, arg: '', userId: handle != null ? String(handle) : 'bot', name: author,
        parsed, raw: parsed.raw, refs: null });
    }
  }

  // ---- Join / exit cards ----
  function mountYoutubeCard(m) {
    if (!ctx.ui) { pendingYoutube.push(m); return; }
    if (m.type === 'add') {
      const notification = String(m.text || '').trim();
      const title = String(m.title || notification.split(/\r?\n/).pop() || '').trim();
      const now = Date.now();
      if (title && title === lastYoutubeAdd && now - lastYoutubeAddAt < 2000) return;
      if (title) { lastYoutubeAdd = title; lastYoutubeAddAt = now; }
    }
    const play = m.type === 'play';
    const add = m.type === 'add';
    const id = String(m.id || '').trim();
    const title = play ? String(m.title || 'YouTube video').trim()
      : add ? String(m.text || m.title || 'YouTube track').trim()
      : String(m.text || 'Playback stopped').trim();
    const card = node('section', 'youtube-card', `youtube:${++seq}`);
    card.dataset.type = play ? 'play' : add ? 'add' : 'stop';
    const icon = el('span', 'youtube-icon');
    icon.append(ctx.icon(play ? 'play' : add ? 'plus' : 'stop'));
    const text = el('div', 'youtube-text');
    text.append(el('b', '', play ? 'YouTube' : add ? 'YouTube playlist' : 'YouTube stopped'), el('small', '', title));
    card.append(icon, text);
    if (play && id) {
      const link = el('a', 'youtube-link');
      link.append(ctx.icon('external'));
      link.title = 'Watch on YouTube';
      link.setAttribute('aria-label', 'Watch on YouTube');
      link.href = `https://youtube.com/watch?v=${encodeURIComponent(id)}`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      card.append(link);
    }
    place(card, CARD_LIFETIME);
  }

  function youtubeAddFromSystem(text) {
    const match = String(text ?? '').match(/^(.+?)(?:\s*\(([^)]*)\))?\s+has added YouTube track:\s*\n?\s*(.+)$/is);
    if (!match) return false;
    const name = match[1].trim();
    const handle = match[2] ? match[2].trim() : '';
    const title = match[3].trim();
    const notification = handle && handle !== name ? `${name} (${handle}) has added YouTube track:\n${title}` : `${name} has added YouTube track:\n${title}`;
    mountYoutubeCard({ type: 'add', text: notification });
    return true;
  }

  const ROOM_KINDS = {
    join:         { icon: 'log-in', one: 'enters the tavern',  many: 'enter the tavern' },
    quit:         { icon: 'log-out', one: 'leaves the party',   many: 'leave the party' },
    beacon:       { icon: 'flame', one: 'lights the beacon',  many: 'light the beacon' },
    'beacon-off': { icon: 'flame', one: 'snuffs the beacon',  many: 'snuff the beacon' },
  };
  const recentRoom = new Map();   // "kind:name" / "kind#handle" -> time, to show each event once
  let lastRoom = null, roomSeq = 0;

  const joinNames = (names) => names.length === 1 ? names[0]
    : names.length === 2 ? `${names[0]} and ${names[1]}`
    : names.length === 3 ? `${names[0]}, ${names[1]} and ${names[2]}`
    : `${names[0]}, ${names[1]} and ${names.length - 2} others`;

  function drawRoom(r, party) {
    const info = ROOM_KINDS[r.kind];
    r.icon.replaceChildren(ctx.icon(info.icon));
    r.who.textContent = joinNames(r.names);
    r.what.textContent = r.names.length === 1 ? info.one : info.many;
    r.party.hidden = party == null;
    if (party != null) r.party.replaceChildren(ctx.icon('users'), String(party));
  }

  function roomEvent(kind, name, handle) {
    if (!ctx.ui || ctx.F().hideRoomEvents || !ROOM_KINDS[kind]) return;
    const now = Date.now();
    const keys = [`${kind}:${String(name).toLowerCase()}`, handle != null ? `${kind}#${handle}` : null].filter(Boolean);
    if (keys.some((k) => now - (recentRoom.get(k) ?? -Infinity) < ROOM_DEDUPE_MS)) return;
    for (const k of keys) recentRoom.set(k, now);
    if (recentRoom.size > 60) for (const [k, t] of recentRoom) if (now - t > ROOM_DEDUPE_MS) recentRoom.delete(k);

    const party = kind === 'join' || kind === 'quit' ? users.size : null;
    const live = lastRoom && lastRoom.kind === kind && lastRoom.card.isConnected &&
      !lastRoom.card.classList.contains('expiring') && now - lastRoom.at < ROOM_COALESCE_MS;
    if (live) {                                       // a burst of joins/leaves becomes one card
      if (!lastRoom.names.includes(name)) lastRoom.names.push(name);
      lastRoom.at = now;
      drawRoom(lastRoom, party);
      place(lastRoom.card, ROOM_LIFETIME);
      return;
    }
    const card = node('section', 'room-card', `room:${++roomSeq}`);
    card.dataset.kind = kind;
    const icon = el('span', 'room-icon');
    const who = el('b'), what = el('small');
    const text = el('div', 'room-text');
    text.append(who, what);
    const partyChip = el('span', 'room-party');
    card.append(icon, text, partyChip);
    lastRoom = { kind, names: [name], at: now, card, icon, who, what, party: partyChip };
    drawRoom(lastRoom, party);
    place(card, ROOM_LIFETIME);
  }

  // The site also announces these as plain system lines ("NotSure (NotSure:729522) has left.").
  // Only the formats seen in your chat log are recognised; anything else stays an ordinary system line.
  const SYSTEM_ROOM_RULES = [
    [/^(.+?)\s*\(([^)]*)\)\s+has\s+(joined|left)\b/i, (m) => [m[3].toLowerCase() === 'left' ? 'quit' : 'join', m[1], m[2].split(':').pop()]],
    [/^(.+?)\s+started broadcasting\b/i, (m) => ['beacon', m[1], null]],
    [/^(.+?)\s+(?:stopped|ended) broadcasting\b/i, (m) => ['beacon-off', m[1], null]],
  ];
  function roomFromSystem(text) {
    const t = String(text ?? '').replace(/^\s*\[[^\]]*\]\s*/, '').trim();
    for (const [re, read] of SYSTEM_ROOM_RULES) {
      const m = t.match(re);
      if (m) { const [kind, name, id] = read(m); roomEvent(kind, name.trim(), id); return true; }
    }
    return false;
  }

  // ---- Events from socket.js ----
  ctx.subscribe('chat', (m) => {
    const isMsg = m.stumble === 'msg';
    const text = String(m.text ?? '');
    const who = isMsg ? ctx.nameOf(m.handle) : 'system';
    const gamePrefix = String(ctx.F().gamePrefix || '?');
    const countsForChatPoints = isMsg && m.handle != null &&
      !text.trimStart().startsWith(gamePrefix) &&
      (!isGameBot(m) || !EMOJI_START.test(text));
    if (!isMsg && (youtubeAddFromSystem(text) || roomFromSystem(text))) return;
    const command = isMsg ? ctx.game.commandOf(text) : null;
    if (isMsg && isGameBot(m) && EMOJI_START.test(text)) onBotReply(text, m.handle, who);
    const shown = filter(m, who);
    if (shown) {
      if (command) addCommandCard(command, m.handle != null ? String(m.handle) : 'unknown', who);
      else addMessage(isMsg ? String(m.handle) : 'system', who, shown.text);
    }
    if (countsForChatPoints) ctx.statsOf(m.handle, true).msgs++;
  });

  // A card for playback, stop, and playlist additions. The playlist itself lives in youtube.js.
  // The state replay on joining is not announced.
  ctx.subscribe('youtube', (m) => {
    if ((m.type === 'play' && !m.initial) || m.type === 'stop') mountYoutubeCard(m);
    if (m.type === 'add') {
      const track = m.track || m.item || m.video || m.entry || m.queueItem || m;
      const title = String(track.title || track.name || m.title || m.name || 'YouTube track').trim();
      const actorValue = m.actor || m.user || m.person || m.addedBy;
      const actorObject = actorValue && typeof actorValue === 'object' ? actorValue : {};
      const actor = String(typeof actorValue === 'string' ? actorValue
        : m.nick || m.username || actorObject.name || actorObject.nick || actorObject.username || '').trim();
      const handle = String(m.handle || actorObject.handle || '').trim();
      const notification = actor ? (handle && handle !== actor ? `${actor} (${handle}) has added YouTube track:\n${title}` : `${actor} has added YouTube track:\n${title}`)
        : title;
      mountYoutubeCard({ type: 'add', text: notification, title });
    }
  });
  ctx.subscribe('room', roomEvent);
  ctx.subscribe('reset', () => {
    for (const action of rpgCards.splice(0)) if (action.refs) drop(action.refs.card);
    recentRoom.clear();
    lastRoom = null;
  });
  ctx.subscribe('gameNotifications', (enabled) => {
    if (enabled) return;
    for (const action of rpgCards.splice(0)) if (action.refs) drop(action.refs.card);
  });

  // Called once the UI exists: show anything that arrived early.
  ctx.flushChat = () => {
    pending.splice(0).forEach((args) => addMessage(...args));
    pendingYoutube.splice(0).forEach(mountYoutubeCard);
    rpgCards.forEach(mountCard);
  };

  ctx.onCleanup(() => { expiry.clear(); pending.length = 0; rpgCards.length = 0; recentRoom.clear(); lastRoom = null; });
})();
