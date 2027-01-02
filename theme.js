// Edit this file to restyle the UI. Reload the extension, then the room.
// Sections: tokens → controls → side panel → chat → message box → game cards → cameras.
window.__SUI_THEME = `
/* ===== Tokens ===== */
.app{caret-color:transparent}
.app :is(input,textarea,[contenteditable="true"]){caret-color:auto}
.chat-duration-setting{display:grid;gap:7px;padding:10px;border:1px solid #ffffff19;border-radius:10px;background:#ffffff08;margin-bottom:8px;color:var(--ink)}
.chat-duration-header{display:flex;align-items:center;justify-content:space-between;gap:8px}
.chat-duration-value{font-variant-numeric:tabular-nums;color:#efc477}
.chat-duration-range{width:100%;accent-color:#e8edf6;margin:0}
.chat-duration-setting small{color:var(--ink-dim);font-size:11px}

:host { all: initial;
  --ease: cubic-bezier(.22, .9, .3, 1);   /* quick start, soft landing */
  --fast: 140ms; --med: 240ms; --slow: 420ms;
  --ink: #e8eaf0; --ink-dim: #9aa3b5; --line: #ffffff24;
  --accent: #60a5fa; --danger: #ef4444;
  --rail: min(62px, 40vw); --panel: min(304px, 60vw); --room-gap: 5px;
  --cam-radius: 16px; }
[hidden] { display: none !important; }
*, *::before, *::after { box-sizing: border-box; }
/* The collapsed rail always owns a viewport strip. The expanded panel
   intentionally floats above the stage without changing camera geometry. */
.app { --room-inset: 0px; --room-side-inset: 0px; position: fixed; inset: 0; z-index: 2147483647; display: block; padding: 0; overflow: hidden;
  background: rgba(11, 13, 18, .82); color: var(--ink);
  font: 14px/1.35 system-ui, -apple-system, 'Segoe UI', sans-serif; }
.room-stage {
  --fallback-left: calc(var(--rail) + var(--room-gap));
  --stage-left: max(var(--fallback-left), var(--measured-left, 0px));
  position: absolute; top: 0; right: var(--room-side-inset); bottom: var(--room-inset); left: var(--stage-left);
  min-width: 0; min-height: 0; overflow: hidden; contain: paint; isolation: isolate;
}
/* A real, fixed-width reservation persists in both sidebar states.
   Its child can grow over the stage, but can never make the stage narrower. */
.rail-slot { position: absolute; left: 0; top: 0; bottom: var(--room-inset);
  width: var(--rail); min-width: 0; min-height: 0; z-index: 40; overflow: visible; }
.app.off { display: none; }
button, input, summary { font: inherit; color: inherit; }
button { padding: 0; border: 0; background: none; cursor: pointer; }
:focus-visible { outline: 2px solid color-mix(in srgb, var(--accent) 75%, #fff); outline-offset: 2px; }

@keyframes fade { from { opacity: 0; } }
@keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.97); } }
@keyframes slide-in { from { opacity: 0; transform: translateX(10px); } }
@keyframes rise { from { opacity: 0; transform: translateY(12px) scale(.98); max-height: 0; } to { max-height: 360px; } }
@keyframes shake { 20%, 60% { transform: translateX(-4px); } 40%, 80% { transform: translateX(4px); } }
/* @keyframes eq { 0%, 100% { transform: scaleY(.3); } 50% { transform: scaleY(1); } } */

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
  border-color: #ffffff99; }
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
  position: absolute; z-index: 40; top: 0; bottom: 0; left: 0; width: 100%; min-width: 0; min-height: 0;
  display: flex; flex-direction: column; gap: 10px; padding: 8px; overflow: hidden; isolation: isolate;
  border: 1px solid #000e; border-radius: 0 20px 20px 0;
  background: rgba(0, 0, 0, .8);
  box-shadow: inset 0 1px 1px #ffffff70, inset 0 -1px 1px #000, inset 1px 0 1px #ffffff24;
  transition: box-shadow var(--med) ease, background var(--slow) ease; }
.side.expanded { width: var(--panel);
  background: rgba(0, 0, 0, .8);
  box-shadow: inset 0 1px 1px #ffffff55, inset 0 -1px 1px #000, inset 1px 0 1px #ffffff18; }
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
.yt-now-wrap { position: relative; min-width: 0; }
.yt-now-wrap.can-manage .yt-now { padding-right: 30px; }
.yt-now-close { position: absolute; top: 0; right: 0; color: var(--ink-dim); background: #171922; z-index: 1; }
.yt-now-close:not(:disabled):hover { color: #fff; background: #a23742; }
.yt-now-close:disabled, .yt-remove:disabled { opacity: .4; cursor: default; }
.yt-thumb { position: relative; display: block; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 8px;
  background: #1b2030; }
.yt-thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.yt-thumb.sm { width: 56px; flex: none; border-radius: 6px; }
/* .yt-eq { position: absolute; left: 5px; bottom: 5px; display: flex; align-items: flex-end; gap: 2px; width: 14px; height: 12px;
  padding: 2px 3px; box-sizing: content-box; border-radius: 4px; background: #000a; margin: -2px -3px; }
.yt-eq i { flex: 1; height: 100%; border-radius: 1px; background: #fff; transform-origin: bottom; animation: eq 900ms ease-in-out infinite; }
.yt-eq i:nth-child(2) { animation-delay: -300ms; } .yt-eq i:nth-child(3) { animation-delay: -600ms; } */
.yt-meta { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.yt-now-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 12.5px; line-height: 1.25; }
.yt-now-time { color: var(--ink-dim); font-size: 11px; font-variant-numeric: tabular-nums; }
.yt-bar { height: 3px; overflow: hidden; border-radius: 999px; background: #ffffff26; }
.yt-bar i { display: block; height: 100%; border-radius: inherit; background: #ff3d5a; transform-origin: left; transform: scaleX(0);
  transition: transform .3s linear; }
.yt-add { display: flex; gap: 6px; }
.yt-status{display:block;color:var(--ink-dim);font-size:11px;line-height:1.35;overflow-wrap:anywhere}.yt-status:empty{display:none}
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
.side.expanded .members-head { max-height: 35px; margin-bottom: 6px; opacity: 1; }
.members-head { gap: 5px; }
.member-filter { min-width: 0; max-width: 106px; height: 27px; padding: 2px 5px; border: 1px solid #ffffff25; border-radius: 6px; background: #141a23; color: var(--ink); font: 11px system-ui,sans-serif; text-transform:none; letter-spacing:0; }
.member-filter option { background: #141a23; color: var(--ink); }
.member-empty { display: none; padding: 8px 5px; color: var(--ink-dim); font-size: 11px; }
.side.expanded .member-empty:not([hidden]) { display: block; }
.members { display: flex; flex-direction: column; min-height: 0; overflow: hidden; scrollbar-width: thin; }
.side.expanded .members { flex: 1 1 auto; gap: 2px; overflow-y: auto; }
.member { position: relative; display: flex; align-items: center; gap: 10px; width: 100%; height: 34px; flex: none; margin-top: -8px; padding: 0 0 0 6px;
  border-radius: 12px; animation: fade var(--med) ease backwards;
  transition: height var(--med) var(--ease), margin var(--med) var(--ease), opacity var(--fast), background var(--fast), padding var(--med) var(--ease); }
.member.first-visible { margin-top: 0; }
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
.member-header{display:flex;align-items:center;gap:4px;width:100%;min-width:0}
.member-toggle{display:flex;align-items:center;gap:5px;min-width:0;flex:1;cursor:pointer;border:0;padding:0;background:none;color:inherit;text-align:left}
.member-toggle:focus-visible{outline:2px solid var(--room-accent);outline-offset:2px;border-radius:8px}
.member-chevron{display:grid;place-items:center;width:13px;flex:none;color:var(--ink-dim)}
.member-chevron .icon{width:12px;height:12px;transition:transform .15s ease}
.member-toggle.self-member .member-chevron{visibility:hidden}
.member-open .member-chevron .icon{transform:rotate(180deg)}
.member-vol{display:flex;align-items:center;gap:3px;flex:none}
.member-range{width:clamp(27px,4vw,48px);flex:none}
.member-vol-value{width:27px;flex:none;color:var(--ink-dim);font-size:10px;text-align:right;font-variant-numeric:tabular-nums}
.member-details{display:grid;gap:4px;padding:3px 0 3px 33px}
.member-actions,.member-moderation{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.member-moderation{border-left:1px solid #ffffff26;padding-left:5px;color:#e8a19a;gap:3px}.member-actions{gap:3px}.member-actions .ibtn.xs{width:25px;height:25px;min-width:25px}
.member-moderation .ibtn{color:inherit}
.side.expanded .member{height:auto;min-height:34px;flex-direction:column;align-items:stretch;gap:2px;padding:3px 5px}
.side.expanded .member.member-open{background:#ffffff0c;border:1px solid #ffffff13}
.side:not(.expanded) :is(.member-name,.member-chevron,.member-vol,.member-details){display:none!important}
.side:not(.expanded) .member-toggle{flex:none}
.members-more { display: grid; place-items: center; width: 34px; height: 34px; margin: -8px 0 0 6px; flex: none;
  border: 2px solid #0b0d12; border-radius: 50%; background: #4f46e5; color: #fff; font-size: 12px; font-weight: 700;
  max-height: 34px; transition: max-height var(--med) var(--ease), opacity var(--fast), margin var(--med) var(--ease); }
.side.expanded .members-more { max-height: 0; margin: 0; opacity: 0; overflow: hidden; border-width: 0; }

/* Settings: room appearance only */
.settings { flex: 1 1 auto !important; min-height: 0; padding: 10px 0; overflow-y: auto; }
.settings-row { display: flex; align-items: flex-start; gap: 14px; margin-bottom: 16px; padding: 10px; border: 1px solid #ffffff19; border-radius: 12px; background: #ffffff08; }
.setting { display: flex; flex-direction: column; gap: 6px; min-width: 0; color: var(--ink-dim); font-size: 11px; }
.background-setting,.notification-setting,.camera-info-setting { display: flex; flex-direction: column; align-items: center; gap: 6px; color: var(--ink-dim); font-size: 10px; min-width: 58px; }
.background-color,.setting-icon { width: 36px; height: 36px; padding: 3px; border: 1px solid var(--line); border-radius: 8px; background: #090b12aa; cursor: pointer; }
.background-color::-webkit-color-swatch-wrapper { padding: 1px; }
.background-color::-webkit-color-swatch { border: none; border-radius: 4px; }
.setting-icon { display: grid; place-items: center; color: var(--ink-dim); font-size: 18px; }
.setting-icon.on { color: #86efac; border-color: #34d39960; background: #34d39916; }
.setting-icon:hover { background: #ffffff16; color: #fff; }
.cam-width-setting { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; padding: 11px 10px; border: 1px solid #ffffff19; border-radius: 12px; background: #ffffff08; }
.cam-width-setting > span { grid-column: 1 / -1; color: var(--ink); }
.cam-width-setting output { min-width: 38px; text-align: right; color: var(--ink); font-variant-numeric: tabular-nums; }
.nss-rail { display: none; grid-template-columns: 34px; gap: 5px; justify-content: center; width: 44px; }
.side:not(.expanded) .nss-rail.nss-active { display: grid; }
.side:not(.expanded) .settings[data-section="settings"] { display: none !important; }
.nss-rail-button { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; border: 1px solid #ffffff38; border-radius: 50%; background: #ffffff12; color: #fff; }
.nss-rail-button .icon { width: 18px; height: 18px; }
.nss-rail-button:hover { background: #ffffff26; }
.nss-rail-button.on { border-color: #34d399; background: #34d39955; }

/* Private inbox: a stable inbox button in the header, unread avatars on the
   collapsed rail, full conversation/composer only in the open Messages tab. */
.room-heading,.side.expanded .room-heading { max-height: none; overflow: visible; }
.room-heading-rail { display: flex; flex-direction: column; align-items: center; width: 44px; flex: none; gap: 8px; }
.room-heading .room-avatar,.side.expanded .room-heading .room-avatar { width: 44px; height: 44px; margin: 0; flex: none; }
.room-info { width: auto; flex: 1 1 auto; }
.inbox-button { position: relative; display: grid; place-items: center; flex: none; width: 35px; height: 35px; border: 1px solid var(--line); border-radius: 11px; background: #ffffff0d; color: #cbd5e1; font-size: 19px; }
.inbox-button:hover,.inbox-button.has-unread { color: #fff; background: #ffffff1c; border-color: #ffffff4a; }
.pm-count { position: absolute; display: grid; place-items: center; z-index: 1; top: -4px; right: -4px; min-width: 18px; height: 18px; padding: 0 3px; border-radius: 999px; background: #f3bd57; color: #18120a; border: 1px solid #16191f; font: 800 10px/1 system-ui,sans-serif; font-variant-numeric: tabular-nums; }
.pm-tab-count { display: inline-grid; place-items: center; min-width: 15px; height: 15px; padding: 0 3px; margin-left: 3px; border-radius: 99px; background: #f3bd57; color: #18120a; font-size: 9px; font-weight: 800; }
.private-rail { display: none; }
.side:not(.expanded)[data-section="private"] .private-rail { display: flex; flex-direction: column; align-items: center; width: 44px; gap: 8px; min-height: 0; flex: 1 1 auto; overflow: hidden auto; padding: 5px 3px; scrollbar-width: none; }
.private-rail::-webkit-scrollbar { display: none; }
.pm-shortcut { display: grid; place-items: center; width: 36px; height: 36px; flex: none; border-radius: 50%; position: relative; }
.pm-shortcut:hover .pm-avatar,.pm-shortcut.selected .pm-avatar { border-color: var(--room-accent); }
.pm-shortcut.unread .pm-avatar { border-color: #f3bd57; }
.pm-shortcut.offline .pm-avatar { opacity: .55; }
.pm-overflow { display: grid; place-items: center; flex: none; width: 34px; height: 34px; color: var(--ink); font-size: 11px; font-weight: 750; border: 1px solid var(--line); background: #ffffff12; border-radius: 50%; }
.side[data-section="private"] .yt,.side[data-section="private"] .yt-rail,.side[data-section="private"] .game-scene { display: none !important; }
.side:not(.expanded) .private-wrap { display: none !important; }
.private-wrap { min-height: 0; flex: 1 1 auto !important; display: flex; flex-direction: column; overflow: hidden; padding: 2px 0; }
.pm-list-view,.pm-conversation { min-height: 0; flex: 1; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
.pm-header,.pm-conversation-head { display: flex; align-items: center; flex: none; gap: 8px; padding: 2px 2px 7px; border-bottom: 1px solid #ffffff15; }
.pm-header { justify-content: space-between; }
.pm-header-actions { display:flex; align-items:center; gap:6px; }
.pm-header b { color: var(--ink); font-size: 14px; font-weight: 700; }
.pm-new { display: inline-flex; align-items: center; gap: 4px; padding: 7px 9px; background: #ffffff12; border: 1px solid #ffffff26; border-radius: 8px; color: #fff; font-size: 11px; }
.pm-new:hover,.pm-new[aria-expanded="true"] { background: #ffffff1e; }
.pm-new .icon { font-size: 15px; }
.pm-list { display: flex; flex-direction: column; gap: 3px; min-height: 0; overflow: auto; scrollbar-width: thin; }
.pm-thread { display: flex; align-items: flex-start; text-align: left; width: 100%; gap: 8px; padding: 8px 6px; flex: none; min-width: 0; border: 1px solid transparent; border-radius: 10px; }
.pm-thread:hover,.pm-thread.selected { background: #ffffff0d; border-color: #ffffff19; }
.pm-thread.unread { background: #f3bd5712; }
.pm-avatar-wrap { display: grid; place-items: center; position: relative; flex: none; width: 36px; height: 36px; }
.pm-avatar { position: relative; display: grid; place-items: center; width: 36px; height: 36px; flex: none; overflow: hidden; border-radius: 50%; border: 2px solid #293448; background: #263244; color: #dce5f7; font: 700 12px/1 system-ui,sans-serif; }
.pm-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.pm-avatar.has-image .pm-avatar-fallback { display: none; }
.pm-thread-info,.pm-identity { display: flex; flex-direction: column; flex: 1; min-width: 0; gap: 3px; }
.pm-thread-info b,.pm-identity b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--ink); }
.pm-thread-info small { color: var(--ink-dim); font-size: 11px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pm-thread.unread .pm-thread-info small { color: #e5d2a8; }
.pm-thread-time { flex: none; color: var(--ink-dim); font-size: 9px; font-variant-numeric: tabular-nums; margin-top: 2px; }
.pm-empty { color: var(--ink-dim); padding: 12px 6px; font-size: 12px; line-height: 1.4; }
.pm-picker { display: flex; flex-direction: column; gap: 6px; flex: none; max-height: min(245px,35vh); min-height: 0; padding: 7px; border: 1px solid #ffffff26; border-radius: 10px; background: #151a23; }
.pm-search { flex: none; }
.pm-candidates { overflow: auto; min-height: 0; scrollbar-width: thin; }
.pm-candidate { display: flex; align-items: center; gap: 8px; width: 100%; padding: 5px; border-radius: 7px; text-align: left; font-size: 12px; color: var(--ink); }
.pm-candidate .pm-avatar { width: 28px; height: 28px; }
.pm-candidate span:last-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pm-candidate:hover { background: #ffffff15; }
.pm-person-avatar { flex: none; }
.pm-identity small { color: var(--ink-dim); font-size: 10px; }
.pm-identity small.online { color: #86efac; }
.pm-messages { display: flex; flex-direction: column; gap: 9px; flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: thin; padding: 6px 3px; }
.pm-start { text-align: center; margin: auto 0; }
.pm-line { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; flex: none; }
.pm-line.outgoing { align-items: flex-end; }
.pm-bubble { max-width: 90%; min-width: 0; color: #f0f3f7; font-size: 12px; line-height: 1.4; background: #202733; border: 1px solid #ffffff12; border-radius: 14px 14px 14px 5px; padding: 6px; overflow-wrap: anywhere; white-space: pre-wrap; user-select: text; }
.pm-text { padding: 11px 14px; background: #191b1f; border-radius: 8px 8px 8px 2px; }
.pm-line.outgoing .pm-text { border-radius: 8px 8px 2px 8px; }
.pm-line.outgoing .pm-bubble { background: color-mix(in srgb,var(--room-accent) 22%,#171c25); border-color: color-mix(in srgb,var(--room-accent) 30%,#252b36); border-radius: 14px 14px 5px 14px; }
.pm-time { font-size: 9px; color: var(--ink-dim); font-variant-numeric: tabular-nums; margin: 0 2px; }
.pm-compose { display: grid; grid-template-columns: minmax(0,1fr) 34px; align-items: end; gap: 6px; flex: none; border-top: 1px solid #ffffff19; padding: 8px 0 0; }
.pm-input { min-width: 0; width: 100%; min-height: 42px; max-height: 104px; resize: vertical; color: var(--ink); font: 12px/1.4 system-ui,sans-serif; border: 1px solid #ffffff25; border-radius: 10px; padding: 8px; background: #10141cdf; }
.pm-send { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; background: var(--room-accent); color: #07111b; font-size: 18px; }
.pm-send:disabled,.pm-input:disabled { opacity: .5; cursor: not-allowed; }
.pm-status { grid-column: 1 / -1; font-size: 10px; color: #e9c38b; }
.pm-status:empty { display: none; }
.side.expanded[data-section="private"] .media { flex-direction: row; flex-wrap: wrap; gap: 5px; }
.side.expanded[data-section="private"] .media .media-btn { width: 34px; }
.side.expanded[data-section="private"] .media .media-btn .lbl { display: none; }
/* Keep the inbox and composer usable on short windows; the roster and PM log scroll. */
@media (max-height: 650px) { .side { gap: 6px; } .pm-messages { gap: 6px; } }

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
.room-stage > .speaking { position: absolute; z-index: 35; top: 10px; right: 0; display: flex; flex-direction: column; align-items: flex-end; gap: 6px;
  max-width: min(320px, 100%); pointer-events: none; }
.speaking-pill { display: inline-flex; align-items: center; gap: 6px; max-width: min(200px, 100%); padding: 5px 12px 5px 9px; border: 1px solid #000; border-radius: 999px;
  background: #10141acc; color: #fff; font-size: 11px; font-weight: 600; backdrop-filter: none; -webkit-backdrop-filter: none;
  animation: slide-in var(--med) var(--ease) backwards; transition: opacity 180ms ease, transform 180ms ease; }
.speaking-pill,.msg-name,.cam-name,.member-name { text-shadow: 0 1px 2px #000c; }
.speaking-pill .icon { color: #4ade80; font-size: 13px; }
.speaking-pill span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.speaking-pill.leaving { opacity: 0; transform: translateX(10px); }

/* Back from the native page */
.native-back { position: fixed; z-index: 2147483647; left: 50%; bottom: 18px; display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px 10px 14px;
  transform: translateX(-50%); border: 1px solid #ffffff55; border-radius: 999px; background: #101522ee; color: #fff; font-size: 13px;
  box-shadow: 0 10px 30px #000a; animation: pop var(--med) var(--ease) backwards; }
.native-back:hover { background: #1b2540; }

/* ===== Chat overlay ===== */
.cams { transition:none!important; position: absolute; inset: 0 auto 0 0; z-index: 1; width: var(--cams-width, 100%); max-width: 100%; min-width: 0; min-height: 0; padding: 0; overflow: hidden; contain: paint; }
.chat { position: absolute; z-index: 5; top: 54px; right: 0; bottom: 0; display: flex; flex-direction: column; gap: 8px;
  width: min(388px, 45vw, 100%); padding: 10px; overflow: hidden; pointer-events: none; }
.log { flex: 1; display: flex; flex-direction: column-reverse; align-items: flex-end; gap: 12px; padding: 8px 7px; overflow: auto;
  pointer-events: none; scrollbar-width: none; }
.log::-webkit-scrollbar { display: none; }
.msg { --chat-avatar-size: clamp(36px, 5vw, 48px); padding: 3px; align-self: flex-end; display: flex; align-items: flex-end; gap: 9px; max-width: 85%; overflow-wrap: anywhere;
  animation: rise var(--med) var(--ease) backwards; transition: opacity .35s ease, transform .35s ease; }
.msg.expiring { opacity: 0; transform: translateY(-6px) scale(.98); }
.msg-avatar { position: relative; display: grid; place-items: center; flex: 0 0 var(--chat-avatar-size); width: var(--chat-avatar-size); height: var(--chat-avatar-size); overflow: hidden;
  border-radius: 50%; background: #2b3246; color: #dce5f7; font-size: 12px; font-weight: 700; box-shadow: 0 3px 10px #0006; }
.msg-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.msg-avatar.has-image .msg-avatar-fallback { display: none; }
.msg-body { display: flex; flex-direction: column; align-items: flex-end; min-width: 0; max-width: calc(100% - var(--chat-avatar-size) - 9px); padding: 7px;
  border: 1px solid #ffffff14; border-radius: 20px; background: #101522d9; box-shadow: 0 3px 10px #0006; }
.msg:not(.system) .msg-body,.pm-line .pm-bubble,.pm-line.outgoing .pm-bubble { /* Both stops total 80%. Only the outer shell is translucent. */
  background: linear-gradient(180deg,
    color-mix(in srgb, var(--sender-tint,#374158) 30%, black 50%),
    color-mix(in srgb, var(--sender-tint,#374158) 0%, black 80%));
}
.msg:not(.system) .msg-text,.pm-text {
  background: linear-gradient(180deg,#191b1f,#000);
}
.chat-link-card[href],.msg-text a,.pm-text a { pointer-events:auto; }
.msg-text a,.pm-text a { color:inherit; text-underline-offset:3px; }
.msg-name { max-width: 100%; overflow-wrap: anywhere; background: #30333a; margin: 0 0 4px; padding: 2px 8px; border-radius: 999px; color: #fff; font-size: 11px; font-weight: 600; }
.msg-text { display: block; max-width: 100%; padding: 13px 17px; overflow-wrap: anywhere; white-space: pre-wrap; border-radius: 14px 14px 4px 14px;
  background: #191b1f; color: var(--ink); font-size: clamp(16px, calc(1rem + .3vw), 18px); line-height: 1.45; }
.msg-thumbnails { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; max-width: 100%; }
.msg-thumbnail-link { display: block; max-width: 100%; overflow: hidden; border-radius: 10px; }
.msg-thumbnail { display: block; width: auto; height: auto; max-width: min(220px, 100%); max-height: 180px; object-fit: cover; }
.msg.system { align-self: center; justify-content: center; width: 100%; }
.msg.system .msg-body { align-items: center; max-width: 100%; padding: 0; border: 0; background: transparent; box-shadow: none; }
.msg.system .msg-name { color: #7f8ba3; }
.msg.system .msg-text { padding: 2px 8px; background: transparent; color: var(--ink-dim); font-size: 12px; text-align: center; }

/* ===== Message box ===== */
.dock { --room-accent: #60a5fa; --room-accent-secondary: #8b5cf6;
  position: absolute; z-index: 100; display: flex; flex-direction: column; gap: 8px;
  width: min(420px, 100%); max-height: 100%; min-width: 0; padding: 12px; overflow: auto;
  /* Saved dock X is viewport-relative; CSS clamps it inside the remaining stage
     immediately, including while the sidebar opens or the window shrinks. */
  left: clamp(0px, calc(var(--dock-x, 0px) - var(--stage-left)), max(0px, calc(100% - 420px)));
  border: 1px solid #ffffff52; border-radius: 20px; visibility: hidden; opacity: 0; transform: translateY(10px) scale(.97); pointer-events: none;
  background: rgba(0, 0, 0, .8);
  box-shadow: inset 0 1px 1px #ffffff80, inset 0 -1px 1px #ffffff18, 0 18px 45px #000b;
  transition: opacity var(--fast) ease, transform var(--med) var(--ease), visibility 0s linear var(--med); }
.dock.active { visibility: visible; opacity: 1; transform: none; pointer-events: auto; transition-delay: 0s; }
.dock-drag-handle { width: 44px; height: 6px; flex: 0 0 6px; margin: -4px auto -2px; border-radius: 999px;
  background: #ffffff55; box-shadow: 0 1px 3px #0008; cursor: grab; touch-action: none; }
.dock-drag-handle.dragging { cursor: grabbing; background: #ffffff88; }
.mention-pills { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; max-height: 96px; overflow: auto;
  padding: 8px; border: 1px solid #ffffff24; border-radius: 14px; background: #11151ddd; box-shadow: 0 8px 24px #0008; }
.mention-pills[hidden] { display: none; }
.mention-pills .pill.mention { display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px;
  border: 1px solid #ffffff24; border-radius: 999px; color: #f3f5f9; background: #242a35;
  box-shadow: none; font: inherit; line-height: 1.2; white-space: nowrap; cursor: pointer; }
.mention-pills .pill.mention:hover,.mention-pills .pill.mention:focus-visible { border-color: var(--room-accent); background: #343c4a; outline: none; }
.mention-nick { font-size: 12px; font-weight: 650; }
.mention-username { color: #aeb8c8; font-size: 10px; }
 .dock form { width: 100%; }
.dock .chat-composer {display:flex;align-items:center;gap:5px}
.chat-composer .chat-input {flex:1;min-width:0}
.chat-composer-actions {display:flex;align-items:center;gap:3px;flex:none}
.chat-composer-btn {display:grid;place-items:center;width:31px;height:31px;padding:0;border:1px solid #ffffff24;border-radius:10px;background:#191c23;color:#eaf0f8;font-size:18px;cursor:pointer}
.chat-composer-btn svg{width:18px;height:18px}
.chat-composer-btn:hover,.chat-composer-btn[aria-expanded=true] {background:#353b48;border-color:#ffffff70}
.chat-composer-btn[type=submit]{background:var(--room-accent,#60a5fa);color:#10141c}
.chat-emoji-picker,.chat-image-panel {background:#151922;border:1px solid #ffffff28;border-radius:12px;padding:8px;max-height:200px;overflow:auto}
.chat-emoji-picker[hidden],.chat-image-panel[hidden]{display:none}
.chat-emoji-grid {display:grid;grid-template-columns:repeat(auto-fit,minmax(28px,1fr));gap:3px}
.chat-emoji-grid .chat-composer-btn{border:0;background:transparent;width:100%;height:29px}
.chat-emoji-grid .chat-composer-btn:hover{background:#ffffff22}
.chat-emoji-label{font-size:11px;color:#aab4c4;margin:4px 0}
.chat-image-panel{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:6px}
.chat-emoji-search,.chat-image-url{width:100%;min-width:0;border-radius:8px;background:#070a10;color:#eef3fb;border:1px solid #ffffff32;padding:8px}
.chat-imgur-browse{grid-column:1/-1;color:#9cc4f2;font-size:11px;text-decoration:underline}
.chat-image-hint{grid-column:1/-1;color:#bac6d7;font-size:11px;line-height:1.4}
.chat-link-card{display:flex;flex-direction:column;background:#131722;border:1px solid #ffffff25;color:#e9edf5;text-decoration:none;min-width:0;max-width:220px}
.chat-link-card[data-kind=unverified]{border-color:#e8a94a66}
.chat-link-caption{display:flex;flex-direction:column;padding:7px 10px;gap:3px;overflow-wrap:anywhere}
.chat-link-caption b{font-size:12px}
.chat-link-caption small{font-size:10px;color:#adb9cc}
.chat-link-card[data-kind=unverified] small{color:#edbf72}
.chat-link-card[data-kind=spotify]{border-color:#1ed76066}
.chat-link-card[data-kind=youtube]{border-color:#ff616166}

.chat-input { width: 100%; height: 46px; padding: 10px 16px; border: 1px solid #000; border-radius: 999px;
  background: linear-gradient(180deg, #08090b, #000); box-shadow: inset 0 1px 2px #ffffff18, 0 3px 12px #0008; color: #fff; font-size: 17px;
  transition: box-shadow var(--fast); }
.chat-input:focus { outline: none; box-shadow: inset 0 1px 2px #ffffff18, 0 0 0 2px color-mix(in srgb, var(--room-accent) 70%, #fff), 0 3px 12px #0008; }

/* ===== Notifications: one dark "street wire" toast for game, room and YouTube news, tinted by --tone ===== */
.note-card, .room-card, .youtube-card, .room-notice-card { --tone: #f2b84b; align-self: flex-end; box-sizing: border-box; color: #e9ecf4;
  border: 1px solid #ffffff17; border-radius: 14px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--tone) 13%, #12151d) 0%, #12151d 46%, #0d0f15 100%);
  box-shadow: inset 3px 0 0 var(--tone), 0 10px 26px #000a;
  transition: opacity .35s ease, transform .35s ease; animation: note-in var(--med) var(--ease) backwards; }
@keyframes note-in { from { opacity: 0; transform: translateX(22px); } }
.note-card.expiring, .room-card.expiring, .youtube-card.expiring, .room-notice-card.expiring { opacity: 0; transform: translateX(16px); }
.note-card[data-tone=cash]   { --tone: #4fd693; }
.note-card[data-tone=heat]   { --tone: #ff6b5e; }
.note-card[data-tone=law]    { --tone: #62a8ff; }
.note-card[data-tone=crew]   { --tone: #b18cff; }
.note-card[data-tone=gold]   { --tone: #ffd45c; }
.note-card[data-tone=denied] { --tone: #8d95a8; }
.icon.inline { display: inline-block; width: 1.05em; height: 1.05em; vertical-align: -.17em; margin: 0 .1em; }

.note-card { display: grid; grid-template-columns: 34px minmax(0, 1fr); column-gap: 11px; align-items: center;
  width: min(100%, 284px); padding: 11px 13px 12px 14px; }
.note-tile, .room-icon, .youtube-icon { display: grid; place-items: center; flex: 0 0 auto; width: 34px; height: 34px; border-radius: 10px;
  background: color-mix(in srgb, var(--tone) 20%, transparent); color: var(--tone); font-size: 19px; }
.note-card[data-kind=waiting] .note-tile { animation: note-pulse 1.1s ease-in-out infinite alternate; }
@keyframes note-pulse { to { opacity: .35; } }
.note-title { display: flex; flex-direction: column; min-width: 0; }
.note-title b { color: var(--tone); font: 800 12px/1.3 'Barlow Condensed', 'Arial Narrow', system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; }
.note-title small { color: #929ab0; font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.note-body { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 7px; margin-top: 9px; min-width: 0; }
.note-lead { font-size: 14px; font-weight: 650; line-height: 1.35; overflow-wrap: anywhere; }
.note-row { color: #c3c9d8; font-size: 12.5px; line-height: 1.4; overflow-wrap: anywhere; }
.note-money { color: var(--tone); font: 800 28px/1 'Barlow Condensed', 'Arial Narrow', system-ui, sans-serif; font-variant-numeric: tabular-nums; }
.note-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.note-chip { padding: 2px 8px; border-radius: 6px; background: #ffffff0f; color: #d5dae8; font-size: 11.5px; overflow-wrap: anywhere; }
.note-cmd { color: var(--tone); font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere; }
.note-wait { color: #929ab0; font-size: 12px; }
.note-bar { display: grid; grid-template-columns: 24px 1fr auto; align-items: center; gap: 8px; font-size: 11px; }
.note-bar small { color: #929ab0; font-weight: 700; letter-spacing: .08em; }
.note-bar b { font-variant-numeric: tabular-nums; font-weight: 600; }
.note-track { display: block; height: 6px; overflow: hidden; border-radius: 999px; background: #ffffff14; }
.note-track i { display: block; height: 100%; border-radius: inherit; background: var(--tone); }
.note-bar.hp .note-track i { background: #4fd693; }
.note-bar.low .note-track i { background: #ff6b5e; }
.note-bar.wait { grid-template-columns: 1fr; }
.note-track i.drain { width: 100%; animation: note-drain linear forwards; }
@keyframes note-drain { from { width: 100%; } to { width: 0; } }

/* Join / exit cards */
.room-card { display: flex; align-items: center; gap: 10px; max-width: min(100%, 284px); padding: 8px 12px 8px 14px; }
.room-card[data-kind=join] { --tone: #4fd693; }
.room-card[data-kind=quit] { --tone: #ff8a6b; }
.room-card[data-kind=beacon] { --tone: #f2b84b; }
.room-card[data-kind=beacon-off] { --tone: #8d95a8; }
.room-text { display: flex; flex-direction: column; min-width: 0; }
.room-text b { font-size: 13.5px; overflow-wrap: anywhere; }
.room-text small { color: #929ab0; font-size: 11.5px; }
.room-party { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 4px; margin-left: auto; padding: 2px 8px; border-radius: 6px;
  background: #ffffff0f; color: #c3c9d8; font-size: 11px; font-variant-numeric: tabular-nums; }
.room-party[hidden] { display: none; }

.youtube-card { --tone: #ff4d5e; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center;
  gap: 10px; max-width: min(100%, 284px); padding: 9px 12px 9px 14px; }
.youtube-card[data-type=remove] { --tone: #f59e7c; }
.room-notice-card { --tone: #62a8ff; grid-template-columns: auto minmax(0, 1fr); }
.room-notice-card[data-ok=false] { --tone: #ff6b5e; }
.youtube-actor-tile { position: relative; display: grid; place-items: center; width: 36px; height: 36px; flex: none; }
.youtube-avatar { position: relative; width: 36px; height: 36px; border: 1px solid #ffffff30; border-radius: 50%; overflow: hidden; display: grid; place-items: center; font-size: 15px; font-weight: 700; background: #2c2632; color: #fff; }
.youtube-avatar img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.youtube-avatar.has-image .youtube-avatar-fallback { display: none; }
.youtube-action-badge { position: absolute; right: -3px; bottom: -3px; width: 17px; height: 17px; display: grid; place-items: center; border: 2px solid #12151d; border-radius: 50%; background: var(--tone); color: #15151b; font-size: 10px; }
.youtube-text { display: flex; flex-direction: column; min-width: 0; }
.youtube-text b { font-size: 13px; overflow-wrap: anywhere; }
.youtube-text small { color: #c3c9d8; font-size: 11.5px; overflow-wrap: anywhere; }
.youtube-link { display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; color: #fff; font-size: 14px; text-decoration: none; transition: background var(--fast); }
.youtube-link:hover { background: #ffffff22; }

/* ===== Cameras ===== */
.cam { position: absolute; z-index: 2; box-sizing: border-box; max-width: 100%; max-height: 100%; padding: 0; overflow: hidden; contain: layout style; border: 1px solid #0007; border-radius: var(--cam-radius); background: #000;
  /* No entrance animation or geometry interpolation: camera tiles are live video surfaces. */
  transition: border-color 120ms linear; }
.cams.resizing .cam, .cams.relayout .cam { transition: none; }
.cam video { display: block; width: 100%; height: 100%; object-fit: var(--cam-fit, contain); object-position: center; border-radius: 0; }
.cam.voice-speaking { z-index: 2; border-color: var(--voice-color,#4ade80); box-shadow: none; }
.cam-bottom-controls { position: absolute; z-index: 3; right: 8px; bottom: 8px; display: flex; align-items: center; max-width: calc(100% - 16px); }
.cam-bottom-controls .nick { min-width: 12px; }
.cam .nick { --role-color: transparent; position: relative; width: max-content; max-width: 100%; padding: 4px 12px;
  display: flex; align-items: center; gap: 6px; overflow: visible; border: 1px solid var(--role-color); border-radius: 999px; background: #0006; color: #fff; font-size: 11px; font-weight: 500;
  backdrop-filter: none; -webkit-backdrop-filter: none;
  opacity: 1; transition: opacity var(--med), border-color var(--med); }
.cam:hover .nick, .cam:focus-within .nick { opacity: .1; }
.cam-name { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
.cam-muted { display: inline-grid; flex: none; place-items: center; color: #ef4444; }
.cam-muted[hidden] { display: none; }
.cam-muted .icon { width: 16px; height: 16px; stroke-width: 2.5; }
.nick.role-owner { --role-color: #fbbf24; }
.nick.role-super { --role-color: #c084fc; }
.nick.role-mod { --role-color: #60a5fa; }
.nick.role-operator { --role-color: #34d399; }
.cam-center-actions {position:absolute;z-index:6;top:50%;left:50%;transform:translate(-50%,-50%) scale(.96);display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;max-width:95%;padding:4px;border-radius:9px;background:#0e1218b8;opacity:0;pointer-events:none;transition:opacity var(--fast),transform var(--fast)}
.cam-center-actions[hidden],.cam-center-actions button[hidden]{display:none!important}
.cam-center-actions .ibtn.glass{width:30px;height:30px;font-size:16px;border-width:1px}
.cam-center-actions .cam-game-action{color:#f2ca7e}
.cam-center-actions .downvote{color:#fca5a5}
.cam-center-actions button:disabled{opacity:.35;cursor:not-allowed}
.cam:hover .cam-center-actions,.cam:focus-within .cam-center-actions{opacity:1;pointer-events:auto;transform:translate(-50%,-50%)}
@media (hover:none){.cam-center-actions{opacity:1;pointer-events:auto;transform:translate(-50%,-50%)}}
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
.cam-hover-volume { display:flex;align-items:center;border:0;background:transparent;box-shadow:none; }
.cam:hover .cam-hover-controls, .cam:focus-within .cam-hover-controls { opacity: 1; pointer-events: auto; transform: none; }

/* ===== Narrow windows ===== */
@media (max-width: 900px) {
  .chat { top: 50px; width: min(388px, 80vw, 100%); }
  :host { --panel: min(280px, 60vw); }
}
@media (hover: none) {
  .cam-hover-controls, .cam-moderation-actions { opacity: 1; pointer-events: auto; transform: none; }
}
/* Short motion only: people who ask for less motion get state changes without the travel. */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important; transition-delay: 0s !important; }
  .note-track i.drain { animation: none; width: 100%; }
}
`;

