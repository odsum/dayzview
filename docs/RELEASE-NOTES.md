
## 0.19.3
- Centered the bottom media-control icons in the collapsed sidebar to align with the upper rail icons.
- Reduced the collapsed YouTube controls popup by about 20%, including its playback controls and quick-add form.
- Restyled the camera-overlay level pill with a transparent white outline and removed the numeric health and XP pills from camera hover.
- Placed the health and experience rings side by side beside the level pill; ring hover exposes browser-native tooltips with current values.
- Limited the Home garage to cars the player owns; dealership and unowned-car listings no longer appear there.
- Limited the Street Market listings to Downtown; local shops remain available in their respective districts.
- Kept room and YouTube control feedback out of game notifications.

## 0.19.2 - Back to manual fixes.

- Added padding to room-chat and private-message bubbles; inner message surfaces use a neutral dark-gray-to-black gradient while sender color remains on the outer frame.
- Enlarged collapsed YouTube notificationsf and playback controls, then refined their sizing to better match the sidebar, including narrow screens.
- Added `$youtube next`, requester-only `$youtube stop`, `$youtube mute`, and `$youtube <0–100>` / `$youtube volume <0–100>` controls to the message composer.
- Preserved YouTube requester identity across sparse playback frames and server confirmations; request status now clears after confirmation or timeout.
- Restyled the message @mention suggestions as nickname pills.
- Added `$privmsg @username` to open a private conversation and `$privmsg @username message` to open it and send the message.
- Consolidated player request correlation, timeouts, and teardown across the custom and native room layouts.


The People list displays NPC goals alongside careers and relationships. Older engines keep the existing compact view. The matching engine adds career changes, friend warnings and crew setbacks.

## 0.19.0 — City Intelligence

- Room messages and private messages have a translucent sender-coloured frame around solid dark grey text panels.
- Shared links, video previews and playlist links request a separate browser window. Modified clicks keep the browser default.
- The paired engine update makes NPC loyalties, equipment and patrols matter more in street encounters.

## 0.18.0 — City Expansion

Client polish, native chat recovery, local member favorites and moderation, camera overlays,
garage/dealership, conditioning gym, new item artwork and updated city simulation.
Requires engine migration 027 for new gameplay.

# DAYZVIEW release history

[Back to README](../README.md)

## 0.17.40 — Street Gear

- One carried inventory screen, with equipped items on the character dashboard; home vault controls are separate.
- Career is first in Work. Rush Energy can be used at full health and shows temporary bonus HP in the dashboard and camera ring.
- Configurable normal chat visibility (5–120 seconds, default 20); caret hidden outside editable controls. Member moderation actions share the main action row.
- Show camera-close notices when supported by the room event or a confirmed local moderation request; no guessed moderator identity.
- Green speaking ring and microphone badge for minimized cameras in regular Smart Grid only. Pinch & Squeeze is unchanged.
- Final same-version update: searchable emoji picker, Imgur link composer and known-provider link previews with unverified-link warnings. Per-property vault capacities, working-carrier reserve gear and staged robbery loot (engine migration 026).
- Same-version storage update: see each property vault, its occupancy, gear and luxury, with direct equip and local retrieval actions. Carried slots fill first on loot; overflow spans the property portfolio. Carrier slots accept spare luxury.
- Requires matching engine migrations 024–026 for inventory, energy and storage settings. No new extension permissions.

## 0.17.39 — Clear View

- Private inbox rows reveal a remove button on hover or keyboard focus; touch devices show it directly. Removal clears that conversation and its local draft and unread count, not messages on another user's device.
- Camera surface uses zero outer edge padding, preserving the permanent 5px collapsed-sidebar clearance, ranked aspect-ratio fit and performance limits.
- Health/XP use crisp SVG rings with transparent centers and responsive sizes. Location pins are larger. Room, game, vote, volume and moderation actions are grouped into distinct outlined pills; the HUD column and pinch controls remain independent.
- The player panel has an independently collapsible Profile and an Alerts tab, with personal alerts and recent personal game responses in separate accordions. Home retains a collapsible pinned-incident shortcut; command feedback is temporary.
- Higher-resolution native profile avatars for Profile and People, with bounded cached thumbnail fallback.
- Inline connection status in the existing side panel: open StumbleChat when no room is active, or get server setup instructions and enter an engine URL if the game is disconnected.
- Wiki link moved to the bottom of the README.

