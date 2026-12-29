# DAYZVIEW — NSS Game Network

StumbleChat custom room interface and HU$TLE City game client.
**Current version: 0.17.33 (Gilded).** Use the matching
[city engine](https://github.com/odsum/engine) with migrations through
`020_food_and_energy.sql`.

![HU$TLE City — NSS Presents: Mo’ Money Mo’ Problems](assets/ui/title-screen.png)

## Chrome Web Store preview

The following five promotional screenshots are the DAYZVIEW Chrome Web Store
submission artwork (1280×800). They illustrate the custom interface and game
features; some panels are promotional mock-ups, not live screenshots of this release.

| Smart camera layouts | In-room game dashboard |
| --- | --- |
| ![DAYZVIEW smart cameras and sidebar](docs/chrome-web-store/01-dayzview-smart-cameras-1280x800.png) | ![HU$TLE City game panel](docs/chrome-web-store/02-dayzview-game-panel-1280x800.png) |
| **Custom game notifications** | **City power and consequences** |
| ![Game notification cards](docs/chrome-web-store/03-dayzview-game-notifications-1280x800.png) | ![City progression and consequences](docs/chrome-web-store/04-power-and-consequences-1280x800.png) |

**Operator mode and inbox**

![Host dashboard and private messaging](docs/chrome-web-store/05-dayzview-host-and-inbox-1280x800.png)

## 1. Install / upgrade the extension

```sh
git clone https://github.com/odsum/dayzview.git
```

1. In Chrome or Chromium, open `chrome://extensions` and enable **Developer mode**.
2. Select **Load unpacked** and select the DAYZVIEW folder containing `manifest.json`.
   No build step or npm install is needed for the extension.
3. Pin DAYZVIEW's toolbar icon and sign in to a StumbleChat room.
4. When upgrading, update the files in your existing unpacked directory, click
   **Reload** on the existing extension, then reload the room tab.
   Keeping the same extension ID preserves saved settings. Do not remove the extension
   unnecessarily.

## 2. Set up the game engine

You need Node.js 22.6+ and PostgreSQL 15+ on the engine machine.

```sh
git clone https://github.com/odsum/engine.git
cd engine
npm ci
cp .env.example .env
```

For a new local database only: change the password in the supplied
`docker-compose.yaml`, then `docker compose up -d postgres`.
If you already have a database, keep it and use its existing credentials.
Edit the engine project's `.env`:

```dotenv
PGHOST=127.0.0.1
PGPORT=5432
PGDATABASE=appdb
PGUSER=appuser
PGPASSWORD=REPLACE_WITH_MATCHING_DATABASE_PASSWORD
HOST=127.0.0.1
PORT=8787
BOT_ROOM_KEYS={}
```

```sh
npm run serve
# Another terminal:
curl http://127.0.0.1:8787/v1/health
```

Expected health: `{"ok":true}`. The engine automatically migrates the
database during startup; back it up before upgrading, and do not reset it.
The project `.env` is loaded automatically, but already exported environment
variables override it. For a remotely hosted engine, use its reachable HTTPS
URL and ensure the proxy forwards Authorization headers.

Full engine configuration, API, database, and standalone test instructions:
[engine README](https://github.com/odsum/engine).

## 3. Choose a mode

| Mode | Player identity | Interface |
| --- | --- | --- |
| Regular play | Your signed-in StumbleChat account | Personal game cards and player panel |
| Room bot / operator | Neutral host account (not a player while hosting) | City dashboard, player/NPC rosters, aggregate stats and settings |
| Observer | No game commands | Other rooms while bot mode is enabled |
| DAYZVIEW disabled | No extension game | Native site |

The master **DAYZVIEW enabled** switch controls the extension. **Custom room
view** off leaves the native chat intact but retains game commands/notices.
Both settings are shared by all rooms. When switching from custom view or an
older transport to native mode, use **Reload current room** in the popup. A
clean document is required to remove callbacks the site may have already
cached; the extension does not silently reload an active camera session. Media settings temporarily shows
the native media dialog; use **Back to DAYZVIEW** to return.

### Custom room sidebar

- **Settings** keeps only room appearance: a compact background color swatch,
  an accessible bell button for city-news notifications, and camera width.
  Change the command prefix, extension mode, game server and bot configuration
  from the toolbar popup.
- **In the room** defaults to ranked members. Filter by individual muted users
  (volume at zero, not room-wide mute), Admin, Owner, Super, Moderator,
  Operator, Member or Guest. Filtering the member list does not change camera
  rankings or the actual room roster.
- **Messages** is the native StumbleChat private-message inbox in the custom
  view. Click the inbox icon in the header, pick **New message** and search
  for a recipient, or use the message action next to a member. Read or send a
  message without opening the native page. Enter sends; Shift+Enter inserts
  a line break. The collapsed sidebar shows the total unread count, and when
  the Messages tab is selected, up to six conversation avatars with unread
  badges and an overflow shortcut. Collapse using the arrow or leave the
  sidebar. Unread counts clear only when the selected conversation is visible.

Private messages use the existing room socket and the `pvtmsg` envelope;
they never go to public chat or the game engine, even when they start with a
game prefix. The actual recipient can be a room bot. In custom host mode
ordinary PMs remain available, but automated outgoing relay messages are not
injected into the personal inbox. The custom inbox honors the native PM and
ignore settings. It keeps up to 80 conversations and 100 recent messages per
conversation in memory only, with no persisted message history. The composer
keeps a draft on send failure, accepts up to 500 characters (or the site's
lower composer limit), and does not automatically retry. A new room session
clears its history and drafts; the inbox cannot import historical messages
from StumbleChat's private native state or recover messages sent before the
custom view attached. A successful socket send is not a delivery/read receipt.

### Regular play (and first test)

1. Open the toolbar popup; enable DAYZVIEW and choose your **Command prefix**.
2. Under **Game server**, enter the engine URL (local example:
   `http://127.0.0.1:8787`), click **Connect**, and grant the requested
   server-origin permission.
3. Keep **Run as game bot** off. Sign in to a room with a normal player account.
4. Reload the room and try `look`, `help`, and `hustle`.
   DAYZVIEW attempts to enter and create your player automatically. If prompted,
   use `join` or `hustle`. The registered username is the identity, and your current room nickname is your display name.
5. Use the player sidebar and local command cards to play. The compact header
   shows your level, XP progress and bank balance from the engine. It refreshes
   privately, at most once per 10 seconds per room tab, without chat notifications.
   Your personal responses are never sent as ordinary room chat.

With **Custom room view** off, use the site's original message box. The
native player adapter routes each public submission through one of two paths:
recognized commands with the saved prefix go directly to the game engine and
show local notices; ordinary text, wrong-prefix text and unknown commands
are sent once to the existing StumbleChat room socket using the same native
message format as the custom layout. No second socket is opened and no send
method is overwritten. On a clean native page a passive constructor observer
reads the room's joined frame immediately, since room.js keeps its identity
private. Native slash commands and private conversations retain native handling.
After a matching public self-echo from the room, the adapter checks whether
the site rendered that message. If it did not, it adds one normal local chat
row using the site's public chat classes. It never inserts an unconfirmed send,
a private message, or a duplicate row. This fallback is visual only; it does
not rewrite the site's private message history. If a native
socket send throws or is unavailable for a signed-in player, the draft is
retained and a local notice explains the failure. No message is automatically
retried.
Sidebar work-shift completions and other eligible actions also display as
local notifications, without broadcasting personal results to the room.
Private queries (such as bank, profile, bags and full help) remain in the
player interface.

Command names in this guide are shown without punctuation. In chat, prepend the prefix saved in the toolbar popup (for example, `!look` if you saved `!`). A player may occupy one city at a time; another tab may
need to wait for the previous presence to leave or expire. Guests cannot play.
You can also test entirely in the engine terminal with `npm run play`.

### Operator / room bot mode (for players without the extension)

The operator account stays neutral: you host the game, not a player
character. Other signed-in people can play in native chat without installing
DAYZVIEW.

**On the engine machine**, generate a scoped room key:

```sh
openssl rand -hex 32
```

Set it in the engine's project `.env`, using the exact room slug from the URL
and replacing the placeholder with the generated secret:

```dotenv
BOT_ROOM_KEYS='{"newsecretsociety":"REPLACE_WITH_GENERATED_ROOM_KEY"}'
```

Restart the engine. It logs configured room slugs only. Never paste the
private key in room chat. The engine validates a minimum of 32 characters;
64 hex characters are recommended.

**In DAYZVIEW**, configure hosting:

1. Connect the popup to the same engine server as above. Enable DAYZVIEW.
2. Set **Command prefix** in the popup.
3. Under **Room bot**, enter the exact room slug (e.g. `newsecretsociety`,
   not a misspelled name) and its private room key. Press **Save bot settings**.
4. Enable **Run as game bot**, then click **Verify saved room key**.
5. Sign in to the matching room as the host. Use **Reload current room** if needed.
6. Open the operator sidebar/dashboard. Use **Repair relay** if it says
   the key is verified but no relay is active. The dashboard can also be
   opened in an extension tab.
7. Check the active host status, city stats, district data, public character
   and NPC lists. Ensure **Accept room commands** is on in operator Settings.
   Keep the hosting room tab open. Other rooms remain observers.

A verified key does not prove that the bot is running: the host needs an
active signed-in room socket and authenticated lease.

**Test from a second signed-in account**, not the host:

- Type your configured prefix followed by `join` or `hustle` to enter automatically. `hustle` also shows local gigs.
- With **Native private replies** on, the operator dashboard automatically
  detects the signed-in room transport; no calibration is required. Test
  private `help full`, `bank`, `me` and `bag` from a second account.
  Personal results must arrive via PM, never fall back to public chat.
- Confirm the player appears in the public dashboard roster; the host
  account must not appear as an active player.
- Test `grow` and `skills`; verify that no plot IDs or skill stats
  appear in public chat. Commands requiring private replies are blocked
  before changes when PM transport is disabled/unconfirmed.
- To return to regular play, select **Stop hosting & return to player mode**
  or switch off **Run as game bot**. Your original character/token remain
  available. If the engine did not receive the stop, wait up to 90 seconds
  for the lease to expire.

Hosts can still use ordinary room chat and native PMs in either layout.
In native operator mode, even host-typed prefix text follows the original
chat path; the relay ignores its own messages and never plays as the host.
The native operator observer watches the room's existing WebSocket from its
construction, without replacing the global send prototype or opening a second
connection. It observes the confirmed room socket's send method and restores
it on teardown; missing self echoes have a bounded local display repair.
Recognized public game commands from the operator are blocked locally; turn
bot mode off to play as your character.

Native PMs are visible to the host account. Use a trusted neutral host;
the dashboard never loads player wallets, personal bag contents, private
messages, or private command history. Direct extension play uses each
player's own token rather than the host's native PM relay.

### Public announcements and message limits

**Public game invitations** introduces the city and posts occasional
randomized reminders every 60–80 minutes, using the actual city name and
saved prefix. Reminder timing is preserved per room across reloads.
Pause announcements or commands in the operator Settings. Public city news
has its own toggle. Invitations share the normal outbound queue and do not
displace player replies.

The relay uses native StumbleChat chat and observed PM envelopes, with
conservative local limits: 180 UTF-8 bytes/message, 3 seconds minimum gap,
12 sends/minute, bounded queues, 4-second per-user command cooldown,
and automatic list batches of up to three entries per message (fewer if the byte cap requires). These are protective defaults,
not confirmed StumbleChat limits. Private content never falls back to public.

## 4. Career skills and the grower role (0.17.10)

The dealer/Street Plug job becomes available when your character reaches
level 2. Complete regular missions to earn character XP. The grower role is
an abstract, fictional game progression system; all quantities and timers
are game values.

| Command | In-game action |
| --- | --- |
| `apply dealer` | Join the dealer career (quit any existing job first) |
| `go industrial`, `shop` | Find the dealer shop, The Velvet Room |
| `buy seeds 1` | Buy virtual Kush Seeds |
| `plant 1` | Start one virtual plot |
| `grow` | View plot IDs, location, timer and capacity |
| `harvest <plot>` | Claim ready game stock in the same district |
| `deal greenleaf 2` | Sell game stock to the existing market; `weed` alias supported |
| `skills` | View independent Growing and Street Trade skills |
| `grow abandon <plot>` | Discard a plot and free the slot |

In the regular player sidebar, **Dealer skills** under Work provides
Skill levels, Grow plots, Plant seed and Sell Kush shortcuts. The Market
shows seeds in dealer-shop inventory, with purchase/plant controls.
Your personal grow response offers a harvest action for ready local plots.
The You/Profile view also offers Skills and Grow plots controls.

The engine owns the virtual 10-minute default timer, inventory, game money,
skill XP and market balances. Both skills have five levels. Harvest
awards 15 Growing XP per plot and successful sales award 5 Street Trade
XP per unit. Growing unlocks more concurrent plots and larger in-game
yields; Street Trade increases sale rewards up to 20%. See the
[engine README](https://github.com/odsum/engine) for exact progression.
The same commands work through a connected room bot.

Host mode does not provide personal grow controls. Instead, the host sees the
city dashboard and controls the relay. The game engine can disable fictional
substances through its world configuration.

## 5. Troubleshooting checklist

| Status or symptom | What to do |
| --- | --- |
| Cannot connect | Run the engine; check `/v1/health`, server URL and permission |
| HTTP 401 / invalid room bot key | Verify exact room slug, key, correct engine URL and the actual server's `.env`/exported variables. Verify key in popup; check proxy Authorization forwarding. |
| Room key verified · relay not active | Sign in to the exact room as host, reload, use **Repair relay**. Make sure only one host tab/instance holds the lease. |
| No active host | Key verification and a dashboard read do not start the host. Check socket and signed-in status using the repair diagnostics. |
| Public replies only | Enable native private replies, verify the signed-in room transport is ready, then test a personal command from a second account. |
| Still hosting after disabling | Stop through operator settings, or wait for the 90-second lease timeout. |
| Native mode not applied | Click Reload current room in the toolbar to start from a clean document. Switching modes does not forcefully reload your camera session. |
| Native chat diagnostics | In the toolbar click Native chat diagnostics and copy the report. Player chatSent / chatEchoed distinguish socket sends from confirmed self-echoes; chatPublicReceived / chatSelfReceived show incoming public and self frames; chatNativeRendered / chatRenderedFallback distinguish native rendering from a repaired row. chatPending / chatUnconfirmed track incomplete sends; chatRenderSkipped includes private-view or filtered-message guards. No message contents, keys or tokens are included. |
| Ordinary native chat fails | Turn off every installed DAYZVIEW copy at `chrome://extensions`, reload the room and test ordinary chat. If it still fails, isolate other extensions or the StumbleChat session before testing the game. |
| No commands or custom view | Master enabled, correct mode/prefix, current extension version, reload extension and room. Custom view off intentionally preserves native layout. |
| Prefix mismatch | Save the popup prefix; the operator reads the authoritative extension setting, not stale room-local settings. |
| Unknown grow command | Update both repositories and restart the engine for migration 006. |
| Console shows no chrome.storage | The ordinary page's JavaScript is not the extension context. Use popup/dashboard controls, not the room's page console. |

If the direct authentication endpoint responds 200 but the sidebar does not
activate, distinguish key verification from a missing/inactive relay. The
operator panel can show a read-only city snapshot even before the relay
starts, and marks a previously loaded snapshot stale on transient failures.
Use its repair status rather than repeatedly regenerating the key.

## 6. Room design and development

Custom UI includes a collapsible sidebar, native media controls, ranked
camera layout, room member controls, YouTube queue, game notifications and
the player panel. Game artwork uses stable engine identifiers; see
[ARTWORK.md](ARTWORK.md). The seed item currently reuses the existing Kush art.

| Source | Responsibility |
| --- | --- |
| manifest.json, background.js | Extension registration, mode reconciliation, authenticated engine requests and storage |
| popup*.js, popup.html | Toolbar configuration, server connection, bot verification |
| operator.html, operator.js, operator.css | Read-only city dashboard, repair and operator settings |
| mode.js, observer-mode.js, panel-role.js | Host/player/observer boundaries |
| bot.js, bot-policy.js | Native relay, command parsing, audience, rate limits and invitations |
| bridge.js, bridge-settings.js, engine.js | Page-to-extension API and authoritative prefix/settings |
| play.js, game.js, lite.js, native-composer.js, native-chat.js | Direct player commands, local replies, native-layout gameplay |
| sidepanel.js, sidebar.js, member-filter.js | Player/operator panel routing, room appearance, member filters |
| private-chat.js, private-inbox.js | Session-only native PM routing, conversations, unread count and private composer |
| data.js, visuals.js, assets/ | Offline art registry, visual identity and artwork |
| socket.js, native.js, core.js | Native socket discovery, room data, safe DOM helpers |
| theme.js, cams.js, chat.js, media.js, dock.js, youtube.js | Room interface |

The MAIN-world page scripts use the order defined in `PAGE_SCRIPTS` within
`background.js`. Never place the room bot key or player token in page JavaScript.
The extension background owns engine credentials.

Offline tests:

```sh
node --test tests/*.test.cjs
```

After any source change, reload the unpacked extension and the room. Run the
engine's database integration tests separately; browser/native transport
acceptance requires a live signed-in room and a consenting test account.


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

![Rafael El Rey Varela](assets/npcs/rafael-el-rey-varela.webp)
![Dante The Crown Moretti](assets/npcs/dante-the-crown-moretti.webp)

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

![Downtown Street Market](assets/businesses/street-market.webp)

- The existing Market tab includes player listings, quantities, seller names, condition, upgrades, and a simple listing form (price and quantity). Travel Downtown to sell or buy. Select a specific listing or Quick buy a grouped item; quick buying picks the lowest price, randomizing tied sellers. The price shown is the quick-buy ceiling. Reserved stock stays in your bag marked ON SALE until purchased or cancelled. Seller payments go directly to the seller; no claim button.
- In the existing People tab, registered players use their StumbleChat avatar and current nickname, with a fallback icon. NPCs retain their game art. The custom room composer suggests registered usernames and current nicknames after `@`; selections insert the stable username. Native StumbleChat clients without DAYZVIEW do not have this custom mention picker.
- Type your configured prefix plus `join` or `hustle` to join using the registered account. Bot-only players can receive the welcome and download link by PM. Use `link` to renew a one-time link code for newly bot-created accounts; enter it in the popup's Game server settings. Previously reserved bot accounts may need administrator recovery.
- The updated engine supports direct gifts and bank transfers, short reusable IDs, equipment condition, and equipped-armour max health. Private game results stay in the player interface; native bot replies follow the public/private policy. Marketplace announcement cards are independent of ambient public city news.
- Upgrade both repositories together. Reload the extension and room after updating the engine and applying migration 018. The previous YouTube final fixes and existing camera controls are retained. No new browser host permissions are needed.


### 0.17.33 — Gilded

![Gilded Luxury](assets/businesses/gilded.webp)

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
