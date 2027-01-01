# DAYZVIEW — Development

[Back to README](../README.md)

## 6. Room design and development

Custom UI includes a collapsible sidebar, native media controls, ranked
camera layout, room member controls, YouTube queue, game notifications and
the player panel. Game artwork uses stable engine identifiers; see
[ARTWORK.md](../ARTWORK.md). The seed item currently reuses the existing Kush art.

| Source | Responsibility |
| --- | --- |
| manifest.json, background.js | Extension registration, mode reconciliation, authenticated engine requests and storage |
| popup*.js, popup.html | Toolbar configuration, server connection, bot verification |
| operator.html, operator.js, operator.css | Read-only city dashboard, repair and operator settings |
| mode.js, observer-mode.js, panel-role.js | Host/player/observer boundaries |
| bot.js, bot-policy.js | Native relay, command parsing, audience, rate limits and invitations |
| bridge.js, bridge-settings.js, engine.js | Page-to-extension API and authoritative prefix/settings |
| room-rpc.js, play.js, game.js, lite.js, native-composer.js, native-chat.js | Shared player request transport, direct commands, local replies and native-layout gameplay |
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


