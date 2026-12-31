# NSS DAYZVIEW — City game art system (0.16.1)

Visual overhaul based on Dayzview's `nssengine` branch at `a1275407646285c540f18cbff1208f51f762b7d0` and the Engine `main` branch at `d99a49f7042bf5c5557e7456c33ffcdb465b0792` (December 23, 2026). Content is unchanged and mirrors the engine's current `src/content.ts`.

## Install and test

1. Unzip the extension. Keep the folder containing `manifest.json` intact.
2. Chrome → `chrome://extensions` → Developer mode → Load unpacked (or replace the files in the existing unpacked checkout and Reload).
3. Reopen/reload the StumbleChat room. Connect the existing game server in the toolbar menu.
4. Open the game panel. Test `?look`, `?go docks`, `?go industrial`, `?go market`, `?shop`, `?buy coffee` in an appropriate in-game district and game account.
5. Try the native/lite room view, collapsed/expanded room sidebar, and game commands from both the game panel and the chat input.

This client is compatible with the existing text-only engine. The separate engine presentation patch is recommended for exact stable IDs, server inventory prices and stock, and in-room artwork synchronization for commands initiated from the side panel. Apply it in the Engine checkout, review, and restart the engine service. No database migration is required. Asset paths never come from the server.

## Art direction

Original urban-noir mobile RPG illustrations: amber/taxi gold, muted teal, charcoal, warm bone, and rust. All imagery is static, locally packaged WebP; no remote image services, animated rain, 3D card tilt, animated glows or backdrop blur have been added. Camera/video rendering is untouched.

| Folder | Count | Mapping |
|---|---:|---|
| `assets/districts` | 4 | district slug |
| `assets/npcs` | 12 | normalized NPC name |
| `assets/items` | 18 | item key |
| `assets/businesses` | 8 | business key |

Six mission cards reuse the portraits of their bosses. Six job cards use relevant worker/role art (e.g. courier/Dee, mechanic/Vince, police/Kline). Missing or unknown artwork gets an icon fallback. District art stays in the header/expanded sidebar rather than covering the video canvas.

## Runtime mapping

- `visuals.js`: whitelist-backed art resolver, stable content IDs, legacy text matching, image and scene helpers.
- `data.js`: local catalogue matching `engine/src/content.ts`. Refresh with `node --experimental-strip-types scripts/sync-content.mjs /path/to/engine/src/content.ts`; then test for missing artwork.
- `popup.html/css/js`: toolbar brand/scene and unchanged server and extension controls.
- `sidepanel.html/css/js`: game HUD, district map, live shop cards, NPC/contact cards, and last relevant feedback image.
- `game.js`, `game-ui.css`, `theme.js`, `chat.js`, `lite.js`: matching notification cards in both room modes and Chrome panel. The shared card CSS is mirrored at the end of `theme.js` (MAIN-world Shadow DOM).
- `engine.js` (extension): stores successful server-resolved district in the tab seat; sends only visual IDs across the bridge, never player token or hidden state.
- `bridge.js`: extension art root handoff to MAIN world; manifest allows the static artwork on StumbleChat only.

The optional server `reply.visual` object contains `district: {slug,name}`, `primary: {kind,key}`, `subjects`, and optionally `goods` for `shop.list`. Unknown keys display an icon; the older response text still displays. All authoritative command success, price, stock, and location remain engine-controlled; template prices are explicitly identified until an actual shop response arrives. Some historical database seeds may have different names: legacy aliases are supported where known, but updating the seed does not update existing rows.

## Verification

```sh
for f in *.js; do node --check "$f" || exit; done
node --test tests/*.test.cjs
```

Verified content mirror, all 42 unique image files, valid IDs/fallbacks, confirmed district changes including old replies, mission IDs on notification actions, and side-panel integration with a mocked Chrome API. The separate server presentation tests are database-free. Full live browser/engine/database integration, GPU percentage, and actual Chrome visual layout require local testing; the workspace did not provide a working Chrome executable or access to the live server. No remote branch has been changed.

### 0.17.19
Original generated title artwork: NSS Presents / Mo’ Money Mo’ Problems /
HU$TLE (`assets/ui/title-screen.png`). The sidebar uses its actual cropped gold
wordmark (`assets/ui/hustle-wordmark.webp`), not a substituted font. The city
atlas and three original mission illustrations are local assets, while existing
NPC portraits remain in use. No external image requests during gameplay.

### 0.17.20
The updated generated HU$TLE City title screen overlaps the handwritten City wordmark with the original gold title. The HUD uses a crop of the actual artwork. Both repositories include the same PNG. Six-second splash, entirely local.

The 0.17.20 acceptance test uses a real Chromium renderer with local art and
the actual panel at 280, 360 and 520 pixels. Native StumbleChat is simulated
with its documented room markup/wire behavior; production-room verification
and GPU benchmarking still require a manual test.

### Neighborhood additions (0.17.22)
Original generated illustrations for the Corner Deli Wrap, Clinic Dressing,
Blockguard Coat, Blockguard Wrist Wraps, Shiftline Messenger Bag and Shiftline
Work Boots are cropped to individual square WebP cards in assets/items.
Estate cards deliberately reuse the original district artwork. All six new
items are mapped by engine item key, not by user-supplied external URLs.

## 0.17.26 expansion

Original generated portraits matched to the existing amber/teal cinematic game art: Celeste, Elias, Captain Vega, Rico, Dante and Rafael. Rafael is the featured kingpin; Dante is his rival. Four new original weapon item tiles use metallic warm highlights, teal rims and dark backgrounds consistent with the existing inventory. All portraits 320×320 and weapon tiles 240×240 WebP. No external art URLs required.


### 0.17.33 — Gilded

Ten original local illustrated item tiles (384×384 WebP): steel and gold
watches, gold chain, signet ring, leather purse, designer handbag, Rush Energy
(fictional brand), street burger, orchard apples and chicken sandwich.
The Gilded Luxury storefront is a 512×512 WebP. The same art keys are used in
both repositories. No external asset requests and no visual vault puzzle;
vault cracking is an engine-side randomized gameplay check.

## 0.17.37 — Gilded boutique

Original generated WebP art for Pearl Necklace, Gemstone Earrings, Silk Clutch and Boutique Sunglasses. These four DB-defined items from migration 022 are now included in the local artwork registry and offline catalogue. Both repositories carry the same 384×384 optimized images; connected shops remain server-authoritative.

## 0.18.0 — City Expansion

Original generated artwork for Motor Row dealership and Iron District Gym, four
fictional vehicles, two additional weapons, helmet, carrier, pearls, diamond
ring and watch. Optimized WebP assets shared with the engine.
