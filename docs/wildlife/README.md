# Wildlife in Emerald Valley and Verdant Basin

[Camp rabbit](clearing.jpg) · [Wolf on the forest trail](forest.jpg) · [Wild eagle above Sunspire](flight.jpg)

The camera follows the player in each image. Developer relocation and temporary form access helped position the camera. The wild eagle is the bird at upper right.

| Species | Pool limit | Simulation range from camera | Behaviour |
| --- | ---: | ---: | --- |
| Rabbit | 6 | 52 m | Hops between feeding spots, sniffs, sits and watches nearby movement |
| Wolf | 3 | 61 m | Walks and trots through woodland and upland territories, pauses to sniff |
| Eagle | 2 | 78 m | Checks an aerial circuit, takes off, flaps, glides, lands and perches |

## Architecture

- Tune the species profiles in `src/game/creatures/wildlifeAI.ts`. The world seed and signed tile coordinates define candidates. Forest cover, climate, elevation, water and slope constrain habitat. Six authored home sites seed the valley. Actual occupancy depends on available space and arrival direction.
- Every 250 ms and on form changes, the population checks the scheduler's simulation tiles and collision readiness. After initial placement it rejects new animals within 19 m of the player and on-screen candidates within 38 m. Vacated slots can fill when players move away. Candidate lists and agents leave with their owners. Individual positions and decisions reset on eviction.
- `Wildlife.tsx` reuses up to 11 independent skeletons and mixers. Decisions run at intervals of 65, 125 or 240 ms with interpolated poses. Far animation is throttled and distant actors sleep. Pausing freezes wildlife.
- Ground movement samples the same height field as the player. Rapier checks fixed obstacles with sphere sweeps. Animals have no rigid bodies or player collision response. Per-foot placement on uneven ground is approximate. Local steering can pause in dense cover and eagles may wait for a clear route. Flight returns to the same perch.

## Encounters and observations

[Territorial display](territory.jpg) · [Journal after a camp sighting](notes.jpg)

The rows of `relations` in `ecosystem.ts` describe the observer. Rabbits tolerate rabbits, watch humans and flee wolves or low eagles. They steer toward bushes, woodland or the burrow mouth when a safer spot is nearby. Wolves investigate scent through cover within 8 m, pursue visible rabbits for up to 3.2 seconds and challenge unfamiliar wolves. Nearby home sites form small packs. Followers regroup with a peer. Eagles watch rabbits and challenge eagles with a wing display or powered flight on their existing circuit. Wolves and Eagles can attack the player and hunt detected prey. [Combat and hunting](../combat/README.md) uses a single target through the warning and attack, with shared direction, obstruction and sanctuary checks. Wounds persist by nest ID across eviction until recovery.

Perception searches 12 m spatial buckets and checks fixed geometry for sight. Direct proximity works within 1.4 m. Daylight interpolates species activity and detection range. Cooldowns, habitat checks and territory limits end encounters. Local steering cannot guarantee a route through a thicket or tunnel. Scent has no wind or persistent tracks.

Face a visible animal within 15 m (34 m for eagles) and press **O**. **J → Wildlife** lists observed behaviours. The progression journal stores a unique `wildlife:<species>` receipt worth 25 XP and a list of distinct states. Old saves begin with empty notes. Developer unlocks, borrowed trial forms and developer relocation (until reload) disable recording.

## Checks

Run `npm test`, `npm run verify:creatures` and `npm run build`. Start Vite and use the [isolated browser setup](../shifting/README.md#repeat-verification).

```sh
cp tests/browser-wildlife.mjs tests/browser-ecosystem.mjs "$QA/"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-ecosystem.mjs"
GAME_URL=http://127.0.0.1:5176 node "$QA/browser-wildlife.mjs"
```

Press **B** for active and resident counts, caps and states. In development `window.wildlife()` returns a snapshot of each animal, including position, awareness and avoidance count.

### Phase 8B

95 Node tests, 45 clip checks and the production build passed. Chrome verified the developer reward guard, repeated observation, reload and field notes at camp. Developer relocation and form access then tested wolf responses to Rabbit, Wolf and Eagle. The route recorded 56 tile evictions without duplicate IDs or cap breaches at sampled stops. In the Ancient Forest with 11 active animals, local headless Chrome at 1440 × 900 High averaged 60.0 FPS over 240 frames (4 seconds), p95 17.2 ms and p99 17.5 ms. Separate 240-frame Human sprint and powered Eagle samples also averaged 60 FPS with p95 17.0 ms and p99 17.7 and 17.6 ms respectively. These short samples exclude startup. The existing wildlife browser route passed through 121 tile evictions. Production preview recorded a rabbit and displayed the journal without exposing developer wildlife diagnostics.

### Phase 8A baseline

The Chrome test observed five rabbits, one wolf and two eagles around the clearing, with seven active at the diagnostic sample. It recorded all flight stages, ground movement and avoidance. Developer form access enabled the powered flight sample. Relocation between Elderwood, Waystone Meadow and camp exercised cold returns. Across 121 terrain tile evictions the checks found no duplicate IDs or cap breaches. Each return recorded 9, 8 and 6 residents respectively.

Local headless Chrome, 1440 × 900, High preset. Each row covers the last 240 frames of a separate movement sample, about four seconds. These short samples exclude startup and do not establish long-session memory use.

| Movement | Mean FPS | p95 | p99 |
| --- | ---: | ---: | ---: |
| Human sprint | 60.0 | 17.5 ms | 17.8 ms |
| Powered Eagle flight | 60.0 | 17.5 ms | 17.7 ms |

The 88 Node tests, 45 clip checks and production build passed. The production preview loaded without developer diagnostics. With wildlife enabled, the separate fresh-save browser route completed six quests and all three trials at 5,250 total XP. It used no developer unlock or relocation. The existing Vite size and Rapier initialization warnings remain documented in the main README.
