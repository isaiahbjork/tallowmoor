# Tallowmoor

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/isaiahbjork/tallowmoor/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/isaiahbjork/tallowmoor/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Seven nights on the wet moor. The fire eats what the wall needs.**

You are the keeper of a hearth on a moor of heather, peat bog and standing stones. By day you cut birch, stone, peat and reed. At night the moorhounds come off the fog. They circle the edge of the firelight and lunge at anyone who leaves it, and they chew through any wall in their way. From the second night a peat wraith drifts toward the nearest flame and drinks its fuel. Every log you carry can go two ways: burn it and the safe ground grows, or build a palisade and the hounds have to chew. You can't do both.

- **Survive:** health, hunger, thirst and warmth, each shown with the rate it is changing and why (`−1.0/s NIGHT AIR`, `+6.0/s BY THE FIRE`, `−0.4/s FIRE DRIES YOU`). Rain and bog water chill you, raw hare sickens you, and stamina pays for running and the dodge roll.
- **Thirst:** strike at the bog's edge to fill a horn cup. Bog water drunk raw quenches you but sickens you; boiled at the hearth it is clean. The fire that warms you dries you out, and rain in the open wets your mouth while it chills you.
- **Day and night:** a five-minute day (dawn, day, dusk, night) and seven nights to keep. Weather shifts between clear, mist, moor fog and driving rain, and rain makes the fire burn faster.
- **Gather → craft → answer the danger:** birch, stone, wet peat, reed, bilberries, hare meat and fat go into an eight-slot pack. Recipes are a stone axe, an ash spear, a torch (carried light the hounds fear), roast hare, boiled water, rendered tallow and bandages. Every recipe spends one thing to save another: tallow lights a lantern *or* binds a wound.
- **Build:** palisades (they auto-face the hearth to close a ring), stake traps, tallow lanterns, a peat rack that dries wet peat into fuel that burns three times as long as wood, and a second hearth.
- **Threats you can tell apart:** moorhounds (circle, wind up, lunge, flee from a torch, chew walls), peat wraiths (cold-masked, only fire really hurts them), bog adders that coil in the heather by day, and on the seventh night Old Blackmuzzle, the pack's alpha, whom no torch turns.
- **The keeper's almanac (J):** one page with every creature drawn beside its habits and what answers it, every recipe and building with its cost, what each of the seven nights sends, and the fuel each thing gives the fire. The moor waits while it is open.
- **The keeper's chart (M):** the whole moor from above, fogged where you have not walked. Its five grounds (the Black Pools, the Turf Cuttings, Ling Heath, the Bent Moor, Grey Tor) are each named where they lie deepest, with what each gives and costs. It also shows the sheep track, the Broken Ring, every creature abroad and how much of the moor you have walked.
- **An ending:** the seventh dawn closes the run with its ledger: nights kept, hounds down, wraiths unmade, whether Old Blackmuzzle fell, and what you gathered, crafted and raised.
- **Know what the moor wants:** a checklist that changes with the hour (bank fuel, raise the ring, dry peat and eat by day; keep the fire past dawn, hold the walls and stay warm by night) with live progress, plus a threat board that names each creature abroad, what stops it, and whether you're carrying the answer.
- **Feel:** damage numbers, hit-stop, screen shake, chips and sparks, a camera that leans toward the nearest threat, and edge arrows with the distance for every threat still out of sight. All sound is synthesised in WebAudio (wind, rain, fire crackle, a slow moor theme).

Everything is drawn in code on one canvas. There are no image files. The HUD is set in Fraunces and Barlow Condensed (OFL), which ship in `game/vendor/fonts/`.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

**WASD** move · **mouse** aim · **click** gather / strike / eat · **Space** roll · **Shift** run · **F** feed the fire · **E** use the rack or lantern · **C** craft · **B** build (**R** turns, right-click cancels) · **J** almanac · **M** chart · **1–8** pack · **P** pause · **N** mute.

`?clock=3.62` starts on day 3 at night, and `?shot=night|day|dusk|chart|almanac|boss|won` stages the screenshot scenes.

## Source

`game/src/`: `main.js` (loop and render passes), `moor.js` (terrain and nodes), `sky.js` (clock and weather), `survivor.js` (the keeper), `creatures.js` (hares, hounds, wraiths, adders), `crafting.js` (items, pack, recipes), `building.js` (structures and fuel), `combat.js` (hits and effects), `lighting.js` (darkness and light), `art.js` (every sprite), `hud.js` (the interface), `objectives.js` (the day and night checklists and the threat board), `almanac.js` (the keeper's almanac), `chart.js` (the keeper's chart and the fog of the unwalked moor), `sound.js` (synthesised audio), `input.js` and `shots.js`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
