# DAYZVIEW

**A better way to experience StumbleChat.**  
A Chrome and Chromium extension by **New Secret Society** that brings a modern, responsive room interface to your existing webcam community.

**Release 0.19.1 — Resident Goals** · [Release notes](docs/RELEASE-NOTES.md) · [Join New Secret Society](https://stumblechat.com/room/newsecretsociety)

With the 0.19.1 engine, open **People** to see what nearby NPCs are working toward. Choose **Talk** for their goals and local opportunities.

Choose **Full size** for the centred ranked grid with larger tiles for leading members. Full size crops video edges to fit the tile when proportions differ. Choose Balanced or Performance to keep the full frame visible. Balanced and Performance spread the grid across the camera area. Video proportions can still leave black bars inside a tile. Hover over YouTube on the collapsed sidebar to see the current thumbnail and title above the volume slider.

Room and private messages use each sender’s StumbleChat colours when available. An 80% opaque gradient tints the outer frame with the sender’s background colour. Click a shared link or video preview to open a separate window and keep the room in place. Chat nickname pills and active speaker borders use the nickname background. The top-right speaker list has a translucent dark background and a green microphone. Camera and member labels stay neutral. Message text sits on dark grey. Moderators and higher roles can open Bans from the room sidebar.

**Reset all settings** restores room sidebar preferences and the current room’s camera layout. Reset room rankings separately. Neither action changes your game connection or favourites.

![DAYZVIEW Smart Grid and custom room sidebar](docs/chrome-web-store/01-dayzview-smart-cameras-1280x800.png)

*Chrome Web Store promotional artwork illustrating the DAYZVIEW experience. Some panels are mock-ups, not live captures of the current release.*

## Features

### Smart Grid — a room that adapts to you

- Responsive, activity-ranked camera tiles automatically fit the available space, with centered layouts and adjustable camera width.
- Performance, Balanced and Full size quality modes provide different display budgets without cloning video streams.
- Speaking indicators and camera voting help bring active participants into focus. In Smart Grid, minimized cameras display a green speaking ring and microphone icon in the avatar bar while their audio remains active.
- A short hover delay reveals a compact action deck: private message, minimize, vote, volume, and permitted moderation actions. Game players can also see level, health and district.
- Hide camera information in Settings for a cleaner, distraction-free view.

### Pinch & Squeeze — arrange your own room

Enable **Pinch & Squeeze Mode** in the room sidebar's Settings.

| Gesture | Result |
| --- | --- |
| Click and drag a camera | Move it into free space or swap with another camera |
| Spread two fingers on a tile | Enlarge the camera while other tiles adapt |
| Pinch two fingers together | Shrink the camera |
| Shift + mouse wheel | Resize on desktop |
| Focus a camera and press + / - | Resize with keyboard |
| Focus a camera and press arrow keys | Swap in that direction |

Your custom camera arrangement is saved locally per room. Precision touchpad pinch support depends on the browser's gesture events. Switch back to Smart Grid anytime or reset the custom layout.

### Avatar bar — keep listening without the video

Use the **Minimize camera** eye-off icon in the center camera controls to move that person into the bottom avatar bar. Their audio stays connected and speaker detection continues. Click the avatar to restore the camera.

In Pinch & Squeeze, tiles that become too small automatically become avatars in the same bar. This is distinct from muting a user or using the native room hide control, which may stop audio as well.

### Private messages — your room inbox, always close by

![DAYZVIEW inbox and operator panel promotional preview](docs/chrome-web-store/05-dayzview-host-and-inbox-1280x800.png)

- Open the inbox to start a conversation, search room members or jump to a direct message from a camera.
- Unread conversation badges and the collapsed avatar shortcuts keep messages accessible without covering your camera grid.
- Use Enter to send or Shift+Enter for a new line.
- PMs stay on StumbleChat's existing room connection, not the game engine or public chat.
- Conversation history is session-only and respects native private-message and ignore settings. It cannot recover previous native message history.

### YouTube — shared entertainment in the room

- Browse the current video and upcoming playlist when the room server supplies the queue.
- Hover the collapsed YouTube icon for a compact mute/volume slider. A fresh session starts at 20% unless you change it.
- Operators and above can add a video by link or search, remove tracks and close the current video. The playlist tab is available only to operators and above; ordinary viewers can watch and adjust local volume but never request the native playlist.
- Now-playing artwork, track titles and requester information appear beside the collapsed sidebar. Add/remove notifications show the actor's avatar when identifiable.
- Playlist refresh stays in the custom sidebar and does not intentionally open the native search dialog on connection.

### A cleaner, more personal room

- Collapsible sidebar with member list, role/mute filters, private messages, YouTube, room volume and appearance settings.
- The collapsed rail reserves its own space; the expanded sidebar can temporarily overlap the room.
- Compact shortcuts for broadcasting, screen sharing, media settings and the room directory.
- Custom chat notifications, including kick/ban attribution when supplied by the server.
- Configurable background color, notification preferences and bot nickname filters.
- Optional native room view: keep StumbleChat's original interface when you prefer.

## Install or upgrade

DAYZVIEW's custom room UI works without a game server.

1. [Download the project from GitHub](https://github.com/odsum/dayzview) or clone the repository.
2. Open chrome://extensions in Chrome or Chromium and enable **Developer mode**.
3. Choose **Load unpacked** and select the folder containing manifest.json.
4. Pin DAYZVIEW, sign in to StumbleChat and open a room.
5. For upgrades, replace the files in your existing extension folder, reload DAYZVIEW in chrome://extensions, then refresh the room tab.

Keeping the same unpacked extension ID preserves your saved settings. Use the toolbar popup to enable or disable the custom view. It will not forcibly reload your active camera session.

## Optional game — HU$TLE City

![HU$TLE City — NSS Presents: Mo’ Money Mo’ Problems](assets/ui/title-screen.png)

**Mo’ Money Mo’ Problems.** Join a fictional multiplayer city directly from your chat room. Work gigs, build skills, progress through careers, trade goods, buy property, compete with other players and navigate an evolving community of NPCs.

![HU$TLE City in-room game panel](docs/chrome-web-store/02-dayzview-game-panel-1280x800.png)

- **Player mode:** a personal game dashboard with character, inventory, equipment, banking, travel, market and estate controls.
- **Operator mode:** host a city for people in the room, including players without DAYZVIEW. Use a neutral host account and a scoped room key.
- **Native chat:** use your configured prefix and game commands even with the custom layout switched off.

Connect an engine in the toolbar popup; the game is entirely optional. The matching engine uses PostgreSQL migrations through 025 for energy, inventory and property storage. The extension still runs without the optional game server.

[Game engine repository](https://github.com/odsum/engine) · [Game connection and bot setup](docs/GAME-SETUP.md)

The custom message bar includes a searchable emoji picker and native-compatible Imgur link sharing. Recognized YouTube and Spotify links display provider cards; unfamiliar URLs are marked unverified. No third-party upload service, arbitrary URL fetching or new extension permissions.

The optional HU$TLE City **Home** panel displays vault occupancy for every owned property, with carried-item limits and carrier storage. The canonical game wiki documents all storage and gameplay rules.

## Project links

- [DAYZVIEW on GitHub](https://github.com/odsum/dayzview)
- [HU$TLE City engine on GitHub](https://github.com/odsum/engine)
- [New Secret Society room](https://stumblechat.com/room/newsecretsociety)
- [Release history](docs/RELEASE-NOTES.md) · [Development and testing](docs/DEVELOPMENT.md) · [Artwork](ARTWORK.md)

DAYZVIEW is an independent community extension. Room media, chat and moderation continue to use StumbleChat's native connection. It does not replace the underlying service.

- [HU$TLE City game wiki](https://github.com/odsum/engine/blob/main/docs/wiki/Home.md) — shared gameplay reference.


### 0.18.0

- Compact member list, hover actions, favorites, moderator ban list and local shared-profile age summary.
- Customizable room, sidebar and composer colors/opacity; chat timeout slider and multiline composer.
- Camera presence rings, numeric hover details and overlay layout refinements; native self-chat recovery.
- Motor Row dealership, garage, car travel, Iron District Gym, career progress and recent city news.
- Upgrade the companion engine to migration 027. The room owner alias control requires a room bot key.

Game reference: [HU$TLE City Wiki](https://github.com/odsum/engine/tree/main/docs/wiki).
