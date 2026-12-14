# Player resources · Phase 9A

[Low reserves and camp prompt](needs.jpg)

Press **K** while stationary on the ground within 4 m of the fire at Adventurer’s Clearing. Standing in the flames hurts. Rest fills all five gauges. At zero health you return to the starting checkpoint (0, 14) as Human with full reserves. XP, discoveries, quests and unlocks stay in the separate progression journal.

## Defaults

Each maximum starts at 100. Rates use seconds of active simulation. Configure them in `src/game/resources/config.ts`.

| Resource | Consumption and recovery |
| --- | --- |
| Health | Ground impact costs 6 HP per m/s above 13 m/s downward. Fire within 0.72 m costs 12 HP/s on the ground. Empty satiety and hydration cost 1 and 2 HP/s respectively, stacking. |
| Stamina | Human, Rabbit and Wolf sprint at 3, 7 and 9 points/s. Scent costs 9, howl 5 and vision 1.25/s. Eagle launch costs 5, flight 2.2/s, boost adds 5.5/s and climbing adds 1.8/s. Glide and approach are free. |
| Primal Energy | Successful Human, Rabbit, Wolf and Eagle shifts cost 0, 5, 10 and 20 once. No upkeep or passive recharge. Costs live in the creature registry. |
| Satiety and hydration | Base 0.04 and 0.06 points/s. Multiply by 1 + min(1.5, horizontal speed / 8), then by species rate (Human 1, Rabbit 1.15, Wolf 1.1, Eagle 0.95) and the environment multiplier (1). |

Ground stamina regeneration is 13/s after 0.65 seconds without exertion, 1.8 seconds after scent or howl, or 2 seconds after exhaustion. Exhausted players need 20% stamina before sprinting, using wolf abilities or launching again. Eagles can steer and land while exhausted. Gliding counts toward the delay but does not restore stamina. Below 25% satiety or hydration, the lower fraction scales stamina costs up to 150% and regeneration down to 35%. Diet and climate resistance are metadata only.

## Ownership and persistence

- `model.ts` handles resource calculations. The fixed-step motor spends stamina and handles impacts. `session.ts` runs metabolism, fire, rest and checkpoint recovery. Energy stays in the atomic shift transaction. Gauges update directly without publishing per-frame React state.
- `save.ts` uses `primal.resources.v1` alongside the existing progression key. Pre-9A saves start full. Invalid fields receive defaults and finite values are clamped. Save on energy changes, rest, defeat, trial entry, pause, visibility changes, page exit and every two seconds of play. Use one tab with local storage enabled. Abrupt termination can lose the last interval. Time away is free. Reload still starts as Human at camp.
- Trial attempts borrow fresh vitals, keep the original energy and pause metabolism. They never write temporary reserves. Returning restores the pre-trial snapshot including exhaustion and recovery delay. Restarting the browser mid-attempt reloads that snapshot.

## Checks

Run `npm test` and `npm run build`. Follow the [trial route](../trials/README.md#verification) for the fresh-save browser check. In the same isolated Playwright setup run `tests/browser-resources.mjs` with `GAME_URL` set to Vite. This second check seeds a depleted save, enables developer Rabbit and relocates to fire for a controlled defeat. Set `RESOURCE_GALLERY` to capture the warning HUD.

Phase 9A verification passed 102 Node tests, 45 clip checks, the production build and a Chrome production preview check. The isolated resource check verified the paused clock, reload after a Rabbit shift, camp recovery, fire damage and defeat with one player collider and an unchanged journal. The fresh-save route completed six quests, all three trials and subsequent shifts at 5,250 total XP. It used ordinary camp recovery after the southern run. The browser script allows extra travel time for exhaustion and waits for recovery before comparing pre- and post-trial stamina.
