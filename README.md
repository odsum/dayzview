# DAYZVIEW

Stumblechat UI/UX Update + NSSGame Notification System.

## Installation

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select this project directory.
4. Open a `https://stumblechat.com/room/*` page.
5. After source changes, reload the unpacked extension and then reload the room.

## Turning it on and off

Click the DAYZVIEW toolbar icon. The menu has a **Custom UI** switch, a status line for the current tab, and `NSS - dayzview version <version>` (read from `manifest.json`).

- **Off:** the page scripts are unregistered, so nothing is injected and the site runs as if the extension were not installed. Open rooms drop the custom view immediately and keep their call. The toolbar icon shows an `OFF` badge.
- **On:** the scripts are registered again and open rooms are injected in place; they are not refreshed. Enabling after the page is already connected attaches to the native socket where available.
- The setting is stored in `chrome.storage.local` and shared by every room.

There is no in-page toggle. **Media settings** (side panel) temporarily shows the native page, because its settings dialog lives there; use **Back to DAYZVIEW** to return.

## Layout

- The collapsed side panel is a slim rail: room image, a YouTube mark, the top ranked avatars (`+N` for the rest) and the media buttons.
- Hovering or keyboard-focusing the rail opens it. Top to bottom: room title, topic and room volume; **YouTube** (now playing with progress, add box for operators, moderators, supers or owners, queue); **In the room** (scrolling member list; hover a row for volume, hide, ignore and message); **Settings**, including game masters/prefix, camera container width and a game-notifications toggle; media buttons with labels.
- When the sidebar is collapsed in the Settings tab, notification, Hunt, Rob and Bank icons remain available on the rail.
- Settings collapse away when the sidebar collapses; in the collapsed Settings tab, the four action icons are shown vertically on the rail.
- Camera tiles fill the remaining page. Chat is an overlay on the right. Typing anywhere opens the message box next to the pointer.
- Motion is short (about 140 to 420 ms) and is reduced to simple state changes when the system asks for reduced motion. All icons are one SVG set in `icons.js`.

## Source map

| File | Responsibility |
| --- | --- |
| `manifest.json` | Permissions, toolbar menu, background worker |
| `background.js` | Registers or removes the page scripts (the on/off switch) and applies changes to open rooms |
| `popup.html`, `popup.css`, `popup.js` | Toolbar menu |
| `icons/` | Toolbar icons |
| `theme.js` | Shadow DOM styles: tokens, controls, panel, chat, cards, cameras |
| `filters.js` | Filters, ranking, voice and game-master configuration |
| `core.js` | Shared state, event bus (`ctx.subscribe`/`ctx.emit`), safe storage, DOM helpers, roles, lifecycle, public `SUI` API |
| `icons.js` | Icon set, `ctx.icon`/`ctx.iconButton`, emoji-to-icon swap for game cards |
| `socket.js` | Taps the native WebSocket, tracks roster/topic frames and emits events |
| `native.js` | The only file that reads the site's own objects and DOM: per-user volume, hide/ignore/message, native controls |
| `game.js` | Parses game-master replies and builds game-card views |
| `chat.js` | Messages, game/room/YouTube cards and expiry |
| `cams.js` | Native video discovery, audio analysis, ranking and camera layout |
| `youtube.js` | YouTube playback and queue state, the sidebar section, adding videos |
| `sidebar.js` | Room heading, member list, game settings, speaking pills |
| `media.js` | Broadcast, screen share, mic and hide-myself buttons |
| `dock.js` | Message box, mentions, shortcuts, sending |
| `main.js` | Assembles the page and runs the single scheduler |

The page scripts run in `MAIN` in the order listed in `PAGE_SCRIPTS` in `background.js`; later files depend on `window.__SUI_CTX` or `window.__SUI_THEME` created by earlier ones. When you add a file, add it there.

## Configuration

Edit `filters.js`.

- `hideTypes`, `blockUsers`, `onlyUsers`, `textExcludes`, and `textIncludes`: chat filtering.
- `hideQuestionMarkMessages`: hides messages starting with `gamePrefix` that aren't recognized game commands.
- `gameMasters`: identities whose emoji-first replies are game events; defaults to `cocaine_model`.
- `gamePrefix`: command prefix used by game commands; defaults to `?` and can be changed in Settings.
- `hideGameMasterEmojiMessages`: hides emoji-first replies from configured game masters.
- `hideRoomEvents`: hides join/exit/broadcast cards.
- `voiceThreshold`, `rank`, and `rankMargin`: voice/layout ranking settings.
- `custom`: optional final `(frame, senderName) => frameOrFalse` filter hook.

## Commands

- `?<game command>` (for example `?hunt`) creates a game card.
- `?youtube <YouTube URL|search>` sends the native YouTube add payload. Supported URL forms include watch, shortened, embed, Shorts and timestamp parameters.
- Normal Enter-submitted text sends `{stumble: "msg", text}`.

