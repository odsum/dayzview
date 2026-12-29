# DAYZVIEW — Game and host setup

[Back to DAYZVIEW](../README.md) · [Engine repository](https://github.com/odsum/engine)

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