// NSS brand: asphalt, taxi yellow and brick.
window.__SUI_THEME += `
:host { --ink: #e9e4d6; --ink-dim: #b3ad9f; --accent: #f2b705; --danger: #a83a2a; --cam-radius: 6px; }
.pill { border: 2px solid #000; box-shadow: 2px 2px 0 #a83a2a; border-radius: 4px; }
`;

window.__SUI_THEME += `
.note-pick { padding: 6px 10px; border-radius: 6px; border: 1px solid var(--tone); background: #ffffff0f; color: #fff; font-weight: 700; cursor: pointer; pointer-events: auto; }
.note-pick:hover { background: var(--tone); color: #12151d; }
`;

// Shared street-wire visual system (mirrors game-ui.css).
window.__SUI_THEME += `
/* Common notification style used by the extension side panel and the in-room Shadow DOM. */
.note-card{--tone:#eeb94b;--note-ink:#eee7d8;display:grid;grid-template-columns:48px minmax(0,1fr);align-items:center;gap:9px 10px;width:min(100%,310px);box-sizing:border-box;color:var(--note-ink);padding:11px 12px;border:1px solid #4f4739;border-left:3px solid var(--tone);border-radius:8px;background:linear-gradient(135deg,#23221e,#121416 70%);box-shadow:0 3px 9px #0006;transition:opacity .25s ease;overflow:hidden}
.note-card.expiring{opacity:0;transform:none}
.note-card[data-tone=cash]{--tone:#84c9a1}.note-card[data-tone=heat]{--tone:#ea8169}.note-card[data-tone=law]{--tone:#8dbfe3}.note-card[data-tone=crew]{--tone:#bea2ea}.note-card[data-tone=gold]{--tone:#edbd59}.note-card[data-tone=denied]{--tone:#b3a8a2}
.note-tile{width:48px;height:48px;display:grid;place-items:center;border:1px solid color-mix(in srgb,var(--tone) 55%,#272727);border-radius:5px;overflow:hidden;background:#131517;color:var(--tone);font-size:24px}
.note-tile .game-art{width:100%;height:100%;object-fit:cover;display:block}
.note-card[data-kind=waiting] .note-tile{animation:none}
.note-title{display:flex;flex-direction:column;gap:3px;min-width:0}
.note-title b{font:800 13px/1.2 system-ui,sans-serif;text-transform:uppercase;letter-spacing:.10em;color:var(--tone)}
.note-title small{color:#b4ada0;font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.note-body{grid-column:1/-1;display:flex;flex-direction:column;gap:7px;margin:0;min-width:0;line-height:1.42}
.note-lead{font-size:13px;font-weight:700;overflow-wrap:anywhere}
.note-row{color:#d2cbc0;font-size:12px;overflow-wrap:anywhere}
.note-money{font:800 25px/1 system-ui,sans-serif;color:var(--tone);font-variant-numeric:tabular-nums}
.note-chips{display:flex;flex-wrap:wrap;gap:5px}
.note-chip{padding:3px 6px;border-radius:4px;background:#ffffff0c;color:#d3cbbd;font-size:11px;overflow-wrap:anywhere}
.note-cmd{color:var(--tone);font:12px ui-monospace,SFMono-Regular,monospace;overflow-wrap:anywhere}
.note-wait{color:#b4ada0;font-size:12px}
.note-bar{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-items:center;gap:8px;font-size:11px}.note-bar small{font-weight:700;color:#b4ada0}.note-bar b{font-variant-numeric:tabular-nums}
.note-track{height:5px;background:#ffffff1a;border-radius:3px;overflow:hidden}.note-track i{display:block;height:100%;background:var(--tone)}.note-bar.hp .note-track i{background:#84c9a1}.note-bar.low .note-track i{background:#ea8169}.note-bar.wait{grid-template-columns:1fr}
.note-track i.drain{width:100%;animation:note-drain linear forwards}@keyframes note-drain{to{width:0}}
.note-pick{padding:6px 8px;border-radius:4px;border:1px solid color-mix(in srgb,var(--tone) 60%,#2c2c2a);background:#25241e;color:var(--note-ink);font:700 11px/1.3 system-ui,sans-serif;cursor:pointer;pointer-events:auto}
.note-pick:hover{background:var(--tone);color:#17130e}.note-pick:focus-visible{outline:2px solid var(--tone);outline-offset:2px}
.note-entity-row{display:flex;align-items:flex-start;gap:8px;min-width:0}.note-entity-row>.game-art{flex:none;width:38px;height:38px;object-fit:cover;border:1px solid #514a3c;border-radius:4px}.note-entity-row>.note-row,.note-entity-row>.note-chips{flex:1;min-width:0}
@media(prefers-reduced-motion:reduce){.note-card{transition:none!important}.note-track i.drain{animation:none}}

.side.expanded[data-district]:not([data-district=""]) {
  background: linear-gradient(180deg,#0c1012a6 0%,#0c1012e8 44%,#0c1012 85%), var(--district-art,none) center top / cover;
  border-color:#78633f;
}
.game-scene {display:flex;align-items:center;gap:8px;min-width:0;border-left:2px solid #eeb94b;background:#171817d9;padding:5px 7px;color:#f3e4ca}
.game-scene-art {width:34px;height:34px;border-radius:3px;overflow:hidden;flex:none}
.game-scene-art img {width:100%;height:100%;object-fit:cover;display:block}
.game-scene-location {display:flex;flex-direction:column;min-width:0}
.game-scene-location b {font-size:12px;color:#eeb94b;text-transform:uppercase;letter-spacing:.04em}
.game-scene-location small {font-size:10px;color:#cfbd9d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.side:not(.expanded) .game-scene {display:none}
/* Shared field HUD for players in the room layout. Operator/PM views keep their
   existing compact controls; video canvas is not affected. */
.game-scene {flex-direction:column;align-items:stretch;gap:5px;border:1px solid #68818a;border-left:2px solid #e9b95c;background:linear-gradient(120deg,#101e2bed,#101b24b8),var(--district-art,none) center/cover;border-radius:3px;padding:5px}
.game-scene-top{display:flex;align-items:center;gap:6px;min-width:0}
.game-scene-top .game-scene-location{flex:1;min-width:0}
.game-wordmark img{width:86px;height:auto;display:block;border-radius:2px;mask-image:linear-gradient(90deg,transparent,#000 5% 95%,transparent)}
.game-wordmark{flex:none;color:#efc477;text-shadow:0 1px 2px #000;font:900 13px/1 system-ui,sans-serif;letter-spacing:-.035em}
.game-scene-art{width:25px;height:25px;border:1px solid #7b8d93;border-radius:2px}
.game-scene-location b{color:#f2ca7e;letter-spacing:.06em;font-size:11px;font-weight:850}
.game-scene-location small{color:#b5c6cc;font-size:10px}
.game-deck{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}
.game-deck-action{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:0;min-height:32px;padding:3px 1px;border:1px solid #516573;border-radius:2px;background:#152832;color:#e8cf9f;font:700 9px/1.1 system-ui,sans-serif}
.game-deck-action:hover{border-color:#ebbe66;background:#37412f}
.game-deck-action .icon{width:15px;height:15px}
.side.expanded .game-scene{max-height:95px}
.side[data-section="settings"] .game-scene{display:none!important}
@media(max-height:660px){.game-deck-action{min-height:26px;flex-direction:row;gap:2px}.game-deck-action .icon{width:12px;height:12px}}


/* Compact rail controls and one shared footer across all room sections. */
.rail-section-button{width:35px;height:35px;flex:none;display:grid;place-items:center;border:1px solid var(--line);border-radius:11px;background:#ffffff0d;color:#cbd5e1}
.rail-section-button .icon{width:18px;height:18px}
.rail-section-button:hover,.rail-section-button[aria-pressed="true"]{background:#ffffff1c;color:#fff}
.side:not(.expanded) .room-heading-rail{gap:5px}
.side .media{margin-top:auto;flex:none}
.side:not(.expanded) .media{width:100%;align-items:center}
.side.expanded .media,.side.expanded[data-section="private"] .media,.side.expanded .media-self{display:flex;flex-direction:row;flex-wrap:wrap;gap:5px;align-items:center;justify-content:flex-start}
.side.expanded .media-btn,.side.expanded[data-section="private"] .media .media-btn{width:34px;height:34px;flex:none}
.side.expanded .media-btn .lbl{display:none}

.side.expanded .member-avatar{width:28px;height:28px}
.side.expanded .member-name{padding:2px 6px;font-size:11px}
.cam-level{position:absolute;top:6px;right:7px;z-index:3;display:flex;flex-direction:column;align-items:flex-end;gap:2px;padding:3px 5px;border-radius:4px;background:#1119;color:#fff;font-size:10px;font-weight:800;letter-spacing:.035em;text-shadow:0 1px 4px #000;pointer-events:none;opacity:.32;transition:opacity var(--fast)}
.cam:hover .cam-level,.cam:focus-within .cam-level{opacity:1}
.cam-level-row{display:flex;align-items:center;gap:5px}
.cam-health{display:block;width:38px;height:4px;border-radius:2px;background:#aa3338;overflow:hidden}
.cam-health-fill{display:block;height:100%;background:#62d88b}
.cam-location{display:flex;align-items:center;gap:2px;font-size:9px;font-weight:500;max-width:90px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cam-location .icon{width:calc(var(--cam-loc,9px) + 4px);height:calc(var(--cam-loc,9px) + 4px);flex:none}
.cam-location span{overflow:hidden;text-overflow:ellipsis}
.cam-level[hidden],.cam-health[hidden],.cam-location[hidden]{display:none!important}
@media(hover:none){.cam-level{opacity:.85}}

.side.expanded .rail-section-button{display:none}
`;

