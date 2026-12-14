# Player resources · Phase 9B

[Low reserves and camp prompt](needs.jpg)

Press **K** while stationary on the ground within 4 m of the fire at Adventurer’s Clearing. Standing in the flames hurts. Rest fills all five gauges. At zero health you return to the starting checkpoint (0, 14) as Human with full reserves. XP, discoveries, quests and unlocks stay in the separate progression journal.

## Defaults

Each maximum starts at 100. Rates use seconds of active simulation. Configure base rates in `src/game/resources/config.ts` and climate response in `exposure.ts`.

| Resource | Consumption and recovery |
| --- | --- |
| Health | Ground impact costs 6 HP per m/s above 13 m/s downward. Fire within 0.72 m costs 12 HP/s on the ground. Empty satiety and hydration cost 1 and 2 HP/s respectively, stacking. |
| Stamina | Human, Rabbit and Wolf sprint at 3, 7 and 9 points/s. Scent costs 9, howl 5 and vision 1.25/s. Eagle launch costs 5, flight 2.2/s, boost adds 5.5/s and climbing adds 1.8/s. Glide and approach are free. |
| Primal Energy | Successful Human, Rabbit, Wolf and Eagle shifts cost 0, 5, 10 and 20 once. No upkeep or passive recharge. Costs live in the creature registry. |
| Satiety and hydration | Base 0.04 and 0.06 points/s. Multiply by 1 + min(1.5, horizontal speed / 8), then by the relevant climate multiplier and divide by the form’s efficiency. |

Ground stamina regeneration is 13/s after 0.65 seconds without exertion, 1.8 seconds after scent or howl, or 2 seconds after exhaustion. Exhausted players need 20% stamina before sprinting, using wolf abilities or launching again. Eagles can steer and land while exhausted. Gliding counts toward the delay but does not restore stamina. Below 25% satiety or hydration, the lower fraction scales stamina costs up to 150% and regeneration down to 35%. Diet remains descriptive.

## Environmental adaptation

The current biome supplies temperature and moisture through `climateAt`, including the existing 0.04 °C/m elevation adjustment. The session samples conditions about five times per second. Clear noon adds up to 8 °C, midnight subtracts 5 °C and rain subtracts up to 3 °C plus mist cooling. Cloud reduces solar gain. Forest masks cut direct solar gain by up to 80%, fading between 3 and 13 m above ground in flight. This approximates canopy cover, so individual trees and buildings do not cast thermal shadows.

The comfortable range is 7–29 °C. Outside it, exposure scales over 24 °C on the cold side and 19 °C on the hot side. Moisture increases raw heat and cold exposure by up to 25% and 20% respectively. Exposure is bounded before resistance. Resting lowers the heat target by 20%. Moving at 10 m/s or faster lowers the cold target by 30%. Stress follows the target exponentially, with an 18-second time constant for buildup and 12 seconds for relief. A warning appears at 12% stress.

At full stress, heat raises hydration use by 70% and cold raises satiety use by 50%. The stronger stress raises stamina costs by up to 25% and reduces regeneration by up to 30%. These modifiers combine with shortages. Temperature never removes health directly. Camp rest resets both stress values. Shifts preserve stress and change the target. Older resource saves default to zero stress.

| Form | Heat resistance | Cold resistance | Food efficiency | Water efficiency | Diet |
| --- | ---: | ---: | ---: | ---: | --- |
| Human | 20% | 20% | 1.00 | 1.00 | Omnivore |
| Rabbit | 10% | 35% | 0.87 | 0.95 | Herbivore |
| Wolf | 15% | 65% | 0.91 | 0.90 | Carnivore |
| Eagle | 40% | 50% | 1.05 | 1.15 | Carnivore |

Set each species’ `adaptation` in `game/creatures/registry.ts`. Use resistance fractions from zero to one and positive efficiency divisors. No species switches are needed in the climate model.

### Developer simulation

Press **Esc → Environment controls**. Select a climate profile, enable **Climate diagnostics** and resume. Try clear noon, then light rain or midnight. The [readout](heat.jpg) shows effective temperature, moisture, shade, resistance, stress, food and water loss per second, effort and potential stamina recovery before delays. Trial attempts suspend environmental processing.

| Provisional profile | Base °C | Moisture | Heat / cold exposure scales |
| --- | ---: | ---: | ---: |
| Desert | 36 | 10% | 1 / 1 |
| Frozen | −16 | 40% | 1 / 1 |
| Aquatic | 10 | 100% | 0.4 / 1.35 |
| Volcanic | 45 | 18% | 1.15 / 1 |

These settings replace the local reference climate only. Elevation, shade, weather and time still apply. Profile selection resets on reload. Its effects on the player save normally, so use an isolated browser profile for testing.

## Ownership and persistence

- `model.ts` handles resource calculations. The fixed-step motor spends stamina and handles impacts. `session.ts` runs metabolism, fire, rest and checkpoint recovery. Energy stays in the atomic shift transaction. Gauges update directly without publishing per-frame React state.
- `save.ts` uses `primal.resources.v1` alongside the existing progression key. Pre-9A saves start full. Invalid fields receive defaults and finite values are clamped. Save on energy changes, rest, defeat, trial entry, pause, visibility changes, page exit and every two seconds of play. Use one tab with local storage enabled. Abrupt termination can lose the last interval. Time away is free. Reload still starts as Human at camp.
- Trial attempts borrow fresh vitals, keep the original energy and pause metabolism. They never write temporary reserves. Returning restores the pre-trial snapshot including exhaustion and recovery delay. Restarting the browser mid-attempt reloads that snapshot.

## Checks

Run `npm test` and `npm run build`. Follow the [trial route](../trials/README.md#verification) for the fresh-save browser check. In the same isolated Playwright setup run `tests/browser-resources.mjs` with `GAME_URL` set to Vite. This second check seeds a depleted save, enables developer Rabbit and relocates to fire for a controlled defeat. Set `RESOURCE_GALLERY` to capture the warning HUD.

Phase 9B verification uses `tests/browser-climate.mjs` with the same isolated browser setup. Set `CLIMATE_GALLERY` to capture the heat warning.

Phase 9A verification passed 102 Node tests, 45 clip checks, the production build and a Chrome production preview check. The isolated resource check verified the paused clock, reload after a Rabbit shift, camp recovery, fire damage and defeat with one player collider and an unchanged journal. The fresh-save route completed six quests, all three trials and subsequent shifts at 5,250 total XP. It used ordinary camp recovery after the southern run. The browser script allows extra travel time for exhaustion and waits for recovery before comparing pre- and post-trial stamina.

Phase 9B passed 106 Node tests and the production build. Chrome verified all four simulated profiles, the clock and rain controls, changing resistance on a developer Wolf shift, stress persistence and camp relief. The production preview started without a stress warning or developer controls. The independent fresh-save route completed six quests and all three trials at 5,250 XP without developer assistance.