Extension-only; no new host permissions or database migrations.

## 0.17.38 — Accordions

- Health and XP rings stack vertically, slightly larger and fainter until hovered. The HUD has its own column, outside camera controls.
- Room member rows expand on click; nickname and volume remain at the top. The first row contains PM, hide and ignore; moderators see permitted close-camera, kick and ban actions. Kick and ban still require confirmation.
- Player panel sections collapse independently and remember their state during routine refresh. Home incident alerts and the profile dashboard remain visible.
- Playlist entries, now playing and collapsed playback notices resolve the DJ's account avatar. The game panel can retrieve cached public StumbleChat avatars through the existing extension worker when a direct image is blocked.
- Pinch and Squeeze captures touchpad zoom even over camera controls; the blank overlay surface no longer intercepts gestures. Reduced outer camera spacing.

Extension-only; no new permissions or database migrations.

## 0.17.37 — Personal alerts

- Game profile and online People use the room account's actual avatar, independent of nicknames.
- Home pins the latest 25 private personal incidents, including robberies, raids, attacks, police and hospital outcomes, even without a property. The updated engine supplies history after reload.
- Reputation uses descriptive tiers; new Gilded items have individual WebP artwork.
- All camera sizes share a flexible, scrollable overlay with a 500 ms hover delay. Smaller transparent health/XP rings use heart/star icons below LV at upper left; location and nickname remain at lower right.
- Larger message avatars, subtle shadows and compact padding. The onscreen message input no longer has a YouTube shortcut pill; sidebar YouTube stays unchanged.
- Custom camera kick and ban buttons require confirmation, with the existing role rules intact.

Compatible with engine migration 023; earlier engines continue to show existing home property incident history.

## 0.17.36 — Visual polish

- Dimmed game district backgrounds with a static painted gradient, separate
  from camera and chat content. Improved the setting with a thumbnail, clear
  switch and the current district name.
- Dark blue/charcoal city news palette and muted cyan headings. NPC art uses
  a full square portrait, including the lead story, rather than cropping faces
  into a wide landscape banner.
- Reduced horizontal camera padding while retaining the permanent 5px
  sidebar gutter, centered camera layout and existing GPU pixel budgets.
- Full camera nickname pills take priority over game stats and can wrap on
  narrow cameras. Health and XP rings are smaller.
- Extension-only update; use the existing engine milestone hotfix.

## 0.17.35 — Milestone

- Playlist is an explicit, operator-only sidebar tab. Joining, viewing, expanding
  the sidebar and add/remove announcements never fetch the playlist. Manual
  refreshes have a 15-second minimum interval; timeouts and server refusals
  trigger backoff. Both add forms share one action gate, with no automatic retries
  or follow-up playlist requests.
- Close/advance beside mute in both the expanded player and collapsed YouTube
  pill uses the server-confirmed current queue ID; unavailable to ordinary members.
- Icon-only room tabs, two popup settings tabs, district background option,
  camera health/XP rings, online room avatars, revised city news and home/access
  panels. The UI alone still works without an engine connection.
- Matching engine migration 022 adds configurable police case expiry and
  locally stationed officers, business protection, bounded NPC crew retaliation,
  and four new luxury items (generic item imagery until bespoke art is ready).
