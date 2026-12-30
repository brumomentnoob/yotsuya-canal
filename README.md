# 杉澤村 Sugisawa Village

A first-person co-op horror game for 1 to 4 players, in the browser on PC and phone. Four torn register pages and a shrine key are hidden in a village that was struck off every map. Find them, break the seal on the torii, and walk out before the man with the axe hears you.

## Start it

You need Node.js 20.19 or newer (https://nodejs.org). In this folder:

    npm install
    npm start

Then open http://localhost:3000. If port 3000 is busy, on Windows PowerShell: `$env:PORT=3001; npm start`. On Mac or Linux: `PORT=3001 npm start`.

## Play with a phone or a friend on the same Wi-Fi

1. Run `npm start` on the PC. It prints an address under "Same Wi-Fi", for example http://192.168.1.20:3000.
2. If Windows asks about the firewall, allow Node.js on private networks.
3. Open that address on the phone. It must be on the same Wi-Fi, not mobile data.
4. One person chooses "Play with friends" and reads out the 4-letter code. The others type it in and press Join.

If the address does not show, run `ipconfig` (Windows) or `ifconfig` (Mac) and use the IPv4 address.
Voice chat on phones needs a secure page: use `npm run start:https` and accept the certificate warning.

## Controls

| | PC | Phone |
|---|---|---|
| Walk, look | WASD or arrows, mouse | left thumb, drag on the right |
| Run | Shift | push the stick past its ring, or Run |
| Whole map | M | Tap the small map |
| Crouch | C | Crouch |
| Lantern | F | Lantern |
| Take, hide, revive (hold) | E | Use |
| Throw a flare / a stone | Q / G | Flare / Stone |
| Hold your breath while hidden | Space | Hold breath |
| Quick calls | hold T, or 1 2 3 | Call |
| Talk | hold V | Talk |

## What is where

    client/index.html        menus, HUD, touch buttons
    client/src/main.js       game loop, camera, events, screens
    client/src/world.js      road, torii, sign, houses, cedars, graves, bones
    client/src/shapes.js     lofted shapes: skulls, ribs, axes, posts
    client/src/recipes.js    procedural textures (made in background workers)
    client/src/materials.js  wet wood, mud, puddles, frost, needle litter
    client/src/killer.js     the axe-wielder    client/src/actors.js  players, hands, legs
    client/src/kill.js       the kill scene     client/src/post.js    fog, grading, blur, grain
    client/src/fx.js         sky, mist, snow, ash, breath
    client/src/audio.js      every sound, synthesised
    client/src/net.js        online and offline sessions
    server/                  Express and Socket.IO rooms
    shared/                  map and rules, used by both the server and solo play
    test/                    `npm test`

`npm run build:solo` makes `dist-solo/index.html`, one file for playing alone.

## Checklist

- [x] Textures are made once per visit, in workers, and shared by every match. `makeTextures` keeps them; nothing is made again on a restart.
- [x] One shadow map, on your own lantern only (1024 High, smaller on Mobile). Moonlight, flares, other players and lamps cast none. Trees use plain stand-ins in it.
- [x] The number of lights never changes during a match, so no shader is rebuilt when someone joins or a flare burns.
- [x] `player_revived` runs `recover()`: clears the black and kanji overlays, restores FOV, exposure, vignette, colour fringe, lantern and input, and cancels the death timers.
- [x] The server sends positions 20 times a second and players are smoothed between them.

## Hands, story and endings

- `client/src/handshape.js` builds one continuous hand (wrist, palm, five fingers with three joints each, nails) in a background worker. `hand.js` adds the skeleton, skin and grips. `arms.js` holds the sleeves, your own gestures and everyone else's.
- `shared/story.js` is the script: opening, four story beats, the keepsake and the endings. `shared/tale.js` runs it on the server, so everybody sees the same thing.
- **True escape:** carry out the keepsake, and everybody who came in walks out. **Cursed exit:** you got out, but the keepsake or a person was left behind.
- New messages: `act: skip` (the host skips the opening for all; otherwise more than half must ask). New events: `intro_start`, `intro_vote`, `intro_skip`, `intro_complete`, `beat`, `relic`. `won` and `lost` now carry `end`, `relic`, `beats`, `t` and `team`. Snapshots add `in`, `bt` and `rl`.
- Mobile and Battery use a lighter hand without fine skin detail, and fingers snap to their pose instead of easing.

## The opening

A lift through the snow in the back of a truck, a man in the headlights, the crash, and then up the real road on foot until the boundary comes down behind you.

- `client/src/cutscene.js` plays it, `client/src/reels.js` and the `reel-*.js` files beside it hold the shots, sets and sound cues, and `setkit.js` the tools for building a set that only exists for a few seconds. The picture depends only on the time left, which every snapshot carries (`in`), so all players see the same second.
- Its last frame is the first frame of the game: same place, same direction, no loading. Somebody who joins with less than 3 seconds to go steps straight into the game.
- `handOff()` in `main.js` is the one place that ends it. It restores position, view, field of view, blur and eyelids, and removes every prop, lamp and sound, whether it was skipped, finished or left.
