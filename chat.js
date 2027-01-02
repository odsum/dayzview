// chat.js — message bubbles, avatars, Imgur previews, game cards and join/exit cards.
// What the game bot's lines mean and how a card looks is in game.js; this file is the plumbing.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, el, node } = ctx;
  const N = ctx.native;

  const messageLifetime=()=>Math.max(5,Math.min(120,Number(ctx.store?.get?.('dayzview.chatSeconds','20'))||20))*1000;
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
  const recentYoutube = []; // bounded, cross-source notification dedupe
  ctx.expiry = expiry;

  // ---- Filtering (filters.js decides; this just applies it) ----
  // Returns the (possibly modified) frame to show, or null to hide it.
  function filter(m, who) {
    const f = ctx.F();
    const lc = (x) => String(x).toLowerCase();
    const text = String(m.text ?? '');
    if(m.stumble==='msg'&&String(m.handle)!==String(ctx.selfHandle)&&ctx.chatNameIgnored?.(m.handle,who))return null;
    const gamePrefix = String(f.gamePrefix || '?');
    if ((f.hideTypes || []).includes(m.stumble)) return null;
    if (f.hideQuestionMarkMessages && window.DZVCommandText.commandLike(text,gamePrefix)) return null;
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
    const raw = typeof value === 'string' && value.trim() && !/^[01]$/.test(value.trim()) ? value.trim()
      : username && value!==0 && value!=='0' && value!==false ? `/profile/${encodeURIComponent(username.toLowerCase())}/cached/small_avatar.webp` : null;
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
  function addMessage(userId, name, text, lifetime = messageLifetime()) {
    if(userId!=='system'&&String(userId)!==String(ctx.selfHandle)&&ctx.chatNameIgnored?.(userId,name))return;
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
      const member = {...users.get(String(userId)), ...N.member(userId)};
      const nameBackground = N.color(member, 'namebackgroundcolor');
      const background = N.color(member, 'backgroundcolor');
      const messageText = N.color(member, 'messagetextcolor');
      nameElement.style.backgroundColor = nameBackground;
      if(/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(background)) body.style.setProperty('--sender-tint',background);
      window.DZVChatLinks?.linkify?.(textElement);
      textElement.style.color = messageText;
    }

    const previews = window.DZVChatLinks?.links(text)??[];
    if (previews.length && !system) {
      const cards = el('div', 'msg-thumbnails');
      for (const preview of previews) {
        const link = el(preview.href?'a':'div', 'msg-thumbnail-link chat-link-card');
        if(preview.href){link.href = preview.href;link.target = '_blank';link.rel = 'noopener noreferrer';window.DZVChatLinks?.bindWindow?.(link);}
        link.title = preview.kind==='unverified' ? 'Unverified link: '+preview.href : preview.href;
        link.dataset.kind = preview.kind;
        if(preview.src){
          const image = el('img', 'msg-thumbnail');
          image.alt = preview.label;
          image.loading = 'lazy';
          image.decoding = 'async';
          image.referrerPolicy = 'no-referrer';
          image.onerror=()=>image.remove();
          image.src = preview.src;
          link.append(image);
        }
        const caption=el('span','chat-link-caption');
        caption.append(el('b','',preview.label),el('small','',preview.kind==='unverified'?(preview.href?'⚠ Unverified link':'⚠ Blocked link'):preview.host));
        link.append(caption);cards.append(link);
      }
      body.append(cards);
    }
    if (system) row.append(body);
    else {
      const avatar = ctx.createAvatar(name, users.get(String(userId)));
      const member = {...users.get(String(userId)), ...N.member(userId)};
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

  // ---- Game notifications ----
  // The frame is built once; only its text and body are redrawn when the answer arrives (no flicker).
  function buildCard(action) {
    const card = node('section', 'note-card', `rpg:${action.id}`, action.userId);
    const tile = el('span', 'note-tile');
    const title = el('b'), who = el('small');
    const heading = el('div', 'note-title');
    heading.append(title, who);
    const body = el('div', 'note-body');
    card.append(tile, heading, body);
    action.refs = { card, tile, title, who, body };
  }

  function drawCard(action) {
    const r = action.refs, v = ctx.game.view(action);
    r.card.dataset.kind = action.parsed ? v.label : 'waiting';
    r.card.dataset.tone = v.tone;
    r.tile.replaceChildren(window.DZVArt?.image(v.art, 'game-art', ctx.icon(v.icon)) ?? ctx.icon(v.icon));
    r.title.textContent = v.label;
    r.who.textContent = v.who ? `@${v.who}` : 'around town';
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

  const me = () => {
    const user = users.get(String(ctx.selfHandle));
    return String(user?.username || user?.nick || 'you');
  };
  const newCard = (fields) => ({ id: ++rpgSeq, command: null, arg: '', userId: String(ctx.selfHandle ?? 'game'),
    username: null, parsed: null, refs: null, ...fields });

  // Your command: a card that waits, then shows the server's answer.
  ctx.showCommand = ({ command, arg }) => {
    const action = newCard({ command, arg, username: me() });
    pushCard(action);
    return {
      answer(parsed) {
        action.parsed = parsed;
        if (!rpgCards.includes(action)) rpgCards.push(action);   // a slow answer still shows
        if (action.refs && !action.refs.card.isConnected) action.refs = null;
        mountCard(action);
      },
    };
  };

  // News that nobody here asked for.
  ctx.showNotice = (parsed) => pushCard(newCard({ parsed }));

  ctx.showRoomNotice = (parsed) => {
    if (!ctx.ui) return;
    const card = node('section', 'youtube-card room-notice-card', `room-notice:${++seq}`);
    card.dataset.type = 'room';
    card.dataset.ok = String(parsed.ok !== false);
    const icon = el('span', 'youtube-icon');
    icon.append(ctx.icon(parsed.ok === false ? 'ban' : 'bell'));
    const body = el('div', 'youtube-text');
    body.append(el('b', '', parsed.label || 'Room'));
    for (const row of parsed.rows ?? []) body.append(el('small', '', row));
    card.append(icon, body);
    place(card, CARD_LIFETIME);
  };

  // ---- YouTube playlist notifications ----
  const ytText = value => String(value ?? '').trim();
  const ytKey = value => ytText(value).toLowerCase();
  // Native room.js exposes notifications through sysmsg and youtube/stop.text.
  // Only parse server-authored YouTube messages, never ordinary user chat.
  function youtubeSystemAction(value, youtubeFrame=false, identity={}) {
    const line = ytText(value);
    let match = line.match(/^(.+?)\s+(?:has\s+)?(added|removed|deleted)\s+(?:(?:a|the|current|the current)\s+)?(?:YouTube\s+(?:(?:playlist|queue)\s+)?(?:track|video|song)(?:\s+(?:to|from)\s+(?:the\s+)?(?:YouTube\s+)?(?:playlist|queue))?|(?:track|video|song)\s+(?:to|from)\s+(?:the\s+)?YouTube\s+(?:playlist|queue))\s*(?::\s*|\n\s*|\.?$)([\s\S]*)$/i);
    if (!match) {
      // Some servers put the track title before "from the YouTube playlist".
      match = line.match(/^(.+?)\s+(?:has\s+)?(added|removed|deleted)\s+(.+?)\s+(?:to|from)\s+(?:the\s+)?YouTube\s+(?:playlist|queue)(?:[.!])?(?:\s*:\s*([\s\S]+))?$/is);
      if (match) match = [match[0],match[1],match[2],match[4] || match[3]];
    }
    if (!match) {
      // A few variants omit "track" or put it after the playlist label.
      const direct=line.match(/^(.+?)\s+(?:has\s+)?(added|removed|deleted)\s+(?:(?:a|the)\s+)?(?:YouTube(?:\s+(?:playlist|queue))?(?:\s+(?:track|video|song|item))?|(?:a\s+)?(?:track|video|song|item))\s+(?:to|from)\s+(?:the\s+)?((?:YouTube\s+)?(?:playlist|queue))\s*(?::\s*([\s\S]+)|\.?$)/i);
      if(direct && (youtubeFrame || /youtube/i.test(direct[0].split(':')[0])))match=[direct[0],direct[1],direct[2],direct[4]||''];
    }
    if (!match && youtubeFrame) {
      const contextual=line.match(/^(.+?)\s+(?:has\s+)?(removed|deleted)\s+(.+?)\s+from\s+(?:the\s+)?(?:playlist|queue)(?:[.!])?(?:\s*:\s*([\s\S]+))?$/is);
      if(contextual)match=[contextual[0],contextual[1],contextual[2],contextual[4]||contextual[3]];
    }
    if (!match) {
      const reverse=line.match(/^YouTube\s+(?:track|video|song)\s+(added|removed|deleted)\s+by\s+([^:\n]+)(?::\s*([\s\S]+))?$/i);
      if(reverse)match=[reverse[0],reverse[2],reverse[1],reverse[3]||''];
    }
    if (!match) return null;
    const actor = ytText(match[1]), hint = actor.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    let title = ytText(match[3]).replace(/^["“']|["”']$/g,'');
    if (/^(?:(?:a|the|current|the current)\s+)?(?:track|video|song|item)$/i.test(title)) title='';
    const action={ type: /^added$/i.test(match[2])?'add':'remove', name:ytText(hint?.[1] || actor),
      hint:ytText(hint?.[2]), title, source:'system' };
    action.actor=youtubeActor({...action,handle:identity.handle,username:identity.username});
    return action;
  }
  ctx.youtubeSystemAction = youtubeSystemAction;

  // Handles are authoritative; names are resolved only when unique in the
  // roster. Never mistake a removed track's original requester for the remover.
  function youtubeActor({handle, name, hint, username}={}) {
    const h=ytText(handle), n=ytText(name), u=ytText(username), detail=ytText(hint);
    if(/^you$/i.test(n)&&ctx.selfHandle!=null){
      const self=String(ctx.selfHandle),user=users.get(self);
      return {handle:self,name:ytText(user?.nick||user?.username||'You'),user:user||null};
    }
    let user = h ? users.get(h) : null, resolvedHandle=user?h:'';
    if(!user && detail){
      const parts=detail.split(':');
      const candidate=parts.at(-1);
      if(users.has(candidate)){user=users.get(candidate);resolvedHandle=candidate;}
    }
    if(!user){
      for(const value of [u,detail.includes(':')?detail.split(':')[0]:detail,n]){
        if(!value || /^guest$/i.test(value))continue;
        const key=ytKey(value);
        const matches=[...users].filter(([,entry])=>[entry.nick,entry.username].some(v=>ytKey(v)===key));
        if(matches.length===1){[resolvedHandle,user]=matches[0];break;}
      }
    }
    return { handle:resolvedHandle || h, name:ytText(user?.nick || user?.username || n || u), user:user || (u?{username:u}:null) };
  }

  function youtubeFrameAction(m) {
    const parsed = youtubeSystemAction(m.text,true,m);
    if(parsed){
      return {...parsed, source:'frame', queueid:ytText(m.queueid ?? m.queueId ?? (m.type==='remove'?m.id:''))};
    }
    if(m.type==='stop'){
      const stopped=ytText(m.text).match(/^(.+?)\s+(?:has\s+)?(?:stopped|ended)\s+(?:(?:the|current|the current)\s+)?YouTube(?:\s+(?:video|track|playback))?[.!]?$/i);
      const reverse=ytText(m.text).match(/^YouTube(?:\s+(?:video|track|playback))?\s+(?:was\s+)?stopped\s+by\s+(.+?)[.!]?$/i);
      const name=stopped?.[1] || reverse?.[1] || '';
      if(name || m.handle!=null || m.username || m.nick){
        const hint=name.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
        return {type:'stop',actor:youtubeActor({handle:m.handle,name:hint?.[1] || name || m.nick,hint:hint?.[2],username:m.username}),title:'Playback stopped',source:'frame'};
      }
      return null;
    }
    if(m.type!=='add' && m.type!=='remove')return null;
    const track = [m.track,m.item,m.video,m.entry,m.queueItem,m.trackInfo].find(v=>v && typeof v==='object') || m;
    const queueid=ytText(m.queueid ?? m.queueId ?? track.queueid ?? track.queueId ?? (m.type==='remove'?m.id:''));
    // chat.js is subscribed before youtube.js, so the old queue still contains
    // the metadata of a just-removed item. Use it for title only, not attribution.
    const cached = queueid ? [ctx.youtube?.current,...(ctx.youtube?.queue || [])].find(t=>t && ytText(t.queueid)===queueid) : null;
    const actorValue = m.actor ?? (m.type==='remove'?(m.removedBy ?? m.removedby ?? m.removed_by):(m.addedBy ?? m.addedby ?? m.added_by)) ?? m.user ?? m.person;
    const actorObject = actorValue && typeof actorValue==='object' ? actorValue : {};
    const actor=youtubeActor({
      handle:m.handle ?? m.actorHandle ?? actorObject.handle ?? (typeof actorValue==='string' && users.has(actorValue)?actorValue:null),
      name:typeof actorValue==='string' && !users.has(actorValue)?actorValue : m.nick || actorObject.nick || actorObject.name || (m.type==='add' ? track.nick : ''),
      username:actorObject.username || (m.type==='add' || track!==m || !m.thumbnail && !m.duration ? m.username : '') || (m.type==='add' ? track.username : ''),
    });
    return {type:m.type,actor,queueid,title:ytText(track.title || track.name || m.title || cached?.title || m.text),source:'frame'};
  }

  function drawYoutubeAction(record) {
    const {action,card}=record;
    const actor=action.actor;
    const iconName=action.type==='add'?'plus':action.type==='remove'?'x':'stop';
    const icon=el('span','youtube-actor-tile');
    if(actor?.name){
      icon.append(ctx.createAvatar(actor.name,actor.user,'youtube-avatar'));
      const badge=el('span','youtube-action-badge');
      badge.append(ctx.icon(iconName));icon.append(badge);
    }else{
      const generic=el('span','youtube-icon');generic.append(ctx.icon(iconName));icon.append(generic);
    }
    const body=el('div','youtube-text');
    const verb=action.type==='add'?'added a video':action.type==='remove'?'removed a video':'stopped YouTube';
    body.append(el('b','',actor?.name?`${actor.name} ${verb}`:action.type==='add'?'Added to YouTube playlist':action.type==='remove'?'Removed from YouTube playlist':'YouTube stopped'));
    body.append(el('small','',action.title || (action.type==='stop'?'Playback stopped':'YouTube track')));
    card.replaceChildren(icon,body);
    if(actor?.handle)card.dataset.user=actor.handle;
  }

  function mountYoutubeCard(action) {
    if(!ctx.ui){pendingYoutube.push(action);if(pendingYoutube.length>MAX_PENDING)pendingYoutube.shift();return;}
    const now=Date.now();
    while(recentYoutube.length && now-recentYoutube[0].at>2500)recentYoutube.shift();
    // Same event may arrive as a structured frame AND a system message.
    // Merge only matching cross-source events or identical queue IDs, never
    // swallow two distinct requests just because their song titles match.
    const matches=recentYoutube.filter(r=>{
      const a=r.action;
      if(a.type!==action.type)return false;
      if(a.queueid && action.queueid && a.queueid!==action.queueid)return false;
      if(a.actor?.name && action.actor?.name && ytKey(a.actor.name)!==ytKey(action.actor.name) &&
        !(a.actor.handle && action.actor.handle && a.actor.handle===action.actor.handle))return false;
      if(a.queueid && a.queueid===action.queueid)return true;
      if(r.sources.has(action.source))return false;
      return a.title && action.title ? ytKey(a.title)===ytKey(action.title) : true;
    });
    const record=matches.length===1?matches[0]:null;
    if(record && record.card.isConnected){
      const a=record.action;
      a.title=a.title||action.title;
      a.queueid=a.queueid||action.queueid;
      // A named system confirmation can upgrade an anonymous frame.
      if(action.actor?.name && (!a.actor?.name || (!a.actor.user && action.actor.user)))a.actor=action.actor;
      record.sources.add(action.source);
      drawYoutubeAction(record);
      return;
    }
    const card=node('section','youtube-card',`youtube:${++seq}`);
    card.dataset.type=action.type;
    const entry={action,card,at:now,sources:new Set([action.source])};
    drawYoutubeAction(entry);place(card,CARD_LIFETIME);
    if(action.type==='add'||action.type==='remove'){recentYoutube.push(entry);if(recentYoutube.length>MAX_CARDS)recentYoutube.shift();}
  }

  function youtubeFromSystem(m) {
    const parsed=youtubeSystemAction(m.text,false,m);
    if(!parsed)return false;
    mountYoutubeCard(parsed);
    return true;
  }

  // Moderation announcements are trusted server frames/system text only.
  // Keep recently departed roster entries briefly so quit-before-notice retains
  // a victim avatar. A target handle is never interpreted as the moderator.
  const departed=new Map(),recentMod=new Map(),pendingMod=[];
  function modPerson(value,handle){
    const raw=ytText(value),hint=raw.match(/^(.*?)\s*\(([^()]*)\)\s*$/);
    const name=ytText(hint?.[1]||raw).replace(/[.!]$/,'');
    if(/^you$/i.test(name))handle=ctx.selfHandle;
    const h=ytText(handle??(hint?.[2]?.includes(':')?hint[2].split(':').at(-1):''));
    const candidates=[...users,...[...departed].filter(([key,v])=>!users.has(key)&&Date.now()-v.at<30000).map(([key,v])=>[key,v.user])];
    const direct=h?candidates.find(([key])=>key===h):null;
    const match=direct? [direct]:candidates.filter(([,u])=>[u.nick,u.username].some(v=>ytKey(v)===ytKey(hint?.[2]||name)));
    const [id,user]=match.length===1?match[0]:[h,null];
    return {handle:id,name:ytText(user?.nick||user?.username||name),user};
  }
  function moderationText(text){
    const line=ytText(text).replace(/^\s*\[[^\]]*\]\s*/,'');
    let close=line.match(/^(.+?)\s+(?:has\s+)?closed\s+(.+?)(?:'s|’s)\s+(?:camera|broadcast|cam)[.!]?$/i);
    if(close)return {type:'camera closed',actor:modPerson(close[1]),target:modPerson(close[2])};
    close=line.match(/^(.+?)(?:'s|’s)\s+(?:camera|broadcast|cam)\s+(?:has been|was)\s+closed(?:\s+by\s+(.+?))?[.!]?$/i);
    if(close)return {type:'camera closed',actor:modPerson(close[2]),target:modPerson(close[1])};
    close=line.match(/^(.+?)\s+(?:has\s+)?closed\s+(?:the\s+)?(?:camera|broadcast|cam)\s+(?:of|for)\s+(.+?)[.!]?$/i);
    if(close)return {type:'camera closed',actor:modPerson(close[1]),target:modPerson(close[2])};
    let m=line.match(/^(.+?)\s+(?:has been|was|were|have been|is)\s+(kicked|banned)(?:\s+from\s+(?:the\s+)?room)?(?:\s+by\s+(.+?))?[.!]?$/i);
    if(m)return {type:m[2].toLowerCase(),actor:modPerson(m[3]),target:modPerson(m[1])};
    m=line.match(/^(.+?)\s+(?:has\s+)?(kicked|banned)\s+(.+?)(?:\s+from\s+(?:the\s+)?room)?[.!]?$/i);
    if(m)return {type:m[2].toLowerCase(),actor:modPerson(m[1]),target:modPerson(m[3])};
    return null;
  }
  function drawModeration(action){
    if(!ctx.ui){pendingMod.push(action);if(pendingMod.length>MAX_PENDING)pendingMod.shift();return;}
    const key=action.type+':'+ytKey(action.target.name||action.target.handle);
    for(const [k,r] of recentMod)if(Date.now()-r.at>4000||!r.card.isConnected)recentMod.delete(k);
    const previous=recentMod.get(key);
    if(previous&&(!action.actor.name||ytKey(previous.action.actor.name)===ytKey(action.actor.name)))return;
    const card=previous?.card??node('section','youtube-card moderation-card','moderation:'+ ++seq);
    card.dataset.type=action.type;card.dataset.kind=action.type;
    const tile=el('span','youtube-actor-tile');
    const actor=action.actor,target=action.target;
    if(actor.name)tile.append(ctx.createAvatar(actor.name,actor.user,'youtube-avatar'));
    else tile.append(ctx.icon(action.type==='camera closed'?'video-off':action.type==='banned'?'ban':'log-out'));
    const badge=el('span','youtube-action-badge');badge.append(ctx.icon(action.type==='camera closed'?'video-off':action.type==='banned'?'ban':'log-out'));tile.append(badge);
    const body=el('div','youtube-text');
    body.append(el('b','',action.type==='camera closed'?(target.name?target.name+' · Camera closed':'Camera closed'):(target.name?target.name+' was '+action.type:'User was '+action.type)),el('small','',actor.name?'By '+actor.name:'Moderator not identified'));
    card.replaceChildren(tile,body);
    if(target.name){const avatar=ctx.createAvatar(target.name,target.user,'youtube-avatar');avatar.classList.add('moderation-target');card.append(avatar);}
    if(!previous)place(card,CARD_LIFETIME);
    recentMod.set(key,{action,card,at:Date.now()});
  }
  function moderationFrame(m){
    const fromText=moderationText(m.text);
    if(fromText){drawModeration(fromText);return;}
    const type=/^ban(?:ned)?$/.test(m.stumble)?'banned':/^kick(?:ed)?$/.test(m.stumble)?'kicked':/^(?:close|camera_closed|broadcast_closed)$/.test(m.stumble)?'camera closed':null;
    if(!type)return; // closed can mean a network or access error, not a kick.
    const actor=m.actor??m.moderator??m.by, target=m.target??m.victim;
    const actorObject=actor&&typeof actor==='object'?actor:{},targetObject=target&&typeof target==='object'?target:{};
    const targetHandle=m.targetHandle??targetObject.handle??m.handle;
    const actingHandle=m.actorHandle??m.moderatorHandle??actorObject.handle;
    const a=modPerson(actorObject.nick??actorObject.username??(typeof actor==='string'?actor:''),actingHandle);
    const t=modPerson(targetObject.nick??targetObject.username??m.nick??(typeof target==='string'?target:''),targetHandle);
    if(t.name||t.handle)drawModeration({type,actor:a,target:t});
  }
  ctx.subscribe('moderation',moderationFrame);

  const ROOM_KINDS = {
    join:         { icon: 'log-in', one: 'rolled into town',  many: 'rolled into town' },
    quit:         { icon: 'log-out', one: 'skips town',        many: 'skip town' },
    beacon:       { icon: 'flame', one: 'goes on air',       many: 'go on air' },
    'beacon-off': { icon: 'flame', one: 'goes off air',      many: 'go off air' },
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
    const policy=window.DZVCommandText;
    if(isMsg&&String(m.handle)!==String(ctx.selfHandle)&&ctx.chatNameIgnored?.(m.handle,who))return;
    const countsForChatPoints = isMsg && m.handle != null && !policy.commandLike(text,gamePrefix);
    if(!isMsg){const moderation=moderationText(text);if(moderation){drawModeration(moderation);return;}}
    if (!isMsg && (youtubeFromSystem(m) || roomFromSystem(text))) return;
    const shown = filter(m, who);
    if (shown) addMessage(isMsg ? String(m.handle) : 'system', who, shown.text);
    if (countsForChatPoints) ctx.statsOf(m.handle, true).msgs++;
  });

  // Live playback notices stay on the collapsed YouTube rail. Queue
  // actions (including stop frames with a removal message) get chat cards.
  ctx.subscribe('youtube', (m) => {
    const action=youtubeFrameAction(m);
    if(action)mountYoutubeCard(action);
    else if(m.type==='stop')mountYoutubeCard({type:'stop',title:ytText(m.text)||'Playback stopped',source:'frame'});
  });
  ctx.subscribe('ignore-list',()=>{
    // Apply live to past bubbles still on screen as well as future messages.
    for(const row of ctx.ui?.log?.querySelectorAll('.msg[data-user]')??[]){
      if(row.dataset.user!=='system'&&String(row.dataset.user)!==String(ctx.selfHandle)&&ctx.chatNameIgnored(row.dataset.user,row.querySelector('.msg-name')?.textContent))drop(row);
    }
    for(let i=pending.length-1;i>=0;i--)if(pending[i][0]!=='system'&&String(pending[i][0])!==String(ctx.selfHandle)&&ctx.chatNameIgnored(pending[i][0],pending[i][1]))pending.splice(i,1);
    ctx.emit('roster');
  });
  ctx.subscribe('room',(kind,name,handle,former)=>{
    if(kind==='quit'&&former){
      departed.set(String(handle),{user:former,at:Date.now()});
      for(const [key,v] of departed)if(Date.now()-v.at>30000||departed.size>100)departed.delete(key);
    }
    roomEvent(kind,name,handle);
  });
  ctx.subscribe('reset', () => {
    for (const action of rpgCards.splice(0)) if (action.refs) drop(action.refs.card);
    recentRoom.clear();
    recentYoutube.length=0;pendingYoutube.length=0;recentMod.clear();departed.clear();pendingMod.length=0;
    lastRoom = null;
  });

  // Called once the UI exists: show anything that arrived early.
  ctx.flushChat = () => {
    pending.splice(0).forEach((args) => addMessage(...args));
    pendingYoutube.splice(0).forEach(mountYoutubeCard);pendingMod.splice(0).forEach(drawModeration);
    rpgCards.forEach(mountCard);
  };

  ctx.onCleanup(() => { expiry.clear(); pending.length = 0; pendingYoutube.length=0;recentYoutube.length=0;rpgCards.length = 0; recentRoom.clear();recentMod.clear();departed.clear();pendingMod.length=0; lastRoom = null; });
})();