// Pixel-budget profiles and tile-relative controls (no compositor transforms).
window.__SUI_THEME += `
.camera-quality-setting{display:grid;gap:6px;padding:9px 10px;border:1px solid #ffffff19;border-radius:10px;background:#ffffff08;color:var(--ink)}
.camera-quality{width:100%;min-width:0;color:var(--ink);background:#11151b;border:1px solid var(--line);border-radius:5px;padding:6px;font:inherit}
.app{animation:none}
.app[data-cameras-hidden=true] .cams{display:none}
/* Optional clean camera view. CSS-only: keep the HUD model and action controls
   current without reparenting video or relaying room/game events. */
.app[data-camera-info=false] .cam :is(.cam-level,.cam-bottom-controls){display:none!important}
.app[data-camera-quality=full]{--cam-fit:cover}
.app[data-camera-quality=performance]{--cam-radius:0px}
.app[data-camera-quality=balanced]{--cam-radius:0px}
.app[data-camera-quality=performance] :is(.side,.dock,.note-card,.speaking-pill,.ibtn.on,.media-btn.on){box-shadow:none}
.app[data-camera-quality=performance] :is(.side,.side.expanded){transition:none}
.app[data-camera-quality=performance] :is(.msg,.note-card,.speaking-pill,.yt-item,.media-self){animation:none}
.app[data-camera-quality=performance] .note-track i.drain{animation-timing-function:steps(20,end)}
.cam{--cam-btn:30px;--cam-icon:16px;--cam-gap:4px;--cam-inset:7px;--cam-volume:72px;--cam-font:11px;--cam-loc:9px;--cam-health:38px;--cam-pad:4px;contain:layout style paint;transition:none;padding:0}
.cam[data-size=compact]{--cam-btn:24px;--cam-icon:13px;--cam-gap:3px;--cam-inset:4px;--cam-volume:56px;--cam-font:10px;--cam-loc:8px;--cam-health:28px;--cam-pad:3px}
.cam[data-size=small]{--cam-btn:19px;--cam-icon:11px;--cam-gap:2px;--cam-inset:3px;--cam-volume:42px;--cam-font:9px;--cam-loc:8px;--cam-health:22px;--cam-pad:2px}
.cam[data-size=tiny]{--cam-btn:15px;--cam-icon:9px;--cam-gap:2px;--cam-inset:2px;--cam-volume:33px;--cam-font:8px;--cam-loc:7px;--cam-health:15px;--cam-pad:1px}
.cam .nick{padding:var(--cam-pad) calc(var(--cam-pad)*2);font-size:var(--cam-font);gap:3px;transition:none;background:#101318dc;overflow:hidden}
.cam-name{min-width:0;overflow-wrap:anywhere;white-space:normal}
.cam-muted .icon{width:var(--cam-icon);height:var(--cam-icon)}
.cam:not([data-user]) .cam-tools{display:none!important}
.cam :is(.cam-center-actions,.cam-hover-actions,.cam-moderation-actions) .ibtn.glass{width:var(--cam-btn);height:var(--cam-btn);font-size:var(--cam-icon);border-radius:4px;background:#151a23;color:#fff;box-shadow:none;transition:none;transform:none}
.cam .cam-center-actions .cam-game-action{color:#f2ca7e}.cam .cam-center-actions .downvote{color:#fca5a5}
.cam .ibtn.glass:hover{background:#354153}.cam .ibtn.glass.on{background:#991b1b}
.cam .ibtn.glass:focus-visible{outline-offset:-2px}
.cam-hover-volume{width:var(--cam-volume);height:var(--cam-btn);padding:0 var(--cam-pad);flex:none}
.cam-hover-volume-range::-webkit-slider-thumb{width:8px;height:8px;margin-top:-2.5px;transition:none;transform:none!important}
/* Pinch & Squeeze is strictly opt-in. Existing camera controls remain unchanged. */
.pinch-setting{display:grid;gap:6px;padding:10px;border:1px solid #ffffff19;border-radius:10px;background:#ffffff08;color:var(--ink)}
.pinch-label{display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font-size:12px}
.pinch-toggle{appearance:none;width:32px;height:18px;flex:none;border-radius:15px;background:#414853;border:1px solid #ffffff26;position:relative;margin:0;cursor:pointer}
.pinch-toggle:after{content:'';position:absolute;left:2px;top:2px;width:12px;height:12px;background:#eee;border-radius:50%}
.pinch-toggle:checked{background:#e9bb64}.pinch-toggle:checked:after{transform:translateX(14px);background:#151719}
.pinch-toggle:focus-visible{outline:2px solid #e9bb64;outline-offset:3px}
.pinch-hint{color:var(--ink-dim);font-size:11px;line-height:1.45}
.pinch-reset{background:transparent;border:1px solid #ffffff25;color:var(--ink-dim);border-radius:6px;padding:6px;font:inherit;cursor:pointer}
.settings-reset-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:12px 0 4px}
.settings-reset-row .pinch-reset{min-height:36px;font-size:11px;line-height:1.3;overflow-wrap:anywhere}
@media(max-width:300px){.settings-reset-row{grid-template-columns:1fr}}
.pinch-reset:hover{color:var(--ink);border-color:#e9bb64}
.cams.fluid-mode .cam{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}
.cams.fluid-mode .cam video{-webkit-user-drag:none;user-select:none}
.cams.fluid-mode .cam.fluid-held{outline:2px solid #eac36c;outline-offset:-2px;cursor:grabbing;z-index:6}
.cams.fluid-mode .cam.fluid-dragging{z-index:8;will-change:transform;pointer-events:none;cursor:grabbing}
.cams.fluid-mode.fluid-moving{cursor:grabbing}
.cams.fluid-mode .cam.fluid-target{outline:2px solid #eac36c;outline-offset:-2px;z-index:4}
.cams.fluid-mode .cam.fluid-target:after{content:'Swap';position:absolute;inset:0;display:grid;place-items:center;background:#11151c80;color:#ffe7b0;font-size:13px;font-weight:700;pointer-events:none}
.cams.fluid-mode :is(.fluid-held,.fluid-dragging) .cam-tools,.cams.fluid-mode.fluid-pinching .cam-tools{visibility:hidden!important;pointer-events:none!important}
.fluid-drop-target{position:absolute;z-index:3;box-sizing:border-box;display:grid;place-items:center;pointer-events:none;border:2px dashed #eac36c;background:#eac36c1b;color:#ffe7b0;border-radius:5px;font-size:12px}
.fluid-drop-target:after{content:'Drop here'}
.fluid-avatar-rail{position:absolute;left:0;right:0;bottom:0;width:auto;max-width:100%;z-index:5;box-sizing:border-box;display:flex;align-items:center;overflow-x:auto;overflow-y:hidden;padding:3px 5px;scrollbar-width:thin;touch-action:pan-x;border-top:1px solid #ffffff1a;background:#11151b}
.fluid-avatar-list{display:flex;gap:7px;align-items:center;min-width:max-content;margin-inline:0}
.fluid-avatar-button{border:1px solid #ffffff4a;border-radius:50%;padding:0;background:#242d38;display:grid;place-items:center;width:37px;height:37px;flex:none;overflow:hidden;cursor:zoom-in;color:#f5f6fa}
.fluid-avatar-button:hover,.fluid-avatar-button:focus-visible{border-color:#eac36c;outline:1px solid #eac36c;outline-offset:-2px}
.fluid-avatar-button.speaking{border:2px solid var(--voice-color,#4ade80)}
.ranked-avatar-rail .fluid-avatar-button{position:relative}
.fluid-avatar{width:100%;height:100%;position:relative;display:grid;place-items:center;font-size:14px;font-weight:700}
.fluid-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.fluid-avatar.has-image .fluid-avatar-fallback{visibility:hidden}
.fluid-status{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden;white-space:nowrap;pointer-events:none}
@media(pointer:coarse){.pinch-toggle{width:38px;height:22px}.pinch-toggle:after{width:16px;height:16px}.pinch-toggle:checked:after{transform:translateX(16px)}.fluid-avatar-button{width:42px;height:42px}.cams.fluid-mode .cam-tools{touch-action:pan-y}}
`;

