// dock.js — the message box. It appears next to the pointer when you start typing anywhere on the page
// (or click a shortcut), and sends chat lines, game commands and YouTube requests.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, el } = ctx;

  const DOCK_WIDTH = 420, DOCK_HEIGHT = 80, POSITION_KEY = 'dayzview:dock-position';
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefix = () => String(ctx.F().gamePrefix || '?');

  ctx.buildDock = () => {
    const input = el('textarea', 'chat-input');input.rows=1;input.maxLength=1000;
    input.placeholder = 'Message, then Enter';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Message');
    const form = el('form');
    form.className='chat-composer';
    const actions=el('div','chat-composer-actions');
    const makeButton=(symbol,label)=>{
      const b=el('button','chat-composer-btn',symbol);
      b.type='button';b.title=label;b.setAttribute('aria-label',label);return b;
    };
    const emoji=makeButton('☺','Choose emoji'), image=makeButton('▧','Share an Imgur image');
    const sendButton=makeButton('➤','Send message');sendButton.type='submit';
    if(ctx.icon)for(const [button,icon] of [[emoji,'smile'],[image,'image'],[sendButton,'send']])button.replaceChildren(ctx.icon(icon));
    const picker=el('div','chat-emoji-picker');picker.hidden=true;
    picker.setAttribute('aria-label','Emoji picker');
    const emojiGroups=[
      ['Faces','😀 grinning smile|😃 happy|😄 laugh smile|😁 grin|😂 tears joy laugh|🤣 rolling laugh|🙂 slight smile|😉 wink|😊 blush|😎 cool sunglasses|🤩 star eyes|😍 heart eyes love|😘 kiss|😅 nervous sweat|🥲 tear smile|😢 sad cry|😭 crying|😡 angry mad|🤔 thinking|🙄 eye roll|😴 sleep|🤯 mind blown|😱 scream|💀 skull dead'],
      ['Reactions','👍 thumbs up like yes|👎 thumbs down dislike no|👏 clap|🙌 celebrate hands|🤝 handshake|🙏 pray thanks|💪 strong muscle|✌️ peace|🤟 love sign|👋 wave hello|❤️ red heart love|💙 blue heart|💜 purple heart|🔥 fire|💯 hundred|🎉 party|✅ check yes|❌ cross no|👀 eyes look'],
      ['Room & game','💬 chat bubble|🎮 game controller|🎧 headphones|🎵 music note|🎤 microphone|🎥 camera video|📸 camera photo|🍕 pizza|☕ coffee|🍿 popcorn|🚗 car|🏠 home house|💵 cash money|💰 money bag|💎 diamond|🏆 trophy|⭐ star|⚡ lightning energy|🌃 city night|🛡️ shield']];
    const emojiSearch=el('input','chat-emoji-search');emojiSearch.type='search';emojiSearch.placeholder='Search emoji…';emojiSearch.setAttribute('aria-label','Search emoji');
    const emojiResults=el('div','chat-emoji-results');
    picker.append(emojiSearch,emojiResults);
    let caret={start:0,end:0};
    const rememberCaret=()=>{caret={start:input.selectionStart??input.value.length,end:input.selectionEnd??input.value.length};};
    input.addEventListener('select',rememberCaret);
    input.addEventListener('input',rememberCaret);
    input.addEventListener('keyup',rememberCaret);
    input.addEventListener('click',rememberCaret);
    const insert=value=>{
      input.setRangeText(value,Math.min(caret.start,input.value.length),Math.min(caret.end,input.value.length),'end');
      input.focus();rememberCaret();input.dispatchEvent(new Event('input'));
    };
    const renderEmoji=()=>{
      const query=emojiSearch.value.toLowerCase().trim();emojiResults.replaceChildren();
      for(const [label,group] of emojiGroups){
        const matches=group.split('|').filter(entry=>entry.toLowerCase().includes(query));
        if(!matches.length)continue;
        emojiResults.append(el('div','chat-emoji-label',label));
        const grid=el('div','chat-emoji-grid');
        for(const entry of matches){
          const [symbol,...words]=entry.split(' ');
          const b=makeButton(symbol,words.join(' '));b.onclick=()=>{insert(symbol);picker.hidden=true;emoji.setAttribute('aria-expanded','false');};grid.append(b);
        }
        emojiResults.append(grid);
      }
      if(!emojiResults.childElementCount)emojiResults.append(el('div','chat-emoji-label','No matches'));
    };
    emojiSearch.addEventListener('input',renderEmoji);renderEmoji();
    const attachment=el('div','chat-image-panel');attachment.hidden=true;
    const imageInput=el('input','chat-image-url');imageInput.type='url';imageInput.placeholder='Paste Imgur link';imageInput.setAttribute('aria-label','Imgur image URL');
    const imageError=el('small','chat-image-hint','Share an existing Imgur image link. The room supports links, not local file uploads.');
    imageError.setAttribute('role','status');
    const attach=makeButton('+','Insert image link');
    const browse=el('a','chat-imgur-browse','Open Imgur to browse or upload');browse.href='https://imgur.com/';browse.target='_blank';browse.rel='noopener noreferrer';
    attachment.append(imageInput,attach,imageError,browse);
    const openPanel=panel=>{
      const wasHidden=panel.hidden;
      picker.hidden=true;attachment.hidden=true;
      panel.hidden=!wasHidden;
      emoji.setAttribute('aria-expanded',String(!picker.hidden));
      image.setAttribute('aria-expanded',String(!attachment.hidden));
    };
    for(const b of [emoji,image])b.setAttribute('aria-expanded','false');
    emoji.onclick=()=>{rememberCaret();openPanel(picker);if(!picker.hidden){emojiSearch.value='';renderEmoji();emojiSearch.focus();fitTools();}};
    image.onclick=()=>{rememberCaret();openPanel(attachment);if(!attachment.hidden){imageInput.focus();fitTools();}};
    const addImage=()=>{
      const link=window.DZVChatLinks?.imageLink(imageInput.value);
      if(!link){imageError.textContent='Use an HTTPS Imgur image or gallery link.';return;}
      insert((input.value&&caret.start>0&&!/\s/.test(input.value[caret.start-1])?' ':'')+link+' ');
      attachment.hidden=true;image.setAttribute('aria-expanded','false');imageInput.value='';
      imageError.textContent='Share an existing Imgur image link. The room supports links, not local file uploads.';
    };
    attach.onclick=addImage;
    imageInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();addImage();}});
    actions.append(emoji,image,sendButton);
    form.append(input,actions);


    const mentions = el('div', 'mention-pills');
    mentions.hidden = true;
    const dock = el('div', 'dock');
    const dragHandle = el('div', 'dock-drag-handle');
    dragHandle.setAttribute('aria-label', 'Drag message box');
    dock.append(dragHandle, mentions, form, picker, attachment);

    const accent = () => {
      dock.style.setProperty('--room-accent', ctx.roomAccent || '#60a5fa');
      dock.style.setProperty('--room-accent-secondary', ctx.roomAccentSecondary || ctx.roomAccent || '#8b5cf6');
    };
    ctx.subscribe('topic', accent);
    accent();

    const caretToEnd = () => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); };

    // ---- @mentions ----
    const showMentions = (query) => {
      const needle = query.toLowerCase();
      const matches = [...users.values()]
        .filter(u=>Number(u.guest)!==1&&u.username&&u.username!=='guest')
        .map((u) => ({ name: u.nick || u.username || String(u.handle || ''), mention: u.username || u.nick || String(u.handle || '') }))
        .filter((u) => u.name && (u.name.toLowerCase().includes(needle)||u.mention.toLowerCase().includes(needle)))
        .slice(0, 12);
      mentions.replaceChildren(...matches.map((u) => {
        const pill = el('button', 'pill mention');
        pill.type = 'button';
        pill.title = 'Mention @'+u.mention;
        pill.setAttribute('aria-label','Mention '+u.name+' (@'+u.mention+')');
        pill.append(el('span','mention-nick','@'+u.name));
        if(u.name.toLowerCase()!==u.mention.toLowerCase())pill.append(el('small','mention-username','@'+u.mention));
        pill.onclick = () => {
          const value = input.value;
          const end=input.selectionStart??value.length;
          const at = value.slice(0,end).search(/(^|\s)@[^\s]*$/);
          const from = at < 0 ? value.length : at + (value[at] === ' ' ? 1 : 0);
          input.value = `${value.slice(0, from)}@${u.mention} ${value.slice(end)}`;
          mentions.hidden = true;
          input.focus();input.setSelectionRange(from+u.mention.length+2,from+u.mention.length+2);
        };
        return pill;
      }));
      mentions.hidden = matches.length === 0;
    };
    input.addEventListener('input', () => {
      const match = input.value.slice(0, input.selectionStart).match(/(^|\s)@([^\s]*)$/);
      if (match) { dock.classList.add('active'); showMentions(match[2]); } else mentions.hidden = true;
    });

    // ---- Opening and closing ----
    let pointer = null;
    ctx.listen(window, 'pointermove', (e) => { pointer = { x: e.clientX, y: e.clientY }; }, { passive: true });
    const dockSize = () => ({
      width: dock.offsetWidth || DOCK_WIDTH,
      height: dock.offsetHeight || DOCK_HEIGHT,
    });
    const clampPosition = (left, top) => {
      const size = dockSize();
      const stage = dock.parentElement.getBoundingClientRect();
      // Positions are saved in viewport coordinates, as in previous releases.
      // CSS also clamps X on every sidebar/window resize without a JS listener.
      return {
        left: Math.max(stage.left, Math.min(stage.right - size.width, left)),
        top: Math.max(0, Math.min(stage.height - size.height, top - stage.top)),
      };
    };
    const applyPosition = (left, top) => {
      const position = clampPosition(left, top);
      dock.style.setProperty('--dock-x', `${position.left}px`);
      dock.style.top = `${position.top}px`;
    };
    function fitTools(){
      const r=dock.getBoundingClientRect();applyPosition(r.left,r.top);
    }
    const savedPosition = () => {
      const saved = ctx.store.json(POSITION_KEY, null);
      return saved && Number.isFinite(saved.left) && Number.isFinite(saved.top) ? saved : null;
    };
    const savePosition = () => {
      ctx.store.set(POSITION_KEY, JSON.stringify({
        left: parseFloat(dock.style.getPropertyValue('--dock-x')) || 0,
        top: parseFloat(dock.style.top) || 0,
      }));
    };
    const position = () => {
      const size = dockSize();
      const saved = savedPosition();
      if (saved) { applyPosition(saved.left, saved.top); return; }
      const x = pointer ? pointer.x : (innerWidth - size.width) / 2;
      const y = pointer ? pointer.y : (innerHeight - size.height) / 2;
      applyPosition(x, y - size.height - 12);
    };
    let drag = null;
    ctx.listen(dragHandle, 'pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      dragHandle.setPointerCapture(e.pointerId);
      drag = {
        pointerId: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        left: dock.parentElement.getBoundingClientRect().left + dock.offsetLeft,
        top: dock.parentElement.getBoundingClientRect().top + dock.offsetTop,
      };
      dragHandle.classList.add('dragging');
    });
    ctx.listen(dragHandle, 'pointermove', (e) => {
      if (!drag || drag.pointerId !== e.pointerId) return;
      applyPosition(drag.left + e.clientX - drag.x, drag.top + e.clientY - drag.y);
    });
    const endDrag = (e) => {
      if (!drag || (e.pointerId !== undefined && drag.pointerId !== e.pointerId)) return;
      drag = null;
      dragHandle.classList.remove('dragging');
      savePosition();
    };
    ctx.listen(dragHandle, 'pointerup', endDrag);
    ctx.listen(dragHandle, 'pointercancel', endDrag);
    const openDock = (initial = '') => {
      if (!dock.classList.contains('active')) position();
      dock.classList.add('active');
      if (initial) input.value += initial;
      requestAnimationFrame(()=>{caretToEnd();input.dispatchEvent(new Event('input'));});
    };
    const closeDock = () => {
      if (dock.classList.contains('active')) savePosition();
      dock.classList.remove('active');
      mentions.hidden = true;picker.hidden=true;attachment.hidden=true;emoji.setAttribute('aria-expanded','false');image.setAttribute('aria-expanded','false');
    };

    // Typing anywhere (outside the side panel and other fields) starts a message.
    ctx.listen(window, 'keydown', (e) => {
      if (ctx.destroyed || ctx.nativeView) return;
      const target = e.composedPath()[0];                      // the real target, even inside the shadow root
      if (target === input) { if (e.key === 'Escape') { closeDock(); input.blur(); } return; }
      if (e.key==='Escape'&&e.composedPath().includes(dock)&&(!picker.hidden||!attachment.hidden)){e.preventDefault();picker.hidden=true;attachment.hidden=true;emoji.setAttribute('aria-expanded','false');image.setAttribute('aria-expanded','false');input.focus();return;}
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      if (e.key === 'Escape') { closeDock(); return; }
      if (e.key.length === 1 && !e.composedPath().includes(dock) && !e.composedPath().includes(ctx.ui?.side)) { e.preventDefault(); openDock(e.key); }
    }, true);
    ctx.listen(window, 'pointerdown', (e) => {                 // click away to dismiss an empty dock
      if (dock.classList.contains('active') && !input.value && !e.composedPath().includes(dock)) closeDock();
    }, true);

    // ---- Sending ----
    const send = (raw) => {
      const text = raw.trim();
      if (!text) return false;
      const privateCommand = text.match(new RegExp(`^${escapeRe(prefix())}privmsg(?:\\s+([\\s\\S]+))?$`, 'i'));
      if(privateCommand){
        const args=privateCommand[1]?.trim()??'',match=args.match(/^@([^\s]+)(?:\s+([\s\S]+))?$/);
        if(!match){ctx.showRoomNotice?.({label:'Private message',ok:false,rows:['Use '+prefix()+'privmsg @username [message].']});return false;}
        const username=match[1].toLowerCase();
        const targets=[...users.entries()].filter(([handle,user])=>String(handle)!==String(ctx.selfHandle)&&Number(user.guest)!==1&&String(user.username||'').toLowerCase()===username);
        if(targets.length!==1){ctx.showRoomNotice?.({label:'Private message',ok:false,rows:[targets.length?'That username is ambiguous.':'That person is not in this room.']});return false;}
        const [handle]=targets[0],body=match[2]?.trim();
        if(typeof ctx.pm?.select!=='function'||typeof ctx.pm?.send!=='function'||typeof ctx.privateMessage!=='function'){
          ctx.showRoomNotice?.({label:'Private message',ok:false,rows:['Private messaging is unavailable in this view.']});return false;
        }
        if(!ctx.pm.select(handle)){ctx.showRoomNotice?.({label:'Private message',ok:false,rows:['That person is no longer available.']});return false;}
        ctx.privateMessage(handle);
        if(body){
          const result=ctx.pm.send(handle,body);
          if(!result?.ok){ctx.showRoomNotice?.({label:'Private message',ok:false,rows:[result?.error||'Could not send the private message.']});return false;}
        }
        return true;
      }
      const youtube = text.match(new RegExp(`^${escapeRe(prefix())}youtube(?:\\s+(.+))?$`, 'i'));
      if (youtube) {
        const arg=youtube[1]?.trim()??'';
        if (/^(next|stop|mute)$/i.test(arg)) ctx.youtubeControl(arg.toLowerCase());
        else {
          const volume=/^(?:volume\s+|vol\s+)?(\d+)$/i.exec(arg);
          if(volume)ctx.youtubeControl('volume',Number(volume[1]));
          else if(/^(?:volume|vol)\b/i.test(arg))ctx.youtubeControl('volume',arg);
          else ctx.youtubeAdd(arg||undefined);
        }
        return true;
      }
      if (window.DZV_HOST_VIEW&&ctx.game?.commandOf(text)) { ctx.showRoomNotice?.({label:'Host mode',ok:false,rows:['Turn bot mode off to play as your character.']}); return false; }
      if (ctx.play?.(text)) return true;                          // game commands never reach the room
      try{if(ctx.SUI.send({ stumble: 'msg', text })!==false)return true;}catch{}
      ctx.showRoomNotice?.({label:'Chat disconnected',ok:false,rows:['Message not sent. Your draft is kept.']});return false;
    };
    const resizeInput=()=>{input.style.height='auto';input.style.height=Math.min(132,Math.max(46,input.scrollHeight))+'px';};
    input.addEventListener('input',resizeInput);
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
    form.onsubmit = (e) => { e.preventDefault(); if(!send(input.value))return; input.value = ''; resizeInput(); rememberCaret();picker.hidden=true;attachment.hidden=true;emoji.setAttribute('aria-expanded','false');image.setAttribute('aria-expanded','false'); };

    return { dock };
  };
})();