Game-master replies beginning with emoji are game events and are not counted as normal chat points. Normal game-master text is treated normally. Messages beginning with `?` do not add chat/ranking points.

## Member sidebar actions

Hide, ignore and private-message controls are delegated to the native page's user-menu actions where those native controls exist. Availability depends on native menu/state and can differ for guests or users with moderation restrictions.

## YouTube

When the extension is enabled after the room is already connected, the YouTube controls derive the current user's role from the live `StumbleChat` roster/self objects rather than requiring a newly received join or role frame.

The extension observes native `youtube` frames:

- `play` displays a YouTube card and sets *now playing* (title, thumbnail, progress from `duration` and `time`).
- `stop` displays a stopped card and clears *now playing*.
- `playlist` (`tracks`, `playlist`, `items`, `queue` or `list`) fills the queue. The extension does not request the queue during initial injection; it waits for native frames. Adding a video may request a refreshed playlist after the add.
- `add` appends to the queue and `remove` drops an entry. Track payloads may be direct or nested under `track`, `item`, `video`, `entry`, or `queueItem`.
- Playlist additions are shown as YouTube playlist cards, including matching `has added YouTube track` system lines.
- Initial playback is read from `joined.room.youtube` (the top-level `joined.youtube` is also accepted).
- The add box sends `{stumble:"youtube", type:"add", id, time}`, the same payload as `?youtube`.

## Custom page background

The Settings side-menu section has a **Background color** picker. The selected color is saved locally and applied to the DAYZVIEW page.

## Room/topic WebSocket format

The current implementation observes:

- `joined.room.topic` for initial topic state.
- `{stumble: "room", type: "topic", topic}` for topic updates.
- Room/user color fields when present are used as a best-effort room-avatar accent.

WebSocket formats may change on the live site.

## Media and cameras

The original page remains mounted and is visually hidden, so it continues to own the WebRTC session. Custom media buttons dispatch the native media control events rather than recreating the site's mediasoup transports.
On refresh, `native.js` watches `#modal` and reveals the native page when that modal becomes visible.
When the modal closes, native modal mode automatically returns to the DAYZVIEW UI.

Camera tiles mirror native `<video>` elements, use a local analyser for speaking state, and never reroute or replace native audio. Camera/user matching is best effort.
The extension mirrors the microphone in a muted state by default when broadcast controls initialize.

## Console API

```js
SUI.frames;
SUI.on((frame) => {});
SUI.send({ stumble: "msg", text: "hello" });
SUI.url;
SUI.diagnostics();
SUI.destroy();
```

`diagnostics()` reports structure and field names, not chat text or names. `destroy()` removes timers, listeners, observers, UI and restores the page WebSocket.

## Development checks

There is no package/build system in this project. Before loading an unpacked extension, syntax-check every JavaScript file:

```sh
for file in *.js; do node --check "$file" || exit; done   # includes background.js and popup.js
```

Reload the extension and room after changes, then check the browser console for initialization/runtime errors.

## Known limitations

- Private-message and moderation behavior still depends on native-page controls.
- Live WebSocket shapes are not part of a published SDK and may require updates.
- Camera ownership matching is heuristic.
- Browsers may require a user gesture before Web Audio analysis resumes.


# LOG
## Updates
0.9.2 
 - Removed blur effects from voice notications and message popup (5-10% GPU Decreased) (I miss the blur effect but performance!)
 
0.9.1
 - fixed some youtube stuff.
 - Removed blur background from side panel.
 - commeted out music visualizer from Youtube from side panel.
 - GPU down 15-25% because of the above.

0.9.0
- Removed hide icon from the sidebar, works on your self camera box to hide your video.
- Performance Cleanup:
    1. Optimized camera ownership detection and DOM traversal.
    2. Removed unnecessary array allocations in camera discovery.
    3. Made speaker rendering event-driven instead of rendering every 250 ms.
    4. Improved private-message synchronization with keyed lookups.
    5. Coalesced private-message DOM updates using animation frames.
    6. Avoided redundant text and title updates.


0.8.9
- Mod commands (on cam, sidemenu)
- Fix bug of user settings being close on enable/disable.
- moved nick to right side on cam, added controls on mouseover same spot.
- added in width for cam container in settings.s


0.8.8
- Added permissions for youtube on the sidebar for operators only.
- Fixed nick pills on cams to fit. 
- Added in a native pull of initial modal from the original site, load right into extension.

- Moved Mute, Ghost next to volume nob on cams
- Made the vote up/down cam a little more transparent 

TO-DO:
- monster design with NSSGame, get Ricky to review.
- Private messages (sidemenu)
- Game setting tab to rename to Settings and in collapsed view have game shortcuts icons 
- Publish to Chrome Store
- kick/ban/close haven't been tested
- youtube video into a cam spot
- other music players, soundcloud, etc

Bugs:
- GPU high usage.    Stumblechat.com normally uses 10%-50% GPU current extension is using 30%-70% (Window sizes?)
- youtube doesn't pickup existing song playing in the room before enabing
- cameras freeze