// Keep the expanded panel usable when both columns share a narrow viewport.
window.__SUI_THEME += `
@media(max-width:460px){
  .settings-row{flex-wrap:wrap;gap:8px;padding:8px}
  .room-volume-row .range{min-width:0;flex:1}
  .yt-head{gap:4px}.yt-volume{min-width:0;flex:0 1 64px}
  .game-wordmark img{width:60px}
  .game-scene-location b{overflow-wrap:anywhere}
  .game-deck{grid-template-columns:repeat(2,minmax(0,1fr))}
  .side.expanded .game-scene{max-height:none}
}
`;

// Compact YouTube controls extend from the fixed rail without resizing the stage.
window.__SUI_THEME += `
.yt-rail{cursor:pointer;flex:none;max-width:100%;border-radius:7px}
.yt-rail.inactive{filter:none;opacity:.82}
.yt-rail:hover,.yt-rail:focus-visible{opacity:1;filter:brightness(1.12)}
.side.expanded .yt-rail{display:none}
.side:not(.expanded)[data-section="private"] .yt-rail{display:grid!important}
.yt-flyouts{position:absolute;inset:0;z-index:42;pointer-events:none}
.yt-rail-popover,.yt-rail-notice{position:absolute;left:calc(100% + var(--room-gap));width:min(450px,calc(100vw - var(--rail) - 15px));pointer-events:auto;color:#f4f5f7;background:#14171e;border:1px solid #ffffff30;box-shadow:0 3px 12px #0005}
.yt-rail-popover{width:min(360px,calc(100vw - var(--rail) - 15px))}
.yt-rail-preview{display:grid;grid-template-columns:min(34%,110px) minmax(0,1fr);align-items:center;gap:13px;padding:5px 7px 9px;border-bottom:1px solid #ffffff18}
.yt-rail-preview strong{font-size:18px;line-height:1.35;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.yt-rail-preview .yt-thumb,.yt-rail-notice .yt-thumb{border-radius:14px}
.yt-rail-preview .yt-thumb{border-radius:11px}
.yt-rail-popover{padding:10px;border-radius:26px;display:flex;flex-direction:column;gap:10px}
.yt-volume-pill{display:flex;align-items:center;gap:11px;min-width:0;padding:0 6px}
.yt-volume-pill .ibtn{width:40px;height:40px;font-size:22px;border:0;background:transparent;box-shadow:none;color:#fff}
.yt-volume-pill .ibtn.on{color:#fca5a5}
.yt-rail-volume{height:23px;min-width:0;flex:1}
.yt-rail-volume::-webkit-slider-runnable-track{height:5px}
.yt-rail-volume::-webkit-slider-thumb{width:16px;height:16px;margin-top:-5px}
.yt-rail-volume::-moz-range-track{height:5px}
.yt-rail-volume::-moz-range-thumb{width:16px;height:16px}
.yt-level{font-size:15px;color:#cbd5e1;min-width:42px;text-align:right;font-variant-numeric:tabular-nums}
.yt-quick-add{min-width:0;align-items:center;gap:9px}
.yt-quick-add .field{width:auto;height:46px;flex:1;padding:0 18px;border-radius:14px;font-size:18px}
.yt-quick-add .ibtn{width:40px;height:40px;font-size:22px}
.yt-permission{font-size:16px;color:var(--ink-dim);padding:4px 7px}
.yt-flyouts .yt-status{font-size:16px;line-height:1.35}
.yt-rail-notice{display:grid;grid-template-columns:126px minmax(0,1fr);gap:16px;padding:14px;border-radius:22px;align-items:center;pointer-events:none;animation:fade 140ms ease}
.yt-notice-meta{min-width:0;display:flex;flex-direction:column;gap:5px}
.yt-notice-meta b{font-size:22px;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.yt-rail-notice .yt-notice-meta small{font-size:18px;color:var(--ink-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.yt-rail-notice .yt-notice-meta .yt-notice-kicker{font-size:16px;letter-spacing:.08em;color:#ff8795;font-weight:700}
.yt-queue-head>span:first-child{flex:1}
.yt-item{display:flex;align-items:center;min-width:0}.yt-item-link{flex:1;min-width:0}.yt-remove{flex:none;color:var(--ink-dim)}
.yt-item-meta small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rail-quick-settings{display:none}
.side:not(.expanded)[data-section="settings"] .rail-quick-settings{display:flex;flex-direction:column;align-items:center;gap:7px;width:44px;max-width:100%}
.rail-quick-settings .setting-icon{width:35px;height:35px;flex:none;border-radius:11px}
@media(max-height:510px){.side:not(.expanded){gap:5px;padding-top:5px;padding-bottom:5px}.side:not(.expanded) .rail-quick-settings{gap:4px}.side:not(.expanded) .rail-quick-settings .setting-icon{height:29px;width:29px}}
@media(max-width:300px){.yt-rail-notice{grid-template-columns:50px minmax(0,1fr);gap:9px;padding:11px}.yt-rail-notice .yt-notice-meta b{font-size:16px}.yt-rail-notice .yt-notice-meta small{font-size:14px}.yt-rail-notice .yt-notice-meta .yt-notice-kicker{font-size:13px}.yt-volume-pill{gap:4px;padding:0}.yt-rail-popover{padding:7px}}
`;

