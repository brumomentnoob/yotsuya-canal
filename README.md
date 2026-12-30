# Am I Pretty?

A first-person co-op horror game about Kuchisake-onna, the slit-mouthed woman, for 1 to 4 players on PC and phone browsers. A wet night in a Japanese suburb in 1979, the year the rumour swept the country.

## Run it

You need [Node.js](https://nodejs.org) 20.19 or newer.

```
npm install
npm start
```

Open `http://localhost:3000` on the PC. Phones on the same Wi-Fi open the **Same Wi-Fi** address printed in the terminal, or scan the QR code in the room. If Windows asks about the firewall, allow Node.js on private networks. For voice chat between players use `npm run start:https`, because browsers only allow the microphone on secure pages.

## Goal

Find five ten-yen coins, telephone for a taxi from the phone box on the main road (north of the railway), and hold out until it comes. It waits until everyone still standing is beside it.

## Her question

She walks. When she reaches you she asks わたし、きれい？, "Am I pretty?"

| You say | What happens |
|---|---|
| Yes | The mask comes off: これでも？, "Even like this?" The answers change places. |
| Yes again | She is pleased, and follows you home. For a while she always knows where you are. |
| No to the first | She hunts you. |
| No to the second | You fall at once. |
| So-so | She is lost for words. 11 seconds the first time, then 8, then 5. After that she has heard it before. |
| Nothing | She hunts you. |

- Do not run while she is only walking. Turn corners and put out the torch.
- Bekko candy: throw it where she can see it and she stops to gather it. It also frees a friend she is questioning.
- Pomade: with a tin in your pocket and her nearby, say the word three times.
- She cannot cross in front of a train either. Listen for the bells.
- A fallen friend has 60 seconds. Hold E beside them. Alone, candy or pomade in your pocket saves you once each.

## Controls

| | PC | Phone |
|---|---|---|
| Walk, look | WASD or arrows, mouse | Left thumb, drag on the right |
| Run | Shift | Push the stick past its ring, or Run |
| Whole map | M | Tap the small map |
| Answer her | 1 2 3 | Tap |
| Torch | F | Torch |
| Take, telephone, revive (hold) | E | Use |
| Throw candy, say "pomade" | Q, R | Candy, Pomade |
| Calls, voice | Hold C (or 1 2 3), hold V | Call, Talk |

Settings has graphics levels (Automatic lowers itself until the game runs smoothly), brightness, volume, subtitles, and a switch that reduces flashes and shake.

## Put it online

Push this folder to a GitHub repository, without `node_modules` and `dist`, and create a Blueprint from it on [Render](https://render.com). `render.yaml` has the settings.

## Project map

`shared/` holds the map, the rules (`RULES` at the top of `sim.js` is the place to tune) and her lines. `server/` runs the rooms. `client/src/` draws and sounds everything. All pictures and models are generated in code, and so are the sounds, except her voice, which was made with the open Kokoro speech model (Apache 2.0 licence). Fonts: Zen Antique and Zen Kaku Gothic New (SIL Open Font Licence).

`npm test` checks the rules, `npm run dev` reloads as you edit, `npm run build:solo` makes one offline HTML file for solo play.

## Hands, story and endings

- `client/src/handshape.js` builds one continuous hand (wrist, palm, five fingers with three joints each, nails) in a background worker. `hand.js` adds the skeleton, skin and grips. `arms.js` holds the sleeves, your own gestures and everyone else's.
- `shared/story.js` is the script: opening, four story beats, the keepsake and the endings. `shared/tale.js` runs it on the server, so everybody sees the same thing.
- **True escape:** carry out the keepsake, and everybody who came in walks out. **Cursed exit:** you got out, but the keepsake or a person was left behind.
- New messages: `act: skip` (the host skips the opening for all; otherwise more than half must ask). New events: `intro_start`, `intro_vote`, `intro_skip`, `intro_complete`, `beat`, `relic`. `won` and `lost` now carry `end`, `relic`, `beats`, `t` and `team`. Snapshots add `in`, `bt` and `rl`.
- Mobile and Battery use a lighter hand without fine skin detail, and fingers snap to their pose instead of easing.

## The opening

Chapter 1 opens on the last train. Chapter 2 opens in 1968, on a stretcher: the corridor, the theatre lamp, her, and then the clinic as it stands now.

- `client/src/cutscene.js` plays it, `client/src/reels.js` and the `reel-*.js` files beside it hold the shots, sets and sound cues, and `setkit.js` the tools for building a set that only exists for a few seconds. The picture depends only on the time left, which every snapshot carries (`in`), so all players see the same second.
- Its last frame is the first frame of the game: same place, same direction, no loading. Somebody who joins with less than 3 seconds to go steps straight into the game.
- `handOff()` in `main.js` is the one place that ends it. It restores position, view, field of view, blur and eyelids, and removes every prop, lamp and sound, whether it was skipped, finished or left.
