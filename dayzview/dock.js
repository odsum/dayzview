// dock.js — the message box. It appears next to the pointer when you start typing anywhere on the page
// (or click a shortcut), and sends chat lines, game commands and YouTube requests.
(() => {
  'use strict';
  const ctx = window.__SUI_CTX;
  const { users, el } = ctx;

  const DOCK_WIDTH = 420, DOCK_HEIGHT = 102, POSITION_KEY = 'dayzview:dock-position';
  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const prefix = () => String(ctx.F().gamePrefix || '?');

  ctx.buildDock = () => {
    const input = el('input', 'chat-input');
    input.placeholder = 'Message, then Enter';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Message');
    const form = el('form');
    form.append(input);

    const shortcuts = el('div', 'shortcut-pills');
    const mentions = el('div', 'mention-pills');
    mentions.hidden = true;
    const dock = el('div', 'dock');
    const dragHandle = el('div', 'dock-drag-handle');
    dragHandle.setAttribute('aria-label', 'Drag message box');
    dock.append(dragHandle, shortcuts, mentions, form);

    const accent = () => {
      dock.style.setProperty('--room-accent', ctx.roomAccent || '#60a5fa');
      dock.style.setProperty('--room-accent-secondary', ctx.roomAccentSecondary || ctx.roomAccent || '#8b5cf6');
    };
    ctx.subscribe('topic', accent);
    accent();

    const caretToEnd = () => { input.focus(); input.setSelectionRange(input.value.length, input.value.length); };

    for (const { label, command, space } of [
      { label: 'YouTube', command: 'youtube', space: true },
    ]) {
      const pill = el('button', 'pill', label);
      pill.type = 'button';
      pill.onclick = () => { input.value = `${prefix()}${command}${space ? ' ' : ''}`; caretToEnd(); };
      shortcuts.append(pill);
    }

    // ---- @mentions ----
    const showMentions = (query) => {
      const needle = query.toLowerCase();
      const matches = [...users.values()]
        .filter(u=>Number(u.guest)!==1&&u.username&&u.username!=='guest')
        .map((u) => ({ name: u.nick || u.username || String(u.handle || ''), mention: u.username || u.nick || String(u.handle || '') }))
        .filter((u) => u.name && (u.name.toLowerCase().includes(needle)||u.mention.toLowerCase().includes(needle)))
        .slice(0, 12);
      mentions.replaceChildren(...matches.map((u) => {
        const pill = el('button', 'pill mention', `@${u.name}${u.name!==u.mention?' · '+u.mention:''}`);
        pill.type = 'button';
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
      mentions.hidden = true;
    };

    // Typing anywhere (outside the side panel and other fields) starts a message.
    ctx.listen(window, 'keydown', (e) => {
      if (ctx.destroyed || ctx.nativeView) return;
      const target = e.composedPath()[0];                      // the real target, even inside the shadow root
      if (target === input) { if (e.key === 'Escape') { closeDock(); input.blur(); } return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target?.isContentEditable) return;
      if (e.key === 'Escape') { closeDock(); return; }
      if (e.key.length === 1 && !e.composedPath().includes(ctx.ui?.side)) { e.preventDefault(); openDock(e.key); }
    }, true);
    ctx.listen(window, 'pointerdown', (e) => {                 // click away to dismiss an empty dock
      if (dock.classList.contains('active') && !input.value && !e.composedPath().includes(dock)) closeDock();
    }, true);

    // ---- Sending ----
    const send = (raw) => {
      const text = raw.trim();
      if (!text) return;
      const youtube = text.match(new RegExp(`^${escapeRe(prefix())}youtube(?:\\s+(.+))?$`, 'i'));
      if (youtube) { ctx.youtubeAdd(youtube[1]); return; }
      if (window.DZV_HOST_VIEW&&ctx.game?.commandOf(text)) { ctx.showNotice?.({label:'Host mode',ok:false,rows:['Turn bot mode off to play as your character.']}); return; }
      if (ctx.play?.(text)) return;                          // game commands never reach the room
      ctx.SUI.send({ stumble: 'msg', text });
    };
    form.onsubmit = (e) => { e.preventDefault(); send(input.value); input.value = ''; };

    return { dock };
  };
})();