window.__SUI_THEME += `
.moderation-card{border-left:3px solid #e77768}
.moderation-card .youtube-action-badge{background:#9e3836;color:white}
.moderation-card .moderation-target{width:29px;height:29px;flex:none;align-self:center;opacity:.9}
.moderation-card .youtube-text{min-width:0;flex:1}
`;

window.__SUI_THEME += `
.hidden-camera-avatar{position:relative;cursor:pointer;border-color:#b8c2d073}
.hidden-camera-mark{position:absolute;bottom:0;right:0;display:grid;place-items:center;width:14px;height:14px;border-radius:50%;background:#151a23;color:#fff;border:1px solid #ffffff66}
.hidden-camera-mark .icon{width:9px;height:9px}
`;

window.__SUI_THEME += `
.sidebar-section-nav{display:flex;justify-content:space-around}
.sidebar-section-button{flex:1;position:relative;display:grid;place-items:center;min-height:32px}
.sidebar-section-button .icon{width:17px;height:17px}
.sidebar-section-button[hidden]{display:none!important}
.side:not(.expanded) .yt.sidebar-section{display:none!important}
.side.expanded .yt.sidebar-section:not([hidden]){display:flex;overflow:auto;min-height:0;flex:1}
.side.expanded .yt.sidebar-section .yt-list{max-height:none;overflow:visible}
/* District backgrounds are painted as a single static background, never over the videos. */
.app.district-background{background-image:linear-gradient(#080d13a3,#080d13bf),var(--district-art);background-size:cover;background-position:center;background-repeat:no-repeat}
.game-background-setting{display:flex;align-items:center;gap:9px;padding:9px;margin:0 0 8px;border:1px solid #ffffff19;border-radius:12px;background:#ffffff08;cursor:pointer;min-width:0}
.game-background-setting:hover{background:#ffffff0e;border-color:#ffffff35}
.game-background-setting.enabled{background:#698e9b12;border-color:#82b6c04d}
.game-background-preview{display:grid;place-items:center;flex:none;width:42px;height:42px;border:1px solid #ffffff20;border-radius:8px;background:#18232c;color:#90b9c2;font-size:20px;overflow:hidden}
.game-background-preview.has-art{background:linear-gradient(#09101748,#09101780),var(--district-art) center/cover}
.game-background-preview.has-art .icon{display:none}
.game-background-copy{display:flex;flex-direction:column;min-width:0;flex:1;gap:3px}
.game-background-copy b{color:var(--ink);font-size:12px;font-weight:650;overflow-wrap:anywhere}
.game-background-copy small{color:var(--ink-dim);font-size:10px;line-height:1.35;overflow-wrap:anywhere}
.game-background-toggle:checked{background:#8ebbc4}
.game-background-toggle:focus-visible{outline-color:#8ebbc4}
@media(max-width:460px){.game-background-setting{padding:8px;gap:6px}.game-background-preview{width:32px;height:32px;font-size:16px}}
`;

