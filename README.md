# Yotsuya Canal

A first-person co-op kaidan for 1 to 4 players, on PC and phone browsers. Everything you see is generated in code, with no image or model files. The sounds are synthesised too, except the ghost's spoken lines.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer.

```
npm install
npm start
```

The terminal prints two kinds of address:

```
This computer   http://localhost:3000
Same Wi-Fi      http://192.168.1.23:3000
```

Open the first one on the PC.

## PC and phone on the same Wi-Fi

1. Connect both to the same network (not a "guest" network, which often blocks devices from seeing each other).
2. On the PC, open `http://localhost:3000` and choose **Create room**.
3. On the phone, scan the QR code on the room screen. Or type the **Same Wi-Fi** address and enter the four-letter code.
4. The host presses **Enter the district**. Friends can also join after the game has started.

If the phone cannot open the page:

- **Windows** asks whether to let Node.js through the firewall the first time. Allow it on *Private networks*.
- Several addresses listed? Try each. The one starting `192.168.` is usually right.
- To find the address yourself: `ipconfig` on Windows, `ipconfig getifaddr en0` on a Mac, `hostname -I` on Linux.
- Port in use? Mac/Linux: `PORT=3001 npm start`. PowerShell: `$env:PORT=3001; npm start`.

### Voice chat

Browsers only allow the microphone on secure pages, so use:

```
npm run start:https
```

Everyone then opens the `https://…:3443` address and accepts the certificate warning once. The warning is expected, because the certificate is made on your own PC. Hold **V** or the **Talk** button to speak. The Call wheel works without any of this.

## Put it online as a website

The site needs a host that keeps a Node server running, because rooms live on that server. Static hosts such as GitHub Pages can only serve the solo version. `render.yaml` sets everything up on [Render](https://render.com):

1. Create a new repository at github.com/new. On its page choose **uploading an existing file**, then drag in everything inside this folder, *except* `node_modules` and `dist`. Commit.
2. Sign in to Render with GitHub. Choose **New**, then **Blueprint**, pick the repository and apply it.
3. After the build you get an `https://….onrender.com` address. Send it to anyone.

The site has https, so voice chat works without extra steps. Free Render sites sleep after 15 quiet minutes and take about a minute to wake. Restarting the server ends any game in progress. For players far from Singapore, change `region` in `render.yaml` before the first deploy.

Voice connects players directly, using only a public STUN server, so it may fail on some mobile networks. The Call wheel always works.

## Controls

| | PC | Phone |
|---|---|---|
| Walk | WASD or arrows | Left thumb |
| Look | Mouse | Drag on the right side |
| Run | Shift | Push the stick past its ring, or Run |
| Whole map | M | Tap the small map |
| Lantern | F | Lantern |
| Take, seal, revive (hold), burn when she is near | E | Use |
| Burn an ofuda | Q | Burn |
| Call: Over here, Run, Quiet | Hold C and flick, or 1 2 3 | Call |
| Voice | Hold V | Talk |
| Pause | Esc or P | Menu |

## How to survive

- Find 5 ofuda and set them on the gate in the north. When it opens, everyone still alive must stand beyond it together.
- Looking at her drains your candle. At zero you collapse.
- If she hunts you: lantern out, look away, do not run. After a few breaths she loses you.
- She crosses water. You need the bridges.
- Clogs behind you? Stop and let them pass. Do not look back.
- Burning an ofuda drives her off for 15 seconds, but a replacement appears elsewhere. Ofuda already set on the gate are safe.
- A fallen friend has 55 seconds. Hold E beside them.
- Alone, an ofuda you carry burns by itself to save you.

## Her voice

She speaks Japanese, with English subtitles. She mutters as she wanders, calls to you when she appears, and answers what you do. The voice comes from where she stands, so it tells you which way not to go. Subtitles can be turned off in Settings. The words and timings are in `shared/voice.js`, the recording in `client/src/voice/her.mp3`. It was made with the open Kokoro speech model (Apache 2.0 licence); no real person was recorded for this game.

## Graphics

Settings has Automatic, High, Medium and Mobile / battery. Automatic starts at Medium on computers and Mobile on phones, then steps down until the game runs at about 50 frames a second, and remembers the result. High is only for a strong graphics card. There are also sliders for brightness, look speed and volume, and a switch that reduces flashes, glitches and shake.

## Project map

```
shared/map.js        the district as a tile map, collision, sight lines, pathfinding
shared/sim.js        all the rules and her AI (RULES at the top is the place to tune)
server/              Express + Socket.IO: rooms, 20 Hz authoritative loop, LAN address, QR, HTTPS
client/src/
  textures.js        procedural albedo, normal and roughness maps
  materials.js       PBR materials, rain, puddles, water
  world.js batch.js  houses, bridges, torii, props, willows, merged by material
  actors.js          the onryo, companions, your hand and lantern
  fx.js              sky, mist, GPU particles
  post.js            volumetric mist, bloom, motion blur, afterimage, ACES, grade, grain
  audio.js           synthesised sound, positional
  net.js input.js main.js
```

Other commands: `npm run dev` (live reload), `npm test` (rules check), `npm run build:solo` (one offline HTML file in `dist-solo/`, solo play only).

The same rules file runs on the server and in solo mode. Clients predict their own walking, and the server checks each step and decides everything else.

## Hands, story and endings

- `client/src/handshape.js` builds one continuous hand (wrist, palm, five fingers with three joints each, nails) in a background worker. `hand.js` adds the skeleton, skin and grips. `arms.js` holds the sleeves, your own gestures and everyone else's.
- `shared/story.js` is the script: opening, four story beats, the keepsake and the endings. `shared/tale.js` runs it on the server, so everybody sees the same thing.
- **True escape:** carry out the keepsake, and everybody who came in walks out. **Cursed exit:** you got out, but the keepsake or a person was left behind.
- New messages: `act: skip` (the host skips the opening for all; otherwise more than half must ask). New events: `intro_start`, `intro_vote`, `intro_skip`, `intro_complete`, `beat`, `relic`. `won` and `lost` now carry `end`, `relic`, `beats`, `t` and `team`. Snapshots add `in`, `bt` and `rl`.
- Mobile and Battery use a lighter hand without fine skin detail, and fingers snap to their pose instead of easing.

## The opening

Chapter 1: the sluice bursts, the canal takes the boat, and the door from the play (戸板返し) comes up and turns over. Chapter 2: the dam goes and you race the water to the manor gate.

- `client/src/cutscene.js` plays it, `client/src/reels.js` and the `reel-*.js` files beside it hold the shots, sets and sound cues, and `setkit.js` the tools for building a set that only exists for a few seconds. The picture depends only on the time left, which every snapshot carries (`in`), so all players see the same second.
- Its last frame is the first frame of the game: same place, same direction, no loading. Somebody who joins with less than 3 seconds to go steps straight into the game.
- `handOff()` in `main.js` is the one place that ends it. It restores position, view, field of view, blur and eyelids, and removes every prop, lamp and sound, whether it was skipped, finished or left.