- The canonical [HU$TLE City wiki](https://github.com/odsum/engine/blob/main/docs/wiki/Home.md)
  is kept in the engine repository, with links from the extension.

The live room and PostgreSQL integration suite must still be checked before
a production rollout. This release does not add Chrome permissions.

## 0.17.34 — City Life

- Delayed camera hover actions, improved level/health/district HUD, centered camera stage, and video-only Minimize button with audio-preserving avatar bar in both layouts.
- Reconcile native broadcast lifecycle events and newly attached streams to recover returning cameras.
- Read-only YouTube playlist for ordinary viewers when the server supplies it; playlist edits remain role restricted.
- Kick/ban notices show identified moderator and target avatars. Real room avatars in the game player list.
- Recover player and operator connections from joined room identity and serialize host startup attempts.
- Optional matching engine migration 021 introduces persistent NPC economic activity, property, equipment and vault management.

## 0.17.17 — Living city

Requires the matching engine with `007_living_city.sql`. Upgrade and restart
the engine first, reload DAYZVIEW at `chrome://extensions`, then refresh the
room. No engine URL, player token, bot key or prefix reset is required.

- Jobs: find gigs, apply to new creative or public-service careers, work shifts
  and view career skill levels. Choosing another eligible job switches careers.
- Hustles: server-issued mission IDs have a **Do gig** shortcut when supported.
  The engine buys any missing supplies and pays the net reward in one action;
  older engine replies retain Accept/Deliver controls.
- People: **Talk** opens NPC contacts and actionable gig offers. The list uses
  the last server-confirmed roster, including NPCs that have moved districts.
- Streets: City news shows real events. Police case cards offer Patrol actions.
  Random NPC encounters and private victim alerts come from the engine.
- The grow shortcut buys missing game seeds and starts a plot together.
- Regular layout, custom layout and bot command routing all recognize
  `gig`, `talk`, `news`, `patrol` and `grow start`. Use your configured
  prefix. Detailed balances, skill sheets, gig payouts and case replies still
  use the existing player/private routing rather than public room chat.
- The new career cards reuse existing bundled artwork; no new images or
  background media are required. Existing sidebar member filters, PM inbox,
  native chat transport and operator dashboard are retained.

A simple first session (prepend your saved prefix to each command):
`jobs` → `apply designer` → `work`, followed by `hustle` → `gig ID`.
The extension does not decide rewards, criminal outcomes or wages.

## 0.17.18 — City power and civic leadership

All command names below are unprefixed; use the toolbar popup's selected prefix
when typing in chat. The engine keeps its existing wire protocol for older
adapters. The console adapter independently accepts `GAME_PREFIX` for local
testing. No server-side prefix configuration is required for DAYZVIEW.

| Goal | Short gameplay loop |
| --- | --- |
| City Boss | `ranks` — top five by total character XP, with equal XP sharing rank |
| Personal progression | `career` — current city rank, job and strongest skills |
| Skill champion | `skills`, `work` or `gig ID` — independent career skill progress |
| Community opportunities | `event` → `challenge` (one per character per 30-minute window, fixed 45 XP, 1 reputation and 12–18 skill XP) |
| Business/creative | At level 2, `apply entrepreneur` or `apply producer` → `work` |
| Streetwise | Successful NPC encounters and shop theft earn bounded XP; successful heists train Streetwise |
| Politics | At level 2, `apply politician` → `work` to train Civic Leadership |
| Election | As councillor, `campaign`; established level 2 players use `election` → `vote NAME` |

Events rotate by city and are optional; no purchase, streak, randomized payout,
or penalty for missing a window. Election rounds begin Mondays at 00:00 UTC.
One candidacy and one vote per character per weekly round across cities, no self-votes, no voting
rewards. The previous round's unique highest vote-getter becomes honorary
Mayor; ties and zero ballots leave the title vacant. No moderation, money
or police powers are granted. NPCs do not rank or vote; active host accounts are excluded from current rankings and candidacy lists. Street-crime XP shares a 120-second reward cooldown; PvP fights and muggings do not award progression, preventing direct PvP XP farming. The public board lists
in-game names, XP, level, job and skill champions; ballots, personal career
details, finances and inventory remain private. Native bot PMs can be read by
the host; players with no PM transport cannot cast a private ballot.

DAYZVIEW's player side panel now has a Power section, with action buttons
for events and elections. The operator dashboard displays public rankings and
election candidates; the prefix is edited only in the popup. Ordinary chat
still uses the native transport in both layouts. The floating message dock
no longer contains game shortcut buttons; game actions are in the side menus.


## 0.17.19 — HU$TLE

NSS Presents: Mo’ Money Mo’ Problems. A two-second title splash appears once
after successful player admission in either layout, never in operator mode.
It has no pointer interaction, no sound, and honors reduced-motion preferences.
The compact sidebar HUD and Chrome player panel include district travel,
local jobs and gig cards, player stats and city rankings. Gigs list at most
three current offers per district; travel to the contact using the map or
configured prefix plus `go downtown`, then choose the gig. Existing art is
reused for other jobs; three new gig illustrations and a city map are included.
The engine's carried-cash risk is capped; savings in the bank are unaffected.


## 0.17.20 — HU$TLE City

The updated title and sidebar wordmark share the same art. The title splash
lasts two seconds after loading, fades in/out, appears only once per successful
player room session, and never blocks chat or appears in Operator mode.
Reduced-motion users get the same duration without animation.

The player panel refreshes local gigs and live market stock after successful
actions and travel. The people tab follows the actual local roster. Duplicate
in-flight commands are disabled; background refreshes do not overwrite the
latest visible action result. Jail status shows time remaining and the
server-confirmed bail price. Repeat arrests within seven days progressively
increase jail time (up to three surcharges, capped at 20 minutes by default).
Player and Operator roles, the custom prefix, and native room chat remain separate.

### Verification

```sh
node --test tests/*.test.cjs
DAYZVIEW_TEST_CHROMIUM=/path/to/chromium node --test tests/*.test.cjs
```

Install Playwright in the test environment to run the browser-backed native
chat fixtures. The matching engine README documents the optional browser +
database acceptance test for the real player panel. The release includes
test reports and incremental patches.

### 0.17.21: native relay and city dashboards
- Public city news controls **unsolicited** city events only. Off advances the feed cursor without sending updates or redirecting them to PM. Explicit news, travel, work, gigs and public crime replies still reach the room.
- Personal data (profile, help, wallet, gear, bag, skills, private organization/police details and ballots) stays in native PMs; no native PMs are used for extension players. Their personal command results and private events are available in the game sidebar.
- Native bot onboarding: any recognized command prompts `join <gamename>`; no auto-selected name. The first naming follow-up can bypass the four-second cooldown once.
- Stable location and item IDs appear in map/market/inventory; e.g. `go 2` and `buy 1 3`. Gigs retain their existing numeric mission IDs.
- Operator Analytics shows session-only chat counters and city metrics. Ignore names under popup/host settings; exact case-insensitive matching. Other game-like prefixes are heuristically excluded from chat rankings and hidden in custom view.
- NPCs accumulate savings/XP, found crews and recruit eligible residents. Human invitations require explicit acceptance; no forced membership.

## 0.17.22 — Academy, estates and recovery

- Jobs and You expose the City Academy; use the existing skill track, select
  a workshop in Downtown, and see its skill XP and certification status.
- Estate shows the current city's properties, bank purchase prices, rent and
  owned units. Refresh the portfolio before purchase or sale; collect rent
  from the same tab.
- The private player HUD distinguishes hospital recovery, pending court
  hearings and bail-eligible sentences. Hospital and court controls open
  private game replies. The bot continues using PMs for personal results.
- Six new original item illustrations, equipment kit details, and numbered
  shortcuts accompany the engine catalogue. Property cards reuse district
  backgrounds rather than representing them as exact real buildings.
- The toolbar popup alone defines the command prefix. Buttons normalize the
  wire protocol; no hardcoded question mark is required in player-facing text.

Use with the matching engine release and migrations 011–013. Reload the
unpacked extension after upgrading. Existing chat and operator settings remain.

### Database-first game catalogue (0.17.23)

The connected player panel fetches the active room catalogue from
`GET /v1/rooms/:room/catalog` using its existing player token. It refreshes every
30 seconds, resets on seat change, and labels unavailable/stale data. Map,
career, item and property definitions no longer require a new extension build
when an administrator edits the engine database. Shop prices/stock and personal
property holdings still come from their own live commands.

`data.js` is now an offline preview and shipped art registry, not a live game
configuration source. `scripts/sync-content.mjs` regenerates that registry for
art releases; database-defined content without matching shipped art uses generic
icons. Live command hints use current database shortcuts. The operator relay
key cannot edit the shared game catalogue. Upgrade the engine before loading
this version. See engine/DATABASE_SETTINGS.md for the data model and future
admin settings boundaries.

### 0.17.24 — Player panel and command guidance

- Camera tiles show a subtle, white level badge for matching players in the
  current game's city. Non-players do not receive a level badge.
- Hover expansion is restricted to room/member avatar targets; inbox and
  settings shortcuts open their own sections directly. Footer/media controls
  stay aligned, with compact icon navigation in the game panel.
- The map-pin beside the bank toggles the travel atlas. People lists use
  compact local rows with player level, NPC job/role and relationship stance.
- Unavailable actions are dimmed when the authenticated snapshot supplies
  a known restriction (for example cooldown, price, stock, location, status,
  equipment or eligibility). The engine always validates the actual action.
- A registry-backed command directory in the game panel makes all registered
  actions discoverable. Typing a misspelled command using your configured
  prefix requests a short, contextual usage hint rather than posting it as
  normal chat. Other prefixes are not executed as this game's commands.
  Native/lite and operator modes use the same engine guidance. Normal
  messages and non-game private messages continue through native transport.

Use with the matching engine (migration 015). Older engines may fall back to
the profile command when a private snapshot route is unavailable.


### 0.17.25 — Home base and property protection

Open **Estate** to see your selected home, gear, bag, house vault, security history and
property portfolio. Choose any owned deed as your base. Cash purchases, mortgages, daily
market/resale values, rent and loan payments use live server data. Install a basic alarm
or hire a temporary NPC police patrol using the new **Home security** buttons. Unavailable
purchases are dimmed; security stays with the purchased deed. The police detail expires
without automatically charging you again. Home alerts open the private security log;
normal city news is still independent of those alerts.

Examples with the prefix set to `$`: `$home 3`, `$home go`, `$home alarm`,
`$home police`, `$home security`, `$heist username`.
In custom/native player mode, personal results stay in the game interface. In operator
mode the same personal queries use PMs, while command-driven raids have public results.
The README gallery above contains the five original Chrome Web Store submission
previews. The new security controls reuse the current district artwork and new shield icons.

The popup **Ignore chat & scoring** list accepts exact nicknames or usernames (case-insensitive).
Select a suggested account from the active custom room or enter the name manually and click
**Add** (or press Enter); remove any entry with its × button. This hides the selected accounts'
ordinary public bubbles immediately, excludes them from message-based rankings and bot analytics,
without changing which users may send game commands to the relay. It does not suppress
private inbox conversations or hide cameras. Native room view is not modified by this popup filter.


### 0.17.26 — Kingpins, camera HUD & arsenal

![Rafael El Rey Varela](../assets/npcs/rafael-el-rey-varela.webp)
![Dante The Crown Moretti](../assets/npcs/dante-the-crown-moretti.webp)

* Rafael (LV 25, The Docks) leads Reyes International; Dante (LV 22, Little Italy) leads The Crown Syndicate. Both are original fictional NPCs, rival gang leaders with recruitable crews and rotating district gigs.
* Four additional residents and four original fictional weapons use the existing amber/teal item artwork palette. Use shop shortcuts 26–29; live prices and eligibility come from the engine.
* Camera HUD: subtle level, green/red health bar, compact fictional district marker. The center hover row offers private messages, eligible player fights/mugs, and separate up/down camera votes. Controls are local to the room and respect game mode and district availability.
* Authenticated player and operator event polling carries city-scoped level, health percentage and district updates. No private balances or real-world location information is in the camera payload. Update the engine before the extension.


### 0.17.27 — Camera performance and responsive actions

* **Settings → Camera rendering:** Performance (default) limits total displayed
  camera pixels to 1.44 million physical pixels, with a 960px physical-width cap
  per largest tile; Balanced uses 2.07 million and 1280px; Full size uses the
  previous ranked layout and 1920 CSS-pixel largest tile cap. The existing
  container-width slider still works. Performance and Balanced preserve the
  full camera frame instead of cropping it. These are display budgets, not
  WebRTC resolution or bandwidth settings; performance depends on browser,
  hardware, source streams, DPR and room activity.
* Ranked positions are cached and snapped to whole pixels. Small and tiny
  cameras show smaller controls and an overflow-safe action deck for messaging,
  voting, game actions, volume, hide and moderation.
* Video discovery and native controls reconcile less often; the existing native
  video is still adopted once, never cloned, and there is no additional
  MediaStream attachment. The separate voice analyser is suspended while
  the tab is hidden or native settings are displayed. Audio playback continues.
* Camera/player presence only updates the HUD when the public data changes.
  Decorative compositing effects are reduced in Performance mode.
* The splash uses a smaller WebP and fades in/out over two seconds after
  loading. The original PNG remains in the repository for artwork and docs.
* No engine/schema update is required from 0.17.26. No new permissions.

### 0.17.28 — Camera mute and control regression fixes

* Corrected a false mute badge on every camera after a roster or owner refresh.
  Camera mute, volume slider and button state share one cached render path.
  Native volume changes are reconciled even without a custom UI event.
* Guest listening volumes are isolated by session handle; authenticated
  accounts use their native username preference. Legacy handle-only aliases
  are no longer applied to other accounts. Changing the master room volume
  preserves explicit per-user levels. Invalid volume values are ignored.
* An explicit native video ID is authoritative; unknown/disconnected users
  cannot inherit another camera's PM, game or moderation controls.
* **Settings → Camera info:** toggle nickname, level, health, district, mute badge and speaking outline off/on. Mouseover actions stay available and the choice is remembered.
* Compact tiles now use the same non-overlapping action deck as small/tiny
  tiles; the 0% camera width setting hides the entire camera region.
* Regression tests reproduce the old false-badge failure and check long-running
  refreshes, isolated volume settings, ownership changes, inactive cleanup,
  camera budgets and the existing extension features. No new permissions or
  engine/database update.


### 0.17.29 — Pinch & Squeeze Mode

* **Sidebar fix build verification:** the toolbar footer reads `0.17.29 (rail layout)`. Reload the extension and then the current room. The popup detects an older mounted room layout and asks for a room reload rather than disconnecting live media automatically. Native chat diagnostics now include the room layout revision and measured sidebar/stage gutter.
* **Permanent rail gap:** the collapsed rail always reserves its measured viewport width plus a 5px gutter. The expanded panel is permitted to overlap the room, without resizing the cameras or the Pinch & Squeeze avatar bar. The camera stage is explicitly inset and paint-contained; the avatar bar uses CSS anchors within the camera area. Both Smart scaling and Pinch & Squeeze fit the available stage, including narrow windows. Chat, speaking pills and the draggable message box also stay outside the collapsed rail.

* **Settings → Pinch & Squeeze Mode** is optional and off by default. Hold and drag a camera surface; release over another tile to swap its exact spot or over available space to move. Existing camera action buttons, sliders and HUD settings are preserved.
* Pinch directly on a camera with two touch pointers (or a precision touchpad pinch where Chromium emits a modified wheel gesture); spread to enlarge and squeeze to shrink. Shift + mouse wheel, or focused-camera `+`/`-` keys, provide desktop resizing. Focused-camera arrow keys swap with the nearest camera in that direction. Escape cancels a grab.
* Other tiles preserve their desired sizes/anchors where possible and adapt to conflicts. Small video tiles become clickable avatars; click an avatar to restore video. Camera audio and speaker tracking continue; the original media element stays attached and its display is hidden when collapsed. No new stream, track changes or bandwidth controls.
* Custom positions are stored on this browser per room using registered usernames, never reused guest handles; guests/unmatched/duplicate camera IDs are session-only. Reset camera layout clears the room's custom preferences; disabling the mode returns to ranked smart scaling without erasing the custom layout.
* Rendering uses the existing quality display budgets, one animation frame for drag/pinch updates, whole-cell placement and transient transform-only move animations. Voice/rank ticks do not rearrange a manual layout. Reduced-motion settings suppress move animation. Actual GPU savings and hardware touch behaviour require live-room testing.
* Extension only; no new Chrome permissions, engine migration or backend change.


### 0.17.30 — YouTube rail & quick settings

- Hover over the collapsed YouTube icon for a compact volume/mute pill. Click to add a link or search directly (operator permissions are retained).
- YouTube starts at 20% for a fresh tab session; mute, unmute and volume changes are shared with native playback and both sidebar controls.
- The queue is now explicitly requested from the joined room socket, using the native `youtube/playlist` response (`tracks`, including queue-only IDs, thumbnail and username). Use the queue refresh icon to retry. Room operators can remove upcoming entries using their native queue ID.
- New videos display a short artwork/title/requester notice next to the collapsed rail. A join snapshot or expansion does not replay old notices. If the server does not supply a requester, the notice says Room playlist.
- Collapse the Settings tab for direct City news and Camera info switches. The fixed camera gutter remains unchanged.


### 0.17.30 — YouTube final (includes the 0.17.31 popup fix)

- The final build retains the requested manifest version 0.17.30; the popup footer identifies it as **0.17.30 (YouTube final)**.
- Expand the sidebar to load the native playlist automatically after a short hover grace period. The queue stays synchronized after playback, add/remove frames and server notices while the panel is open. Rapid changes share a refresh, fresh snapshots are reused on reopen, and the refresh icon remains available as a manual retry.
- Room joins, reconnects, collapsed playback and returning from native settings do not start background playlist requests. The custom socket listener consumes playlist replies before the native search modal handler, including late-mounted clients; other native dialogs and playback events are preserved. A missing reply times out without automatic retries.
- The current playing card has a top-right close button for room operators. Like the native player, it removes the actual queue ID and lets the server advance or stop playback. The button is disabled while the ID is unavailable or the removal is pending. Upcoming entries use the same permission and removal checks.
- Playlist snapshots account for the native first-row playing track, including queue-ID-only rows, and do not duplicate it under Up next.
- Add/remove notification cards display the actor's nickname and avatar (or initials) when the server identifies them, with deduplication across structured events and system messages. The original requester is not presented as the remover without evidence.
- The collapsed hover volume pill, click-to-add form, fresh-session 20% volume, now-playing artwork notification and Settings shortcuts remain. No engine, database or Chrome permission changes.

### 0.17.32 — Street Market

![Downtown Street Market](../assets/businesses/street-market.webp)

- The existing Market tab includes player listings, quantities, seller names, condition, upgrades, and a simple listing form (price and quantity). Travel Downtown to sell or buy. Select a specific listing or Quick buy a grouped item; quick buying picks the lowest price, randomizing tied sellers. The price shown is the quick-buy ceiling. Reserved stock stays in your bag marked ON SALE until purchased or cancelled. Seller payments go directly to the seller; no claim button.
- In the existing People tab, registered players use their StumbleChat avatar and current nickname, with a fallback icon. NPCs retain their game art. The custom room composer suggests registered usernames and current nicknames after `@`; selections insert the stable username. Native StumbleChat clients without DAYZVIEW do not have this custom mention picker.
- Type your configured prefix plus `join` or `hustle` to join using the registered account. Bot-only players can receive the welcome and download link by PM. Use `link` to renew a one-time link code for newly bot-created accounts; enter it in the popup's Game server settings. Previously reserved bot accounts may need administrator recovery.
- The updated engine supports direct gifts and bank transfers, short reusable IDs, equipment condition, and equipped-armour max health. Private game results stay in the player interface; native bot replies follow the public/private policy. Marketplace announcement cards are independent of ambient public city news.
- Upgrade both repositories together. Reload the extension and room after updating the engine and applying migration 018. The previous YouTube final fixes and existing camera controls are retained. No new browser host permissions are needed.


### 0.17.33 — Gilded

![Gilded Luxury](../assets/businesses/gilded.webp)

The **You** tab combines a character dashboard, avatar, four equipment slots,
health/XP, finances and a single actionable carried inventory. Equip, unequip,
consume, list/sell, pawn, repair and store actions are surfaced where appropriate;
disabled controls explain requirements. The **Estate** tab separates owned
home-vault contents from carried valuables and shows the outcome of the server
vault check in the security log. The **Market** tab combines private listings
and real used pawn lots, preserving condition and pricing. Gilded Luxury in
Downtown and the existing grocery/diner now have ten new illustrated goods.
Rush Energy is a fictional timed health effect. Home and bank details stay in
the personal game panel, or private bot replies for native players.

Install matching engine migrations 019–020 first, back up your database,
then reload the extension and room. Popup should show 0.17.33 (Gilded).