window.__SUI_THEME += `
/* Responsive HUD: upper-left player status, bottom-right location and nickname. */
.cam{--ring-size:22px}
.cam[data-size=compact]{--ring-size:20px}
.cam[data-size=small]{--ring-size:16px}
.cam[data-size=tiny]{--ring-size:14px}
.cam-bottom-controls{z-index:7;left:var(--cam-inset);right:var(--cam-inset);width:auto;max-width:none;gap:var(--cam-gap);justify-content:flex-end;align-items:flex-end;flex-wrap:wrap;pointer-events:none}
.cam .cam-bottom-controls .nick{visibility:visible!important;opacity:1;pointer-events:auto;width:max-content;max-width:100%;min-width:0;flex:0 0 auto}
.cam .nick .cam-name{width:auto;min-width:0;white-space:normal;overflow:visible;overflow-wrap:anywhere;text-overflow:clip;line-height:1.2}

.cam .cam-level{position:relative;grid-column:1;grid-row:1 / -1;inset:auto;z-index:7;justify-self:start;align-self:start;flex-direction:column;align-items:flex-start;gap:2px;margin:var(--cam-inset) var(--cam-inset) 0;padding:0;max-width:100%;min-width:0;min-height:0;max-height:calc(100% - var(--cam-inset));overflow:hidden;border:0;background:transparent;opacity:.33;color:#fff;transition:opacity .18s;pointer-events:auto;font-size:var(--cam-font);letter-spacing:.025em}
.cam:hover .cam-level,.cam:focus-within .cam-level{opacity:1}
.cam-level-row{display:flex;flex:0 1 auto;min-width:0;flex-direction:column;align-items:center;gap:var(--cam-gap)}
.cam-level-text,.cam-location{background:#101318b5;padding:var(--cam-pad);border-radius:999px;white-space:nowrap}
.cam-bottom-controls .cam-location{min-width:0;max-width:min(90px,100%);justify-content:flex-end;font-size:var(--cam-loc);opacity:.52;transition:opacity .18s;pointer-events:auto}
.cam:hover .cam-location,.cam:focus-within .cam-location{opacity:1}
.cam[data-size=tiny] .cam-level{gap:var(--cam-gap);align-items:flex-start}
/* The HUD has a separate column: even the smallest tile can never place controls behind the stats. */
.cam{display:grid;grid-template-columns:max-content minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}
.cam>video{position:absolute;inset:0}
.cam-bottom-controls{position:relative;grid-column:2;grid-row:2;inset:auto;margin:0 var(--cam-inset) var(--cam-inset);min-width:0}
.cam-tools{position:relative;grid-column:2;grid-row:1;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:safe center;min-width:0;min-height:0;overflow:auto;scrollbar-width:thin;gap:var(--cam-gap);padding:var(--cam-inset);background:transparent;visibility:hidden;pointer-events:none;transition:visibility 0s linear 450ms}
.cam .cam-tools :is(.cam-center-actions,.cam-hover-controls,.cam-moderation-actions){position:static;inset:auto;margin:0;padding:0;width:100%;min-width:0;max-width:100%;height:auto;flex:none;flex-wrap:wrap;justify-content:center;align-items:center;transform:none;opacity:1;background:none;gap:var(--cam-gap);visibility:inherit;pointer-events:inherit;transition:none}
.cam .cam-tools .cam-hover-actions{flex-wrap:wrap;justify-content:center;gap:var(--cam-gap)}
.cam .cam-hover-volume{max-width:100%;min-width:0}
.cam .cam-hover-volume-range{min-width:0;width:100%}
.cam .cam-level :is(.cam-health,.cam-xp){display:grid;place-items:center;width:var(--ring-size);height:var(--ring-size);flex:none;border-radius:50%;background:none;position:relative;overflow:hidden}
.cam-health{--ring-color:#77df9a;--ring-track:#8d3744aa}
.cam-xp{--ring-color:#f2ca7e;--ring-track:#41414aaa}
/* Crisp vector rings at every tile size, with a genuinely transparent centre. */
.cam-ring{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke-width:2.2;pointer-events:none}
.cam-ring .ring-track{stroke:var(--ring-track)}
.cam-ring .ring-progress{stroke:var(--ring-color);stroke-dashoffset:calc(100 - var(--pct,0));stroke-linecap:butt}
.cam .cam-level .cam-health.boosted{--ring-color:#70c9ff!important}
.cam .cam-level :is(.cam-health,.cam-xp) .icon{position:relative;width:55%;height:55%;color:var(--ring-color);stroke-width:2;pointer-events:none}
.cam .cam-level :is(.cam-health,.cam-xp)[hidden]{display:none!important}
.cam[data-size=tiny] .cam-location{max-width:49px}
@media(hover:hover) and (pointer:fine){
 .cam:hover .cam-tools{visibility:visible;pointer-events:auto;transition-delay:500ms}
 .cam:is(:focus-visible,:has(.cam-tools :focus-visible)) .cam-tools{visibility:visible;pointer-events:auto;transition:none}
}
@media(hover:none){.cam .cam-tools{visibility:visible;pointer-events:auto;transition:none}}

`;

