# Tokyo Yokai War 東京怪異戦

An open-world fighting game in the browser, for PC and phone. Four kilometres by four of Tokyo at night.

- **Open city**: walk anywhere, clear ten cursed districts, train on straw men. Up to 8 players.
- **Raid**: waves of the dead, then a boss (Twin-Blade Kuchisake, Oiwa Enraged, The Butcher of Sugisawa). Up to 4 players.
- **Arena**: 1 v 1, free for all, squads. The computer fills empty places.

Fighters: Kuchisake-onna, Oiwa, the Axe of Sugisawa, the Exorcist.

## Run it

    npm install
    npm start        # http://localhost:3000
    npm test         # the rules, and computer fighters playing whole matches

## How it is put together

| Where | What |
| --- | --- |
| `shared/city.js` | The whole city, worked out from cell numbers. Server and page agree without sending any of it |
| `shared/moves.js` | Every blow: timing, reach, damage, balance damage |
| `shared/body.js` | One step of one fighter. The server and the player's own page both run it, so buttons answer at once |
| `shared/sim.js` | The judge: hits, parries, staggers, downs, waves, bosses, rounds. Pages only ever send buttons |
| `shared/brain.js` | How the dead, the bosses and computer fighters decide |
| `server/rooms.js` | Rooms and the 30-a-second clock. Sends `combat_hit`, `combat_parry`, `combat_stagger`, `combat_kill`, `health_sync` |
| `client/src/` | Drawing, sound and controls |
