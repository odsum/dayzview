// Lets the side panel draw the same cards as the room (icons.js + game.js).
window.__SUI_CTX = { onCleanup: () => {}, el: (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }, F: () => ({ gamePrefix: '?' }) };