window.__SUI_THEME += `
.yt-head .yt-head-close{position:static;color:#fca5a5;flex:none}
.yt-now-wrap.can-manage .yt-now{padding-right:6px}
.yt-volume-pill .yt-rail-close{color:#fca5a5;flex:none}
.yt-volume-pill .yt-rail-close:not(:disabled):hover,.yt-head .yt-head-close:not(:disabled):hover{background:#a23742;color:#fff}
.yt-volume-pill .yt-rail-close:disabled,.yt-head .yt-head-close:disabled{opacity:.4}
`;

window.__SUI_THEME += `
.yt-requester,.yt-notice-meta small{display:flex;align-items:center;gap:4px;min-width:0}
.yt-requester-text{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.yt-requester-avatar{position:relative;display:grid;place-items:center;flex:none;width:19px;height:19px;border:1px solid #fff3;border-radius:50%;overflow:hidden;background:#2b3246;color:#e0e7f5;font-size:9px;font-weight:700}
.yt-requester-avatar img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.yt-requester-avatar.has-image .yt-requester-avatar-fallback{display:none}
/* A pinch must target the camera surface, not the covering controls layer.
   The actual controls remain clickable; the rest is transparent to input. */
.cams.fluid-mode .cam-tools{touch-action:none;pointer-events:none!important;background:transparent}
.cams.fluid-mode .cam .cam-tools :is(.cam-center-actions,.cam-hover-controls,.cam-moderation-actions,.cam-hover-actions){pointer-events:none}
.cams.fluid-mode .cam .cam-tools :is(button,input,label){pointer-events:auto;touch-action:none}
.cams.fluid-mode :is(.fluid-held,.fluid-dragging) .cam-tools :is(button,input,label),.cams.fluid-mode.fluid-pinching .cam-tools :is(button,input,label){pointer-events:none!important}
`;

