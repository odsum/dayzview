// play.js — this player's connection to the city game. Commands go straight to the game server and the answers
// show as cards here; nothing about the game is sent through StumbleChat.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users } = ctx;

  const A = window.DZVArt;
  const updateScene = (text, reply) => {
    if (!reply?.ok) return;
    const command = text.slice(1).split(/\s/)[0].toLowerCase(), rows = reply.text.split('\n');
    const next = A?.districtFrom({ command, rows, visual: reply.visual, ok: true });
    if (next) {if(next.slug!==ctx.gameDistrict?.slug)ctx.gameFocus=null;ctx.gameDistrict=next;}
    const art = A?.primary({command,rows,visual:reply.visual,label:ctx.wire.labelOf(reply.action)});
    if (art && art.kind !== 'district') ctx.gameFocus = art;
    if(next || art) ctx.emit('gameScene');
  };
  const clearScene = () => { window.DZVCameraPresence?.update(ctx,[]);ctx.gameDistrict = ctx.gameFocus = null; ctx.emit('gameScene'); };
  const look = async () => {
    if (!entered) return;
    const user = entered;
    const res = await ask('command', {username:user,messageId:crypto.randomUUID(),text:'?look'});
    if (entered === user) updateScene('?look',res.reply);
  };

  const waiting = new Map();   // request id -> resolve
  let seq=0,busy=false,entered=null,cursor=0,retryAt=0,epoch=0,settingsReady=false,playerAllowed=false,lastSettings=-Infinity,kickQueued=false;
  const kick=()=>{if(kickQueued||ctx.destroyed)return;kickQueued=true;Promise.resolve().then(()=>{kickQueued=false;void tick().catch(()=>{});});};
  let configured = null, blocked = 'Connecting to the game…', told = '';

  ctx.listen(window, 'message', (e) => {
    const d = e.data;
    if(e.source!==window||e.origin!==location.origin)return;
    if(d?.dayzview==='bot-settings'){const allowed=d.value?.playerAllowed===true||d.value?.playerAllowed===undefined&&d.value?.hostMode===false;
      if(!settingsReady||allowed!==playerAllowed){settingsReady=true;playerAllowed=allowed;epoch++;entered=null;retryAt=0;configured=allowed?null:false;}kick();}
    if(d?.dayzview==='bot-reconnect'){epoch++;entered=null;configured=null;retryAt=0;kick();}
    if (e.source === window && e.origin===location.origin && d?.dayzview === 'game-scene' && entered) {
      if (d.district && typeof d.district.slug === 'string' && typeof d.district.name === 'string') {if(d.district.slug!==ctx.gameDistrict?.slug)ctx.gameFocus=null;ctx.gameDistrict=d.district;}
      if (d.art?.kind !== 'district' && A?.entry(d.art)) ctx.gameFocus=A.ref(d.art.kind,d.art.key);
      ctx.emit('gameScene');
    }
    if(e.source===window&&e.origin===location.origin&&d?.dayzview==='game-notice'&&ctx.gameNotifications&&entered&&d.username===entered&&d.reply?.ok&&typeof d.reply.text==='string'){
      const r=d.reply;
      ctx.showNotice?.({label:ctx.wire.labelOf(r.action),ok:true,rows:r.text.split('\n'),visual:r.visual});
    }
    if (d?.dayzview !== 'res') return;
    waiting.get(d.id)?.(d.res);
  });
  const ask = (op, payload) => new Promise((resolve) => {
    const id = 'player-'+crypto.randomUUID()+'-'+(++seq);
    const done = (res) => { waiting.delete(id); ctx.clear(timer); resolve(res ?? { error: 'No answer from the extension' }); };
    const timer = ctx.timeout(() => done(), 25000);
    waiting.set(id, done);
    window.postMessage({ dayzview: 'req', id, op, payload }, location.origin);
  });

  // The signed-in account is the player. Guests have no lasting name.
  const self = () => users.get(String(ctx.selfHandle));
  const username = () => {
    if(ctx.roomSocket?.readyState!==1||ctx.selfHandle==null||Number(self()?.guest)===1)return null;
    const name=String(self()?.username??'').trim().toLowerCase();
    return /^[a-z0-9_.-]{2,32}$/.test(name)&&name!=='guest'?name:null;
  };

  const notice = (label, text, ok = true) => ctx.showNotice?.({ label, ok, rows: text.split('\n') });
  // Say why the game is off once, not on every retry.
  function block(reason) {
    blocked = reason;
    if (told !== reason) { told = reason; notice('Server', reason, false); }
  }
  function failed(res) {
    if (res.error === 'playing elsewhere') block(`Game is off in this room. You are playing in ${res.room}`);
    else if (res.status === 409 && res.error === 'not in this room') blocked = 'Connecting to the game…';
    else block(res.status === 409 ? 'This player name is claimed by another browser' : res.error);
    entered = null; clearScene();
    retryAt = Date.now() + (res.status===401||res.error==='playing elsewhere'?10000:3000);
  }

  async function send(text, card) {
    const generation=epoch,user=entered;
    const res = await ask('command', { username: entered, messageId: crypto.randomUUID(),nickname:nickOf(), text });
    if(ctx.destroyed||generation!==epoch||entered!==user)return res;
    if (res.reply) {
      updateScene(text, res.reply);
      card?.answer({ label: ctx.wire.labelOf(res.reply.action), ok: res.reply.ok, rows: res.reply.private&&!['INVALID_COMMAND','INVALID_ARGUMENT'].includes(res.reply.errorCode)&&res.reply.action!=='help.unknown'?['Personal result — open your game sidebar.']:res.reply.text.split('\n'), visual: res.reply.private?undefined:res.reply.visual });
    }
    else {
      card?.answer({ label: 'Server', ok: false, rows: [res.error ?? 'No reply'] });
      if (res.error) failed(res);
    }
    return res;
  }

  const nickOf = () => String(self()?.nick ?? '').replace(/[^A-Za-z0-9 _-]/g, '').replace(/^[^A-Za-z]+/, '').slice(0, 20).trim();

  // A member of the room becomes a player: nick first, account name if the nick is taken.
  async function join() {
    const res=await ask('command',{username:entered,nickname:nickOf(),messageId:crypto.randomUUID(),text:'?join'});
    if(res.reply?.ok)notice('Join',res.reply.text);
    else notice('Join',res.reply?.text??res.error??'Unable to join',false);
  }

  async function tick() {
    if(ctx.destroyed||busy||Date.now()<retryAt)return;
    if(!settingsReady){if(Date.now()-lastSettings>=2000){lastSettings=Date.now();window.postMessage({dayzview:'bot-settings-request'},location.origin);}return;}
    if(!playerAllowed)return;
    const user = username();
    if (!user) { blocked = 'Log in to a StumbleChat account to play'; if (entered) {entered = null; clearScene();} return; }
    busy = true;const generation=epoch;
    const still=()=>!ctx.destroyed&&generation===epoch&&playerAllowed&&username()===user;
    try {
      if (entered && entered !== user) { entered = null; clearScene(); }
      if (!entered) {
        const res = await ask('enter', { username: user });
        if(!still())return;
        configured = !res.off;
        if (res.off) { clearScene(); retryAt = Date.now() + 10000; return; }
        if (res.error) return failed(res);
        entered = user;
        window.DZVTitle?.show();
        cursor = res.cursor??0;
        blocked = told = '';
        notice('City', res.registered ? `${res.city} is now on the map\nThis room is a city` : `You are in ${res.city}`);
        if (!res.joined) await join();
        if(still())await look();
        return;
      }
      const levelUsers=[...(ctx.users?.values?.()??[])].filter(u=>Number(u.guest)!==1&&typeof u.username==='string'&&u.username!=='guest').map(u=>u.username).slice(0,100);
      const res = await ask('events', { username: entered, after: cursor,levelUsers,nickname:nickOf() });
      if(!still())return;
      if(res.off){entered=null;clearScene();retryAt=Date.now()+10000;return;}
      if (res.error) return failed(res);
      cursor = res.cursor??0;
      window.DZVCameraPresence?.update(ctx,res.players);
      const mine=ctx.gamePresence?.get(entered);
      if(mine?.district&&mine.district.slug!==ctx.gameDistrict?.slug){ctx.gameDistrict=mine.district;ctx.gameFocus=null;ctx.emit('gameScene');}
      if (ctx.gameNotifications) for (const e of res.events??[]) if(!e.private||['home.raid.alert','trade.received'].includes(e.type)) notice(ctx.wire.labelOf(e.type), e.text);
    } finally { busy = false; }
  }

  // Called for everything typed or clicked. Returns false for lines that are not for the game.
  ctx.play = (raw) => {
    const found = ctx.game.commandOf(raw);
    if (!found || configured === false||(settingsReady&&!playerAllowed)) return false;
    const card = ctx.showCommand?.(found);
    if (!entered) { card?.answer({ label: 'Server', ok: false, rows: [blocked] }); return true; }
    let text = `?${found.command}${found.arg ? ` ${found.arg}` : ''}`;

    send(text, card);
    return true;
  };

  // Turning DAYZVIEW off frees the player straight away. Closing the tab is handled by background.js.
  const leave = () => { if (entered && !window.DZV_SWITCH) window.postMessage({ dayzview: 'req', id: 'leave', op: 'leave', payload: { username: entered } }, location.origin); };

  ctx.subscribe('connection',()=>{epoch++;entered=null;retryAt=0;clearScene();kick();});
  ctx.subscribe('roster',()=>{if(!entered)kick();});
  ctx.interval(()=>void tick().catch(()=>{}),3000);
  window.postMessage({dayzview:'bot-settings-request'},location.origin);
  ctx.timeout(kick,100);
  ctx.onCleanup(() => { window.DZVTitle?.hide(); leave();epoch++;for(const done of waiting.values())done({off:true});waiting.clear(); delete ctx.play; });
})();
