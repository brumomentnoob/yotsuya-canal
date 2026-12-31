# 逆打ち Sakauchi: The Backward Pilgrimage

A first-person horror game for one to four people, in a phone or PC browser, in Japanese and English.

A mother has walked the temple road the wrong way round for sixteen years, to call back her drowned daughter. Somebody has come: her face looks the way she walks, and her chest looks behind her.

- **Four slips** lie about the village. Each belongs to one hall. Lay it down there and the stone Kannon turns round.
- **逆**: when the dead go by, walk backwards, as they do. Whoever walks on, or stands still, is taken.
- **The last walk**: ring the bell, and she follows you to the river. Do not run, and do not look back.

An original story. Walking the eighty-eight temples of Shikoku in reverse is a real custom; the village of Sakase, its people and what happens to them are invented.

## Run it

    npm ci && npm run build && npm start      # http://localhost:3000
    npm run dev                               # with hot reload
    npm test                                  # rules and story

## Where things are

- `shared/` the map, the rules and the story; the same code runs on the server and, alone, in the browser
- `client/src/lang.js`, `words.js` the two languages: the game writes English, and `words.js` holds the Japanese for each sentence
- `client/src/killer.js` Shino; `people.js` her mother, Kannon and the dead; `reels.js` the opening
- `tools/sculpt/` makes the bodies: `node tools/sculpt/shino.mjs make client/src/shino.mesh.js`, and `toku.mjs` for `sakase.mesh.js`
