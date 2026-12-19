// Edit this file to restyle the UI. Reload the extension, then the room.
// Sections: tokens → controls → side panel → chat → message box → game cards → cameras.
window.__SUI_THEME = `
/* ===== Tokens ===== */
:host { all: initial;
  --ease: cubic-bezier(.22, .9, .3, 1);   /* quick start, soft landing */
  --fast: 140ms; --med: 240ms; --slow: 420ms;
  --ink: #e8eaf0; --ink-dim: #9aa3b5; --line: #ffffff24;
  --accent: #60a5fa; --danger: #ef4444;
  --rail: 62px; --panel: 304px;
  --cam-radius: 16px; }
[hidden] { display: none !important; }
*, *::before, *::after { box-sizing: border-box; }
.app { position: fixed; inset: 0; z-index: 2147483647; display: grid; grid-template: "cams" 1fr / 1fr;
  gap: 10px; padding: 10px; background: rgba(11, 13, 18, .82); color: var(--ink);
  font: 14px/1.35 system-ui, -apple-system, 'Segoe UI', sans-serif; animation: fade var(--slow) ease both; }
.app.off { display: none; }
button, input, summary { font: inherit; color: inherit; }
button { padding: 0; border: 0; background: none; cursor: pointer; }
:focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 75%, #fff); outline-offset: 2px; }

@keyframes fade { from { opacity: 0; } }
@keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.97); } }
@keyframes slide-in { from { opacity: 0; transform: translateX(10px); } }
@keyframes rise { from { opacity: 0; transform: translateY(12px) scale(.98); max-height: 0; } to { max-height: 360px; } }
@keyframes shake { 20%, 60% { transform: translateX(-4px); } 40%, 80% { transform: translateX(4px); } }
@keyframes eq { 0%, 100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } }

/* ===== Icons and small controls ===== */
.icon { display: block; width: 1em; height: 1em; flex: none; fill: none; stroke: currentColor;
  stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.icon .f { fill: currentColor; stroke: none; }
.ibtn { display: grid; place-items: center; width: 34px; height: 34px; flex: none; border: 1px solid var(--line);
  border-radius: 50%; background: #ffffff12; color: #fff; font-size: 18px;
  transition: background var(--fast), border-color var(--fast), color var(--fast), transform var(--fast) var(--ease), opacity var(--fast); }
.ibtn:hover { background: #ffffff26; }
.ibtn:active { transform: scale(.92); }
.ibtn:disabled { opacity: .4; cursor: default; transform: none; }
.ibtn.sm { width: 28px; height: 28px; font-size: 15px; }
.ibtn.xs { width: 24px; height: 24px; font-size: 13px; border-color: transparent; background: transparent; }
.ibtn.xs:hover { background: #ffffff1f; }
.ibtn.on { border-color: #ff5468; background: #dc2626; color: #fff; box-shadow: 0 0 12px #dc262666; }
.ibtn.xs.on { background: #7f1d1d; }
.ibtn.accent { border-color: transparent; background: var(--accent); color: #04101f; }
.ibtn.accent:hover { background: color-mix(in srgb, var(--accent) 80%, #fff); }
.ibtn.glass { width: 44px; height: 44px; font-size: 22px; background: #101522cc;
  border-color: #ffffff99; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.ibtn.glass:hover { background: #1b2540e6; }
.ibtn.glass.on { background: #991b1bcc; border-color: #fb7185; }
.field { width: 100%; min-width: 0; height: 32px; padding: 0 12px; border: 1px solid #ffffff2e; border-radius: 10px;
  background: #090b12cc; color: #fff; font-size: 12px; transition: border-color var(--fast), background var(--fast); }
.field:focus { outline: none; border-color: color-mix(in srgb, var(--accent) 80%, #fff); background: #0d1220; }
.pill { padding: 5px 12px; border: 1px solid #ffffff55; border-radius: 999px; color: #fff; font-size: 12px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--room-accent, #60a5fa) 30%, #ffffff2b), #ffffff12);
  box-shadow: inset 0 1px 1px #ffffff55, 0 2px 8px #0005;
  transition: transform var(--fast) var(--ease), filter var(--fast); }
.pill:hover { filter: brightness(1.2); }
.pill:active { transform: scale(.95); }
.pill.mention { border-color: #60a5fa99; background: linear-gradient(180deg, #60a5fa55, #60a5fa20); }
.range { width: 100%; height: 16px; margin: 0; padding: 0; background: transparent; accent-color: #fff;
  appearance: none; -webkit-appearance: none; cursor: pointer; }
.range::-webkit-slider-runnable-track { height: 3px; border-radius: 999px; background: #ffffffcc; }
.range::-webkit-slider-thumb { width: 11px; height: 11px; margin-top: -4px; border: 0; border-radius: 50%; background: #fff;
  appearance: none; -webkit-appearance: none; transition: transform var(--fast) var(--ease); }
.range:hover::-webkit-slider-thumb, .range:active::-webkit-slider-thumb { transform: scale(1.35); }
.range::-moz-range-track { height: 3px; border-radius: 999px; background: #ffffffcc; }
.range::-moz-range-thumb { width: 11px; height: 11px; border: 0; border-radius: 50%; background: #fff; }

/* ===== Side panel: a slim rail that opens on hover or focus ===== */
.side { --room-accent: #60a5fa; --room-accent-secondary: #8b5cf6;
  position: absolute; z-index: 40; left: 0; top: 0; bottom: 10px; width: var(--rail);
  display: flex; flex-direction: column; gap: 10px; padding: 8px; overflow: hidden; isolation: isolate;
  border: 1px solid #000e; border-radius: 0 20px 20px 0;
  background:
    radial-gradient(120% 55% at 50% -12%, #ffffff55, #ffffff14 34%, transparent 62%),
    linear-gradient(145deg, #ffffff29, #ffffff0b 27%, #08090c7a 58%, #000000c7);
  box-shadow: inset 0 1px 1px #ffffff70, inset 0 -1px 1px #000, inset 1px 0 1px #ffffff24, 0 10px 28px #0008;
  backdrop-filter: blur(26px) saturate(170%) contrast(108%); -webkit-backdrop-filter: blur(26px) saturate(170%) contrast(108%);
  transition: width var(--med) var(--ease), box-shadow var(--med) ease, background var(--slow) ease; }
.side.expanded { width: var(--panel);
  background:
    radial-gradient(120% 55% at 50% -12%, color-mix(in srgb, var(--room-accent) 32%, #ffffff30), color-mix(in srgb, var(--room-accent-secondary) 18%, #00000020) 38%, transparent 62%),
    linear-gradient(145deg, color-mix(in srgb, var(--room-accent) 16%, #090a0ecc), color-mix(in srgb, var(--room-accent-secondary) 12%, #050609cc) 58%, #020204dd);
  box-shadow: inset 0 1px 1px #ffffff55, inset 0 -1px 1px #000, inset 1px 0 1px #ffffff18, 0 12px 32px #000c; }
/* Sections keep one fixed width and the panel simply clips them, so nothing re-wraps while it opens. */
.side > * { width: calc(var(--panel) - 18px); flex: none; }

/* Things that only exist while the panel is open fade and fold away instead of popping. */
.reveal { max-height: 0; margin: 0; overflow: hidden; opacity: 0; visibility: hidden;
  transition: max-height var(--med) var(--ease), opacity var(--fast) ease, visibility 0s linear var(--med); }
.side.expanded .reveal { max-height: 560px; opacity: 1; visibility: visible;
  transition: max-height var(--med) var(--ease), opacity var(--med) ease .05s, visibility 0s; }

.room-heading { display: flex; align-items: flex-start; gap: 10px; max-height: 52px; overflow: hidden; transition: max-height var(--med) var(--ease); }
.side.expanded .room-heading { max-height: 150px; }
.room-avatar { position: relative; display: grid; place-items: center; width: 46px; height: 46px; flex: none; margin-top: 3px; overflow: hidden;
  border: 2px solid var(--room-accent); border-radius: 14px; background: #2b3246; color: #dce5f7; font-size: 19px; font-weight: 700;
  transition: width var(--med) var(--ease), height var(--med) var(--ease), margin var(--med) var(--ease); }
.side.expanded .room-avatar { width: 52px; height: 52px; margin-top: 0; }
.room-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.room-avatar.has-image .room-avatar-fallback { display: none; }
.room-info { display: flex; flex-direction: column; width: 220px; min-width: 0; opacity: 0; transform: translateX(-6px);
  transition: opacity var(--fast) ease, transform var(--med) var(--ease); pointer-events: none; }
.side.expanded .room-info { opacity: 1; transform: none; pointer-events: auto; transition-delay: .06s; }
.room-title { font-size: 16px; font-weight: 650; letter-spacing: .02em; overflow-wrap: anywhere; }
.room-topic { margin-top: 2px; color: var(--ink-dim); font-size: 11px; line-height: 1.3; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.room-volume-row { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.room-volume-row .range { width: 120px; }

/* YouTube */
.yt-rail { display: grid; place-items: center; width: 34px; height: 24px; margin: 2px 0 0 6px; max-height: 40px; overflow: hidden;
  transition: max-height var(--med) var(--ease), opacity var(--fast), margin var(--med) var(--ease), filter var(--med); }
.yt-add[hidden] { display: none; }
.side.expanded .yt-rail { max-height: 0; margin-top: -10px; opacity: 0; pointer-events: none; }
.yt-rail:not([href]) { cursor: default; }
.yt-logo { display: block; width: 100%; height: 100%; }
.yt-logo-bg { fill: #ff1f3d; transition: fill var(--med) ease; }
.inactive .yt-logo-bg, .inactive.yt-logo-bg { fill: #6b7280; }
.yt-rail.inactive { filter: opacity(.6); }
.yt { display: flex; flex-direction: column; gap: 9px; padding: 0 10px; border: 1px solid transparent; border-radius: 16px; background: #ffffff0d; }
.side.expanded .yt { padding: 10px; border-color: #ffffff14; }
.yt-head { display: flex; align-items: center; gap: 8px; }
.yt-head-logo { width: 28px; height: 20px; flex: none; }
.yt-title { flex: 1; min-width: 0; font-size: 12px; font-weight: 650; letter-spacing: .02em; }
.yt-volume { width: 64px; flex: none; }
.yt-now { display: grid; grid-template-columns: 76px minmax(0, 1fr); gap: 10px; align-items: center; padding: 6px; margin: -6px; border-radius: 12px;
  color: inherit; text-decoration: none; animation: pop var(--med) var(--ease) backwards; transition: background var(--fast); }
.yt-now:hover { background: #ffffff10; }
.yt-thumb { position: relative; display: block; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 8px;
  background: #1b2030; }
.yt-thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.yt-thumb.sm { width: 56px; flex: none; border-radius: 6px; }
.yt-eq { position: absolute; left: 5px; bottom: 5px; display: flex; align-items: flex-end; gap: 2px; width: 14px; height: 12px;
  padding: 2px 3px; box-sizing: content-box; border-radius: 4px; background: #000a; margin: -2px -3px; }
.yt-eq i { flex: 1; height: 100%; border-radius: 1px; background: #fff; transform-origin: bottom; animation: eq 900ms ease-in-out infinite; }
.yt-eq i:nth-child(2) { animation-delay: -300ms; } .yt-eq i:nth-child(3) { animation-delay: -600ms; }
.yt-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.yt-now-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12.5px; line-height: 1.25; }
.yt-now-time { color: var(--ink-dim); font-size: 11px; font-variant-numeric: tabular-nums; }
.yt-bar { height: 3px; overflow: hidden; border-radius: 999px; background: #ffffff26; }
.yt-bar i { display: block; height: 100%; border-radius: inherit; background: #ff3d5a; transform-origin: left; transform: scaleX(0);
  transition: transform .3s linear; }
.yt-add { display: flex; gap: 6px; }
.yt-add.nope { animation: shake 320ms ease; }
.yt-queue-head { display: flex; align-items: center; justify-content: space-between; color: var(--ink-dim); font-size: 10px; letter-spacing: .1em; text-transform: uppercase; }
.yt-count { min-width: 18px; padding: 1px 6px; border-radius: 999px; background: #ffffff18; color: var(--ink); font-size: 10px; text-align: center; letter-spacing: 0; }
.yt-count:empty { display: none; }
.yt-list { display: flex; flex-direction: column; gap: 2px; max-height: 112px; margin: 0; padding: 0; overflow: hidden auto; list-style: none; scrollbar-width: thin; }
.yt-item { animation: pop var(--med) var(--ease) backwards; }
.yt-item-link { display: grid; grid-template-columns: 16px 56px minmax(0, 1fr); gap: 8px; align-items: center; padding: 4px; border-radius: 10px;
  color: inherit; text-decoration: none; transition: background var(--fast); }
.yt-item-link:hover { background: #ffffff14; }
.yt-num { color: var(--ink-dim); font-size: 11px; text-align: center; font-variant-numeric: tabular-nums; }
.yt-item-meta { display: flex; flex-direction: column; min-width: 0; }
.yt-item-meta b { overflow: hidden; font-size: 11.5px; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.yt-item-meta small { color: var(--ink-dim); font-size: 10px; font-variant-numeric: tabular-nums; }
.yt-empty { margin: 0; color: var(--ink-dim); font-size: 11px; }

/* Members */
.sidebar-section-nav { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); max-height: 0; gap: 4px; padding: 0 4px; overflow: hidden; opacity: 0;
  border: 1px solid #ffffff1f; border-radius: 12px; background: #090b12aa;
  transition: max-height var(--med) var(--ease), opacity var(--fast), padding var(--med) var(--ease); }
.side.expanded .sidebar-section-nav { max-height: 44px; padding: 4px; opacity: 1; }
.sidebar-section-button { min-height: 30px; padding: 4px 3px; overflow: hidden; border-radius: 8px; color: var(--ink-dim); font-size: 10px;
  line-height: 1.1; text-overflow: ellipsis; }
.sidebar-section-button:hover, .sidebar-section-button.active { background: #ffffff18; color: #fff; }
.sidebar-section[hidden] { display: none !important; }
.members-wrap { display: flex; flex-direction: column; flex: 1 1 auto; min-height: 0; }
.members-head { display: flex; flex: none; align-items: center; justify-content: space-between; max-height: 0; margin: 0; overflow: hidden; opacity: 0;
  color: var(--ink-dim); font-size: 10px; letter-spacing: .1em; text-transform: uppercase;
  transition: max-height var(--med) var(--ease), opacity var(--fast), margin var(--med) var(--ease); }
.side.expanded .members-head { max-height: 24px; margin-bottom: 6px; opacity: 1; }
.members { display: flex; flex-direction: column; min-height: 0; overflow: hidden; scrollbar-width: thin; }
.side.expanded .members { flex: 1 1 auto; gap: 2px; overflow-y: auto; }
.member { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; height: 34px; flex: none; margin-top: -8px; padding: 0 0 0 6px;
  border-radius: 12px; animation: fade var(--med) ease backwards;
  transition: height var(--med) var(--ease), margin var(--med) var(--ease), opacity var(--fast), background var(--fast), padding var(--med) var(--ease); }
.member.rank-1 { margin-top: 0; }
.side.expanded .member { height: 44px; margin-top: 0; padding: 0 6px; }
.side.expanded .member:hover, .side.expanded .member:focus-within { background: #ffffff12; }
.side:not(.expanded) .member.extra { height: 0; margin: 0; opacity: 0; overflow: hidden; pointer-events: none; }
.member-avatar { position: relative; display: grid; place-items: center; width: 34px; height: 34px; flex: none; overflow: hidden;
  border: 2px solid #0b0d12; border-radius: 50%; background: #2b3246; color: #dce5f7; font-size: 12px; font-weight: 700;
  transition: border-color var(--med); }
.member.rank-1 .member-avatar { border-color: #fbbf24; }
.member.rank-2 .member-avatar { border-color: #cbd5e1; }
.member.rank-3 .member-avatar { border-color: #c08457; }
.member-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.member-avatar-fallback { position: relative; z-index: 1; }
.member-avatar.has-image .member-avatar-fallback { display: none; }
.member-name { flex: 1 1 auto; min-width: 0; padding: 3px 10px; overflow: hidden; border-radius: 999px; background: #ffffff12; color: #dce5f7;
  font-size: 12px; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; opacity: 0; transition: opacity var(--fast); }
.side.expanded .member-name { opacity: 1; transition: opacity var(--med) ease .06s; }
/* Volume and actions slide in beside the name when the row is hovered or focused. */
.member-vol { display: flex; align-items: center; gap: 6px; flex: none; width: 0; overflow: hidden; opacity: 0;
  transition: width var(--med) var(--ease), opacity var(--fast); }
.member-actions { display: flex; flex: none; gap: 1px; width: 0; overflow: hidden; opacity: 0;
  transition: width var(--med) var(--ease), opacity var(--fast); }
.side.expanded .member:hover .member-vol, .side.expanded .member:focus-within .member-vol { width: 84px; opacity: 1; }
.side.expanded .member:hover .member-actions, .side.expanded .member:focus-within .member-actions { width: 74px; opacity: 1; }
.member-range { width: 46px; flex: none; }
.member-vol-value { width: 28px; flex: none; color: var(--ink-dim); font-size: 10px; text-align: right; font-variant-numeric: tabular-nums; }
.members-more { display: grid; place-items: center; width: 34px; height: 34px; margin: -8px 0 0 6px; flex: none;
  border: 2px solid #0b0d12; border-radius: 50%; background: #4f46e5; color: #fff; font-size: 12px; font-weight: 700;
  max-height: 34px; transition: max-height var(--med) var(--ease), opacity var(--fast), margin var(--med) var(--ease); }
.side.expanded .members-more { max-height: 0; margin: 0; opacity: 0; overflow: hidden; border-width: 0; }

/* Settings */
.settings { flex: 1 1 auto !important; min-height: 0; border-top: 1px solid #ffffff1f; padding-top: 8px; }
.side.expanded .settings { margin-top: 2px; }
.settings-row { display: grid; grid-template-columns: 1fr 64px; gap: 8px; margin-top: 8px; }
.nss-notifications { display: grid !important; grid-template-columns: 1fr auto; align-items: center; margin-top: 10px; }
.nss-notifications-toggle { position: absolute; opacity: 0; pointer-events: none; }
.nss-notifications-track { position: relative; width: 38px; height: 20px; border: 1px solid #ffffff38; border-radius: 999px; background: #ffffff1a; cursor: pointer; transition: background var(--fast), border-color var(--fast); }
.nss-notifications-track::after { content: ''; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: #fff; transition: transform var(--med) var(--ease); }
.nss-notifications-toggle:checked + .nss-notifications-track { border-color: #34d399; background: #34d39955; }
.nss-notifications-toggle:checked + .nss-notifications-track::after { transform: translateX(18px); }
.nss-notifications-toggle:focus-visible + .nss-notifications-track { outline: 2px solid #fff; outline-offset: 2px; }
.nss-rail { display: none; grid-template-columns: 34px; gap: 5px; justify-content: center; max-height: 0; margin: 0 6px; opacity: 0; overflow: hidden;
  transition: max-height var(--med) var(--ease), opacity var(--fast), margin var(--med) var(--ease); }
.nss-rail.nss-active { max-height: 151px; margin: 2px 6px; opacity: 1; }
.side:not(.expanded) .nss-rail.nss-active { display: grid; }
.side.expanded .nss-rail { display: none; }
.side:not(.expanded) .settings[data-section="settings"] { display: none !important; }
.nss-rail-button { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 1px solid #ffffff38; border-radius: 50%; background: #ffffff12; color: #fff; }
.nss-rail-button .icon { width: 18px; height: 18px; }
.nss-rail-button:hover { background: #ffffff26; }
.nss-rail-button.on { border-color: #34d399; background: #34d39955; }

/* Private messages */
.private-wrap { flex: 1 1 auto !important; min-height: 0; overflow-y: auto; }
.private-list { display: flex; flex-direction: column; gap: 4px; }
.private-message-entry { width: 100%; padding: 8px 10px; overflow: hidden; border-radius: 10px; background: #ffffff10; color: #fff;
  font-size: 12px; text-align: left; text-overflow: ellipsis; white-space: nowrap; }
.private-message-entry:hover { background: #ffffff1d; }
.private-empty { padding: 10px 4px; color: var(--ink-dim); font-size: 12px; }
.setting { display: flex; flex-direction: column; gap: 4px; min-width: 0; color: var(--ink-dim); font-size: 11px; }
.cam-width-setting { display: grid !important; grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
.cam-width-setting > span { grid-column: 1 / -1; }
.cam-width-setting output { min-width: 38px; text-align: right; color: var(--ink); }

/* Media buttons: icon only on the rail, icon + label when the panel is open */
.media { display: flex; flex-direction: column; gap: 4px; padding-top: 8px; border-top: 1px solid #ffffff1f; }
.media-self { display: flex; flex-direction: column; gap: 4px; animation: pop var(--med) var(--ease) backwards; }
.media-btn { display: flex; align-items: center; justify-content: flex-start; gap: 0; width: 34px; height: 34px; overflow: hidden;
  border: 1px solid var(--line); border-radius: 999px; background: #ffffff12; color: #fff; text-decoration: none; cursor: pointer;
  transition: width var(--med) var(--ease), background var(--fast), border-color var(--fast), transform var(--fast) var(--ease), opacity var(--fast); }
.media-btn:hover { background: #ffffff26; }
.media-btn:active { transform: scale(.96); }
.media-btn:disabled { opacity: .4; cursor: default; transform: none; }
.media-btn.on { border-color: #ff5468; background: #dc2626; box-shadow: 0 0 12px #dc262666; }
.media-btn > .icon { width: 32px; height: 32px; padding: 8px; flex: none; }
.media-btn .lbl { padding-right: 14px; font-size: 12px; white-space: nowrap; opacity: 0; transition: opacity var(--fast); }
.side.expanded .media-btn { width: 168px; }
.side.expanded .media-btn .lbl { opacity: 1; transition: opacity var(--med) ease .08s; }

/* Speaking pills (top right) */
.speaking { position: fixed; z-index: 35; top: 10px; right: 10px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
  max-width: min(320px, calc(100vw - 20px)); pointer-events: none; }
.speaking-pill { display: inline-flex; align-items: center; gap: 6px; max-width: 200px; padding: 5px 12px 5px 9px; border: 1px solid #000; border-radius: 999px;
  background: #ffffff14; color: #dce5f7; font-size: 11px; font-weight: 600; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
  animation: slide-in var(--med) var(--ease) backwards; transition: opacity 180ms ease, transform 180ms ease; }
.speaking-pill .icon { color: #4ade80; font-size: 13px; }
.speaking-pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.speaking-pill.leaving { opacity: 0; transform: translateX(10px); }

/* Back from the native page */
.native-back { position: fixed; z-index: 2147483647; left: 50%; bottom: 18px; display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px 10px 14px;
  transform: translateX(-50%); border: 1px solid #ffffff55; border-radius: 999px; background: #101522ee; color: #fff; font-size: 13px;
  box-shadow: 0 10px 30px #000a; animation: pop var(--med) var(--ease) backwards; }
.native-back:hover { background: #1b2540; }

/* ===== Chat overlay ===== */
.cams { grid-area: cams; position: relative; z-index: 1; width: var(--cams-width, 100%); max-width: 100%; justify-self: start; align-self: stretch; min-width: 0; min-height: 0; padding: 8px 8px 8px 16px; overflow: hidden; }
.chat { position: absolute; z-index: 5; top: 54px; right: 10px; bottom: 10px; display: flex; flex-direction: column; gap: 8px;
  width: min(340px, 40vw); padding: 10px; overflow: hidden; pointer-events: none; }
.log { flex: 1; display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 12px; padding: 8px 4px; overflow: auto;
  pointer-events: none; scrollbar-width: none; }
.log::-webkit-scrollbar { display: none; }
.msg { align-self: flex-end; display: flex; align-items: flex-end; gap: 9px; max-width: 85%; overflow-wrap: anywhere;
  animation: rise var(--med) var(--ease) backwards; transition: opacity .35s ease, transform .35s ease; }
.msg.expiring { opacity: 0; transform: translateY(-6px) scale(.98); }
.msg-avatar { position: relative; display: grid; place-items: center; flex: 0 0 40px; width: 40px; height: 40px; overflow: hidden;
  border-radius: 50%; background: #2b3246; color: #dce5f7; font-size: 12px; font-weight: 700; }
.msg-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.msg-avatar.has-image .msg-avatar-fallback { display: none; }
.msg-body { display: flex; flex-direction: column; align-items: flex-end; min-width: 0; max-width: calc(100% - 49px); padding: 7px;
  border: 1px solid #ffffff14; border-radius: 17px; background: #101522d9; box-shadow: 0 4px 14px #0009; }
.msg-name { margin: 0 0 4px; padding: 0 5px; border-radius: 999px; color: #d3def3; font-size: 11px; font-weight: 600; }
.msg-text { display: block; max-width: 100%; padding: 9px 12px; overflow-wrap: anywhere; white-space: pre-wrap; border-radius: 14px 14px 4px 14px;
  background: #242c3c; color: var(--ink); font-size: clamp(16px, calc(1rem + .3vw), 18px); line-height: 1.45; }
.msg-thumbnails { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; max-width: 100%; }
.msg-thumbnail-link { display: block; max-width: 100%; overflow: hidden; border-radius: 10px; }
.msg-thumbnail { display: block; width: auto; height: auto; max-width: min(220px, 100%); max-height: 180px; object-fit: cover; }
.msg.system { align-self: center; justify-content: center; width: 100%; }
.msg.system .msg-body { align-items: center; max-width: 100%; padding: 0; border: 0; background: transparent; box-shadow: none; }
.msg.system .msg-name { color: #7f8ba3; }
.msg.system .msg-text { padding: 2px 8px; background: transparent; color: var(--ink-dim); font-size: 12px; text-align: center; }

/* ===== Message box ===== */
.dock { --room-accent: #60a5fa; --room-accent-secondary: #8b5cf6;
  position: fixed; z-index: 100; display: flex; flex-direction: column; gap: 8px; width: 420px; max-width: calc(100vw - 16px); padding: 12px; overflow: hidden;
  border: 1px solid #ffffff52; border-radius: 20px; visibility: hidden; opacity: 0; transform: translateY(10px) scale(.97); pointer-events: none;
  background:
    radial-gradient(120% 90% at 15% 0%, color-mix(in srgb, var(--room-accent) 42%, #ffffff55), transparent 48%),
    radial-gradient(90% 80% at 92% 100%, color-mix(in srgb, var(--room-accent-secondary) 34%, transparent), transparent 55%),
    linear-gradient(145deg, color-mix(in srgb, var(--room-accent) 18%, #ffffff24), color-mix(in srgb, var(--room-accent-secondary) 10%, #ffffff0d) 38%, #0b1020cc 78%);
  box-shadow: inset 0 1px 1px #ffffff80, inset 0 -1px 1px #ffffff18, 0 18px 45px #000b;
  backdrop-filter: blur(26px) saturate(180%) contrast(108%); -webkit-backdrop-filter: blur(26px) saturate(180%) contrast(108%);
  transition: opacity var(--fast) ease, transform var(--med) var(--ease), visibility 0s linear var(--med); }
.dock.active { visibility: visible; opacity: 1; transform: none; pointer-events: auto; transition-delay: 0s; }
.dock-drag-handle { width: 44px; height: 6px; flex: 0 0 6px; margin: -4px auto -2px; border-radius: 999px;
  background: #ffffff55; box-shadow: 0 1px 3px #0008; cursor: grab; touch-action: none; }
.dock-drag-handle.dragging { cursor: grabbing; background: #ffffff88; }
.shortcut-pills, .mention-pills { display: flex; flex-wrap: wrap; gap: 6px; }
.mention-pills { max-height: 96px; overflow: auto; }
.dock form { width: 100%; }
.chat-input { width: 100%; height: 46px; padding: 10px 16px; border: 1px solid #000; border-radius: 999px;
  background: linear-gradient(180deg, #08090b, #000); box-shadow: inset 0 1px 2px #ffffff18, 0 3px 12px #0008; color: #fff; font-size: 17px;
  transition: box-shadow var(--fast); }
.chat-input:focus { outline: none; box-shadow: inset 0 1px 2px #ffffff18, 0 0 0 2px color-mix(in srgb, var(--room-accent) 70%, #fff), 0 3px 12px #0008; }

/* D&D action cards: one parchment frame, tinted by what happened */
.rpg-card { --accent: #d9b45b; --accent-dim: #8a6d2f; --bg1: #3a2c18; --bg2: #241b10; --bg3: #17120c;
  align-self: flex-end; width: min(100%, 272px); padding: 12px 14px 13px; box-sizing: border-box;
  border: 1px solid var(--accent-dim); border-radius: 12px; color: #f1e4c3;
  font-family: Georgia, 'Palatino Linotype', Palatino, serif;
  background: radial-gradient(120% 90% at 0% 0%, var(--bg1) 0%, var(--bg2) 55%, var(--bg3) 100%);
  box-shadow: inset 0 0 0 3px var(--bg3), inset 0 0 0 4px var(--accent-dim), 0 8px 22px #0009;
  transition: opacity .35s ease, transform .35s ease; animation: pop var(--med) var(--ease) backwards; }
.rpg-card[data-tone=combat] { --accent: #f08a7e; --accent-dim: #8a3b34; --bg1: #40201c; --bg2: #2a1613; --bg3: #1a0e0c; }
.rpg-card[data-tone=relic]  { --accent: #c4a5ff; --accent-dim: #5f45a0; --bg1: #30214a; --bg2: #1f1633; --bg3: #130d20; }
.rpg-card[data-tone=bank]   { --accent: #7ee0ab; --accent-dim: #2f7a52; --bg1: #1c3526; --bg2: #14261b; --bg3: #0d1912; }
.rpg-card[data-tone=heal]   { --accent: #74d9d1; --accent-dim: #2c7a76; --bg1: #173433; --bg2: #102525; --bg3: #0a1717; }
.rpg-card[data-tone=warn]   { --accent: #f3ac5a; --accent-dim: #8a5a1f; --bg1: #3d2a14; --bg2: #291c0d; --bg3: #181007; }
.rpg-card[data-tone=sheet]  { --accent: #e6c97a; --accent-dim: #8a6d2f; }
.rpg-card.expiring, .room-card.expiring, .youtube-card.expiring { opacity: 0; transform: translateY(-6px) scale(.98); }
.icon.inline { display: inline-block; width: 1.05em; height: 1.05em; vertical-align: -.17em; margin: 0 .1em; }
.dnd-big b .icon.inline { width: .8em; height: .8em; vertical-align: -.05em; }
.dnd-head { display: flex; align-items: center; gap: 11px; padding-bottom: 9px; border-bottom: 1px solid var(--accent-dim); }
.dnd-die { display: grid; place-items: center; width: 34px; height: 34px; flex: 0 0 34px; color: var(--accent); }
.dnd-die svg { width: 100%; height: 100%; fill: #ffffff10; stroke: currentColor; stroke-width: 1.2; stroke-linejoin: round; }
.dnd-die.rolling svg { animation: dnd-roll 1.1s cubic-bezier(.4, 0, .3, 1) infinite; }
@keyframes dnd-roll { 0% { transform: rotate(0); } 60% { transform: rotate(300deg) scale(1.08); } 100% { transform: rotate(360deg); } }
.dnd-title { display: flex; flex-direction: column; min-width: 0; }
.dnd-title b { color: var(--accent); font-size: 15px; letter-spacing: .16em; text-transform: uppercase; }
.dnd-title small { color: #bba983; font-size: 11px; font-style: italic; }
.dnd-hero { display: flex; align-items: baseline; flex-wrap: wrap; gap: 3px 8px; margin-top: 9px; }
.dnd-name { color: #fff3d6; font-size: 14px; font-weight: 700; overflow-wrap: anywhere; }
.dnd-class { color: #bba983; font-size: 11px; font-style: italic; }
.dnd-via { color: #8f8062; font-size: 10px; font-style: italic; }
.dnd-level { margin-left: auto; padding: 1px 7px; border: 1px solid var(--accent-dim); border-radius: 999px;
  color: var(--accent); font-size: 11px; font-weight: 700; letter-spacing: .06em; }
.dnd-body { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
.dnd-lead { color: #fff3d6; font-size: 15px; font-weight: 700; overflow-wrap: anywhere; }
.dnd-note { color: #d8c9a4; font-size: 13px; line-height: 1.4; overflow-wrap: anywhere; }
.dnd-note.cmd { color: var(--accent); font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; }
.dnd-note.waiting { color: #bba983; font-size: 12px; font-style: italic; }
.dnd-note.label { margin: 2px 0 -4px; color: #bba983; font-size: 10px; letter-spacing: .14em; text-transform: uppercase; }
.dnd-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.dnd-chip { padding: 2px 9px; border: 1px solid var(--accent-dim); border-radius: 999px; background: #0004;
  color: #f1e4c3; font-size: 12px; white-space: nowrap; }
.dnd-chip.relic { border-color: #8d6fd6; background: #3a2a5c66; color: #eadcff; }
.dnd-big { display: flex; align-items: baseline; gap: 8px; }
.dnd-big b { color: var(--accent); font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; }
.dnd-big small { color: #bba983; font-size: 12px; font-style: italic; }
.dnd-big.hit b { color: #ff9a8c; }
.dnd-big.heal b { color: #8defbd; }
.dnd-big.bank b, .dnd-big.gold b { color: #f0d58a; }
.dnd-big.warn b { color: #f3ac5a; }
.dnd-stamp { align-self: flex-start; padding: 1px 9px; border: 2px solid currentColor; border-radius: 4px;
  font-size: 12px; font-weight: 800; letter-spacing: .2em; transform: rotate(-3deg); }
.dnd-stamp.hit { color: #8defbd; }
.dnd-stamp.miss { color: #ff9a8c; }
.dnd-ribbon { padding: 4px 9px; border-radius: 6px; background: var(--accent-dim); color: #fff3d6;
  font-size: 11px; font-weight: 700; letter-spacing: .1em; text-align: center; }
.dnd-ribbon.gold { background: linear-gradient(90deg, #8a6d2f, #c9a24a, #8a6d2f); color: #1a1208; }
.dnd-ribbon.danger { background: #8a3b34; }
.dnd-ribbon.warn { background: #8a5a1f; }
.dnd-ribbon.relic { background: #5f45a0; }
.dnd-bar { display: grid; grid-template-columns: 38px 1fr auto; align-items: center; gap: 8px; font-size: 11px; }
.dnd-bar small { color: #bba983; letter-spacing: .08em; text-transform: uppercase; }
.dnd-bar b { color: #f1e4c3; font-variant-numeric: tabular-nums; font-weight: 600; }
.dnd-track { display: block; height: 8px; overflow: hidden; border-radius: 999px; background: #0008; }
.dnd-track i { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #3fae6a, #7ee0b0); }
.dnd-bar.boss .dnd-track i { background: linear-gradient(90deg, #a32f2f, #ff8a7a); }
.dnd-bar.low .dnd-track i { background: linear-gradient(90deg, #b8741f, #f3ac5a); }
.dnd-bar.cooldown { grid-template-columns: 1fr; }
.dnd-track i.drain { width: 100%; background: var(--accent); animation: dnd-drain linear forwards; }
.dnd-track i { transition: width .5s var(--ease); }
@keyframes dnd-drain { from { width: 100%; } to { width: 0; } }
.dnd-stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.dnd-stat { display: flex; flex-direction: column; align-items: center; padding: 6px 0 5px; border: 1px solid var(--accent-dim);
  border-radius: 8px; background: #0004; }
.dnd-stat small { color: #bba983; font-size: 10px; letter-spacing: .14em; }
.dnd-stat b { color: #fff3d6; font-size: 19px; font-variant-numeric: tabular-nums; }

/* Join / exit cards */
.room-card { align-self: flex-end; display: flex; align-items: center; gap: 10px; box-sizing: border-box;
  max-width: min(100%, 272px); padding: 8px 12px; border: 1px solid #8a6d2f; border-left: 4px solid #3f8f5f;
  border-radius: 10px; background: linear-gradient(90deg, #241b10, #17120c); color: #f1e4c3;
  font-family: Georgia, 'Palatino Linotype', Palatino, serif; box-shadow: 0 4px 14px #0009; transition: opacity .35s ease, transform .35s ease; animation: pop var(--med) var(--ease) backwards; }
.room-card[data-kind=quit] { border-left-color: #b5604a; }
.room-card[data-kind=beacon] { border-left-color: #e0a63a; }
.room-card[data-kind=beacon-off] { border-left-color: #6b7280; }
.room-icon { display: grid; place-items: center; flex: 0 0 auto; width: 30px; height: 30px; border-radius: 50%;
  background: #3f8f5f33; color: #7ee0ab; font-size: 17px; }
.room-card[data-kind=quit] .room-icon { background: #b5604a33; color: #f0a08c; }
.room-card[data-kind=beacon] .room-icon { background: #e0a63a33; color: #f3c46a; }
.room-card[data-kind=beacon-off] .room-icon { background: #6b728033; color: #9ca3af; }
.room-text { display: flex; flex-direction: column; min-width: 0; }
.room-text b { color: #fff3d6; font-size: 14px; overflow-wrap: anywhere; }
.room-text small { color: #bba983; font-size: 11px; font-style: italic; }
.room-party { flex: 0 0 auto; margin-left: auto; padding: 1px 8px; border: 1px solid #8a6d2f; border-radius: 999px;
  color: #d9b45b; font-size: 11px; font-variant-numeric: tabular-nums; }
.room-party { display: inline-flex; align-items: center; gap: 4px; }

.youtube-card { align-self: flex-end; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center;
  gap: 10px; box-sizing: border-box; max-width: min(100%, 272px); padding: 9px 12px;
  border: 1px solid #8e3434; border-left: 4px solid #ff3347; border-radius: 10px;
  background: linear-gradient(90deg, #2b1719, #17120c); color: #fff3d6;
  box-shadow: 0 4px 14px #0009; transition: opacity .35s ease, transform .35s ease; animation: pop var(--med) var(--ease) backwards; }
.youtube-icon { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #ff334722; color: #ff5468; font-size: 15px; }
.youtube-text { display: flex; flex-direction: column; min-width: 0; }
.youtube-text b { color: #fff3d6; font-size: 13px; }
.youtube-text small { color: #d9c2b8; font-size: 11px; overflow-wrap: anywhere; }
.youtube-link { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; color: #fff; font-size: 14px; text-decoration: none; transition: background var(--fast); }
.youtube-link:hover { background: #ffffff22; }

/* ===== Cameras ===== */
.cam { position: absolute; z-index: 2; box-sizing: border-box; max-width: 100%; max-height: 100%; padding: 2px; overflow: visible; border: 1px solid #0007; border-radius: var(--cam-radius); background: #000;
  animation: pop var(--slow) var(--ease) backwards;
  transition: left var(--slow) var(--ease), top var(--slow) var(--ease), width var(--slow) var(--ease), height var(--slow) var(--ease), box-shadow var(--med) ease; }
.cams.resizing .cam { transition: box-shadow var(--med) ease; }
.cams.relayout .cam { transition: none; }
.cam video { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: calc(var(--cam-radius) - 3px); }
.cam.voice-speaking { z-index: 2; box-shadow: inset 0 0 0 3px #fff, inset 0 0 22px 6px #4ade8099; }
.cam-bottom-controls { position: absolute; z-index: 3; right: 8px; bottom: 8px; display: flex; align-items: center; max-width: calc(100% - 16px); }
.cam-bottom-controls .nick { min-width: 12px; }
.cam .nick { --role-color: transparent; position: relative; width: max-content; max-width: 100%; padding: 4px 12px;
  display: flex; align-items: center; gap: 6px; overflow: visible; border: 1px solid var(--role-color); border-radius: 999px; background: #0006; color: #fff; font-size: 11px; font-weight: 500;
  backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); opacity: 1; transition: opacity var(--med), border-color var(--med); }
.cam:hover .nick, .cam:focus-within .nick { opacity: .1; }
.cam-name { width: 100%; min-width: 12px; overflow-wrap: anywhere; white-space: normal; }
.cam-muted { display: inline-grid; flex: none; place-items: center; color: #ef4444; }
.cam-muted[hidden] { display: none; }
.cam-muted .icon { width: 16px; height: 16px; stroke-width: 2.5; }
.nick.role-owner { --role-color: #fbbf24; }
.nick.role-super { --role-color: #c084fc; }
.nick.role-mod { --role-color: #60a5fa; }
.nick.role-operator { --role-color: #34d399; }
.cam-vote { position: absolute; z-index: 1; top: 10px; right: 10px; width: 38px; height: 38px; font-size: 20px; opacity: 0; pointer-events: none; transform: scale(.9);
  transition: opacity var(--fast), transform var(--med) var(--ease), background var(--fast), color var(--fast); }
.cam-vote .icon { opacity: .65; transition: opacity var(--fast), transform var(--med) var(--ease); }
.cam-vote.downvote { color: #fca5a5; }
.cam-vote.downvote .icon { transform: rotate(180deg); }
.cam-hover-controls { position: absolute; z-index: 4; right: 8px; bottom: 8px; display: flex; flex: none; align-items: center; gap: 5px; opacity: 0; pointer-events: none;
  transform: translateY(4px); transition: opacity var(--fast), transform var(--med) var(--ease); }
.cam-hover-controls[hidden] { display: none; }
.cam-hover-actions { display: flex; gap: 4px; }
.cam-hover-actions .ibtn.glass { width: 28px; height: 28px; font-size: 14px; border-width: 1px; }
.cam-moderation-actions { position: absolute; z-index: 5; right: 8px; bottom: 47px; display: flex; gap: 4px;
  opacity: 0; pointer-events: none; transform: translateY(4px); transition: opacity var(--fast), transform var(--med) var(--ease); }
.cam-moderation-actions[hidden] { display: none; }
.cam-moderation-actions .cam-moderation { width: 28px; height: 28px; font-size: 14px; border-width: 1px; }
.cam:hover .cam-moderation-actions, .cam:focus-within .cam-moderation-actions { opacity: 1; pointer-events: auto; transform: none; }
.cam-hover-volume { display: flex; align-items: center; width: 72px; height: 28px; padding: 0 7px; border: 1px solid #ffffff99; border-radius: 999px;
  background: #101522cc; backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); }
.cam:hover .cam-vote, .cam:focus-within .cam-vote { opacity: 1; pointer-events: auto; transform: none; }
.cam:hover .cam-hover-controls, .cam:focus-within .cam-hover-controls { opacity: 1; pointer-events: auto; transform: none; }

/* ===== Narrow windows ===== */
@media (max-width: 900px) {
  .chat { top: 50px; right: 8px; bottom: 8px; width: min(340px, 75vw); }
  .cams { padding: 8px 8px 8px 16px; }
  :host { --panel: 280px; }
}
@media (hover: none) {
  .cam-vote, .cam-hover-controls, .cam-moderation-actions { opacity: 1; pointer-events: auto; transform: none; }
  .member-actions { width: 74px; opacity: 1; }
}
/* Short motion only: people who ask for less motion get state changes without the travel. */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; transition-delay: 0s !important; }
  .dnd-track i.drain { animation: none; width: 100%; }
}
`;
