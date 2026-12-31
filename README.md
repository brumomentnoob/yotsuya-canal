# 犬鳴隧道 Inunaki Tunnel

A first-person horror game for one to four people, in a phone or PC browser. Your car has died outside a walled-up tunnel, and someone has carried four pieces of it to the village on the far side. Bring them back one at a time, start the engine, and drive out together.

- **The watchman** (straw cape, dog mask, sickle) hunts by sound. Strings of cans cross the ways into the village: crouch to pass under them.
- **The white car** runs the tunnel with nobody at the wheel. Five seconds of headlights, then it comes. Stand in a niche. The watchman fears it too.
- **The telephone** has no line. It rings, and tells you truly where a part is.

Fiction built on an urban legend. The village, its people and every event in it are invented.

## Run it

    npm install
    npm start            # http://localhost:3000

Phones on the same Wi-Fi can open the address it prints. Voice chat on phones needs a secure page: `npm run start:https`.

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
    client/src/world.js      tunnel, blocks, houses, cedars, graves
    client/src/props.js      cars, telephone box, mask, straw cape, car parts
    client/src/shapes.js     lofted shapes: skulls, ribs, axes, posts
    client/src/recipes.js    procedural textures (made in background workers)
    client/src/materials.js  wet wood, mud, puddles, frost, needle litter
    client/src/killer.js     the watchman    client/src/actors.js  players, hands, legs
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

Down the pass road in the car, the navigation goes blank, the engine dies, and you walk up to the wall.

- `client/src/cutscene.js` plays it, `client/src/reels.js` and the `reel-*.js` files beside it hold the shots, sets and sound cues, and `setkit.js` the tools for building a set that only exists for a few seconds. The picture depends only on the time left, which every snapshot carries (`in`), so all players see the same second.
- Its last frame is the first frame of the game: same place, same direction, no loading. Somebody who joins with less than 3 seconds to go steps straight into the game.
- `handOff()` in `main.js` is the one place that ends it. It restores position, view, field of view, blur and eyelids, and removes every prop, lamp and sound, whether it was skipped, finished or left.

## The monster

The body is sculpted as distance fields in `tools/sculpt` and packed into `client/src/*.mesh.js`. To rebuild after a change: `npm i --no-save meshoptimizer`, then `node tools/sculpt/<name>.mjs make client/src/<name>.mesh.js`. `client/src/sculpt.js` hangs it on the skeleton and lights it.
