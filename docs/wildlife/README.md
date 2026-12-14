# Wildlife in Emerald Valley and Verdant Basin

[Camp rabbit](clearing.jpg) · [Wolf on the forest trail](forest.jpg) · [Wild eagle above Sunspire](flight.jpg)

The camera follows the player in each image. Developer relocation and temporary form access helped position the camera. The wild eagle is the bird at upper right.

| Species | Pool limit | Simulation range from camera | Behaviour |
| --- | ---: | ---: | --- |
| Rabbit | 6 | 52 m | Hops between feeding spots, sniffs, sits and watches nearby movement |
| Wolf | 3 | 61 m | Walks and trots through woodland and upland territories, pauses to sniff |
| Eagle | 2 | 78 m | Checks an aerial circuit, takes off, flaps, glides, lands and perches |

## Architecture

- Tune the species profiles in `src/game/creatures/wildlifeAI.ts`. The world seed and signed tile coordinates define candidates. Forest cover, climate, elevation, water and slope constrain habitat. Four authored home sites seed the valley. Actual occupancy depends on available space and arrival direction.
- Every 320 ms the population checks the scheduler's simulation tiles and collision readiness. After initial placement it rejects new animals within 19 m of the player and on-screen candidates within 38 m. Vacated slots can fill when players move away. Candidate lists and agents leave with their owners. Individual positions and decisions reset on eviction.
- `Wildlife.tsx` reuses up to 11 independent skeletons and mixers. Decisions run at intervals of 65, 125 or 240 ms with interpolated poses. Far animation is throttled and distant actors sleep. Pausing freezes wildlife.
- Ground movement samples the same height field as the player. Rapier checks fixed obstacles with sphere sweeps. Animals have no rigid bodies or player collision response. Per-foot placement on uneven ground is approximate. Local steering can pause in dense cover and eagles may wait for a clear route. Flight returns to the same perch. Detection uses distance without line of sight, hunting or form-specific reactions.

## Checks

Run `npm test`, `npm run verify:creatures` and `npm run build`. Start Vite and use the [isolated browser setup](../shifting/README.md#repeat-verification).

```sh
cp tests/browser-wildlife.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-wildlife.mjs"
```

Press **B** for active and resident counts, caps and states. In development `window.wildlife()` returns a snapshot of each animal, including position, awareness and avoidance count.

The Chrome test observed five rabbits, one wolf and two eagles around the clearing, with seven active at the diagnostic sample. It recorded all flight stages, ground movement and avoidance. Developer form access enabled the powered flight sample. Relocation between Elderwood, Waystone Meadow and camp exercised cold returns. Across 121 terrain tile evictions the checks found no duplicate IDs or cap breaches. Each return recorded 9, 8 and 6 residents respectively.

Local headless Chrome, 1440 × 900, High preset. Each row covers the last 240 frames of a separate movement sample, about four seconds. These short samples exclude startup and do not establish long-session memory use.

| Movement | Mean FPS | p95 | p99 |
| --- | ---: | ---: | ---: |
| Human sprint | 60.0 | 17.5 ms | 17.8 ms |
| Powered Eagle flight | 60.0 | 17.5 ms | 17.7 ms |

The 88 Node tests, 45 clip checks and production build passed. The production preview loaded without developer diagnostics. With wildlife enabled, the separate fresh-save browser route completed six quests and all three trials at 5,250 total XP. It used no developer unlock or relocation. The existing Vite size and Rapier initialization warnings remain documented in the main README.