window.__SUI_THEME += `
/* Inbox remove action is independent of the thread selection button. */
.pm-thread-row{display:flex;align-items:center;min-width:0;gap:2px}
.pm-thread-row .pm-thread{flex:1;min-width:0;width:auto}
.pm-thread-close{display:grid;place-items:center;flex:none;width:26px;height:26px;padding:4px;border-radius:50%;border:1px solid transparent;color:var(--ink-dim);background:transparent;opacity:0;pointer-events:none}
.pm-thread-close .icon{width:14px;height:14px}
.pm-thread-row:is(:hover,:focus-within) .pm-thread-close{opacity:1;pointer-events:auto}
.pm-thread-close:hover,.pm-thread-close:focus-visible{background:#662b34;border-color:#e99c9c;color:#fff}
@media(hover:none){.pm-thread-close{opacity:1;pointer-events:auto}}
/* Group only related controls, keeping the camera HUD in its own column. */
.cam .cam-tools .cam-center-actions{gap:var(--cam-gap)}
.cam .cam-tools :is(.cam-action-pill,.cam-hover-controls,.cam-moderation-actions){display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:var(--cam-gap);width:max-content;max-width:100%;min-width:0;padding:clamp(1px,var(--cam-pad),3px);border:1px solid #c6d0e14a;border-radius:999px;background:#10151bd9;box-sizing:border-box}
.cam .cam-action-pill:not(:has(>button:not([hidden]))){display:none}
.cam .cam-tools :is(.cam-action-pill,.cam-hover-controls,.cam-moderation-actions) .ibtn.glass{border:0;border-radius:50%;background:transparent}
.cam .cam-tools :is(.cam-action-pill,.cam-hover-controls,.cam-moderation-actions) .ibtn.glass:hover{background:#ffffff20}
.cam .cam-tools :is(.cam-center-actions,.cam-hover-controls,.cam-moderation-actions)[hidden]{display:none!important}
.cams.fluid-mode .cam-action-pill{pointer-events:none}

/* 0.18: compact rail, no scroll chrome, readable overlay stats */
.side,.side *,.cam-tools{scrollbar-width:none}
.side *::-webkit-scrollbar,.cam-tools::-webkit-scrollbar{display:none}
.side:not(.expanded){border-radius:0 20px 0 0}
.side,.side.expanded{background:var(--dzv-side-color,#000c)}
.app,.cam,.cam-tools,.side{caret-color:transparent}
.app :is(input,textarea,[contenteditable=true]){caret-color:auto}
.cam .cam-level{position:absolute;inset:var(--cam-inset) auto auto var(--cam-inset);display:flex;flex-direction:row;align-items:center;gap:6px;margin:0;overflow:visible;pointer-events:none;opacity:.42;z-index:8}
.cam .cam-level-row{display:flex;flex-direction:row;align-items:center;gap:5px}
.cam-stat-row{display:flex;align-items:center;gap:4px}
.cam-stat-value{display:none;border:1px solid #fff3;background:#111b;color:#fff;border-radius:999px;padding:2px 5px;font-size:var(--cam-font);font-variant-numeric:tabular-nums;white-space:nowrap}
.cam .cam-level-text{display:inline-block;padding:2px 6px;border:1px solid #fff;border-radius:999px;background:transparent;font-size:max(6px,calc(var(--cam-font) - 2px));line-height:1}
.cam .cam-level :is(.cam-health,.cam-xp){pointer-events:auto}
.cam[data-size=tiny] .cam-level{column-gap:6px}
.cam:not(:hover) .cam-level :is(.cam-health,.cam-xp){--ring-color:#fff;--ring-track:#ffffff35}
.cam:hover .cam-level{opacity:1}
.cam .cam-tools{grid-column:1 / -1;overflow:hidden}
.cam .cam-tools input[type=range]{border:0;outline:none;box-shadow:none;background:transparent}
.cam .cam-tools input[type=range]:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 3px #60a5faaa}
.cam .cam-tools .cam-hover-controls{border:0}
.cam .cam-tools .ibtn.glass{box-shadow:none}
.member-profile{display:grid;gap:3px;font-size:11px;color:#d0d7e1;padding:5px 3px;overflow-wrap:anywhere}
.member-profile p{margin:2px 0;color:#a9b4c4;white-space:pre-wrap}
.member-star{flex:none;border:0;background:none;color:#e9c46a;padding:2px;cursor:pointer;font-size:16px}
.side:not(.expanded) :is(.member-star,.member-age-summary){display:none}
.member-age-summary{color:#aab6c5;font-size:10px;padding:4px}
.timer-marks,.custom-color-setting{display:flex;align-items:center;justify-content:space-between;gap:5px}
.custom-color-settings{display:grid;gap:8px}
.custom-color-setting span{min-width:74px;font-size:11px}
.custom-color-setting input[type=color]{width:28px;height:28px;padding:0}
.settings-row{justify-content:space-evenly}
.custom-color-setting{display:grid;grid-template-columns:minmax(0,1fr) 26px minmax(42px,30%) 36px;gap:8px;align-items:center;border-radius:999px;background:#ffffff09;border:1px solid #ffffff19;padding:6px 12px;color:#eff3fa}
.custom-color-setting span{min-width:0;font-weight:500}
.custom-color-setting output{font:500 11px system-ui;text-align:right;color:#bdcadb;font-variant-numeric:tabular-nums}
.custom-color-setting input[type=color]{border:1px solid #ffffff50;border-radius:50%;width:25px;height:25px;overflow:hidden;cursor:pointer}
.custom-color-setting input::-webkit-color-swatch-wrapper{padding:0}
.custom-color-setting input::-webkit-color-swatch{border:0;border-radius:50%}
.custom-color-setting input[type=range]{width:100%;min-width:0;margin:0;accent-color:#dae6f4;cursor:pointer}
.custom-color-settings{margin-bottom:14px}
.dock .chat-composer-btn[type=submit],.side .pm-send{background:#def0ff;color:#102235;flex-shrink:0}
.dock .chat-composer-btn[type=submit] svg,.side .pm-send svg,.sidebar-section-button[data-section=bans] svg{display:block;width:19px;height:19px;stroke:currentColor;stroke-width:2;fill:none}
.sidebar-section-button[data-section=bans]{color:#ffb6ae}
.side.expanded .sidebar-section-nav{flex-shrink:0}
.dock .chat-input{resize:none;max-height:132px;min-height:46px;border-radius:16px;line-height:22px;white-space:pre-wrap}
.dock .chat-composer{align-items:flex-end}
.dock .chat-composer-btn[type=submit]{display:grid!important;visibility:visible!important;opacity:1!important}

.rail-slot .member-flyout{position:absolute;z-index:95;display:grid;gap:3px;min-width:135px;max-width:220px;padding:8px 10px;border:1px solid #ffffff30;border-radius:14px;background:#141920f5;box-shadow:0 4px 15px #0005;color:#fff;pointer-events:auto}
.member-flyout small{color:#aab6c5;overflow-wrap:anywhere}
.member-fly-actions,.ban-row{display:flex;align-items:center;gap:5px;justify-content:space-between}
.ban-rows{overflow:auto;min-height:0;display:grid;gap:7px}
.fluid-avatar-rail{justify-content:flex-start;background:#11151b99;scrollbar-width:none}
.app:before{content:'';position:absolute;inset:0;background:var(--dzv-bg-tint,transparent);pointer-events:none;z-index:0}
`;
