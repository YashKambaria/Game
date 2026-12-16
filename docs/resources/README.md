# Player resources · Phase 9C

[Waystone Meadow rest stop](rest.jpg) · [Low reserves and camp prompt](needs.jpg)

## Food and drinking

Stand still on the ground. **Y** consumes a nearby compatible food within 1.65 m. **U** restores up to 45 hydration at an accessible freshwater edge within 1.5 m. Neither action stores items. **E** retains its quest, trial and scent bindings. Borrowed trial forms cannot eat, drink or activate checkpoints.

| Food | Form | Satiety | Hydration | Return time |
| --- | --- | ---: | ---: | ---: |
| Orchard apples | Human | 24 | 12 | 120 s |
| Ruby berries | Human | 18 | 8 | 90 s |
| Trail bread | Human | 45 | 0 | 180 s |
| Sweet grass | Rabbit | 18 | 4 | 45 s |
| Clover | Rabbit | 26 | 7 | 60 s |
| Tender leaves | Rabbit | 22 | 6 | 75 s |
| Dried meat | Wolf and Eagle | 48 | 0 | 150 s |
| River fish | Eagle | 36 | 9 | 120 s |

Look for fruit in grasslands, berries and leaves among trees, and fish on freshwater banks. Each camp supplies bread, meat and clover. Scavenged meat and fish remain available alongside [hunting drops](../combat/README.md#hunting). Wolf and Eagle can eat fresh meat directly with **Y**. Material counts and outstanding drops share the resource save. Existing clips provide Human interaction, Rabbit and Wolf sniffing and Eagle looking around. There are no dedicated feeding clips.

Crystal Lake, the Silverflow, headwaters and waterfall pools use the existing water and terrain surfaces. A nearby exposed water sample must be within vertical reach and clear of solid scenery. The tidal inlet is saltwater. There is no separate authored spring object.

### Rest and checkpoints

Press **K** while stationary on the ground within 4 m of the starting fire or a teal pennant. Rest restores all five gauges, clears stress and activates the checkpoint after checking Human clearance. Avoid the flames at Adventurer’s Clearing.

| Rest location | Marker X, Z (m) |
| --- | --- |
| Adventurer’s Clearing | 2.72, 13.04 |
| Waystone Meadow | 4, 146 |
| Court of the Sun | −172, 371 |
| The Honeyfields | 90, 792 |
| Reedlight Sanctuary | 596, 593 |
| Veilwater Cascades | 491, −562 |
| Elderwood Circle | −489, 81 |
| The Lost Colonnade | −201, −485 |
| Alder Rootway | −1638, 510 |
| Lantern Fen | 1554, 323 |
| Tidewatch Roost | −185, 1550 |

At zero health, the existing body returns as Human with full reserves. The streamer requests collision terrain at the saved checkpoint before placing the player. Blocked destinations or a six-second simulation timeout fall back to the resident clearing. Reload starts play at the clearing as before and preserves the defeat checkpoint. XP, discoveries, quests and unlocks remain in their own journal.

## Defaults

Each maximum starts at 100 except the Eagle’s 250 stamina. Rates use seconds of active simulation. Configure base rates in `src/game/resources/config.ts` and climate response in `exposure.ts`.

| Resource | Consumption and recovery |
| --- | --- |
| Health | Ground impact costs 6 HP per m/s above 13 m/s downward. Fire within 0.72 m costs 12 HP/s on the ground. Empty satiety and hydration cost 1 and 2 HP/s respectively, stacking. |
| Stamina | Human, Rabbit and Wolf sprint at 3, 7 and 2.5 points/s. Wolf has 200 points and swims at a cost of 2 points/s. Scent costs 9, howl 5 and vision 1.25/s. Eagle launch costs 5. Cruise costs 0.8/s, boost 1.5/s and climbing 2/s total. Glide recovers 3/s. Approach is free. A homing lock costs 15 including recovery. |
| Oxygen | Human 40 s, Rabbit 20 s, Wolf 30 s, Eagle 15 s. A submerged nose or beak drains the reserve. At zero, lose 5 HP/s. Surface to recover 20 points/s. |
| Satiety and hydration | Base 0.04 and 0.06 points/s. Multiply by 1 + min(1.5, horizontal speed / 8), then by the relevant climate multiplier and divide by the form’s efficiency. |

Ground stamina regeneration is 15/s for Wolf and 13/s for other forms after 0.65 seconds without exertion, 1.8 seconds after scent or howl, or 2 seconds after exhaustion. Exhausted players need 20% stamina before sprinting, using wolf abilities or launching again. Eagles can steer and land while exhausted. Eagle capacity is 250. The persistent gauge stays on the original 0–100 scale so changing form never rounds or refills it. Continuous flight rates and homing charges are fixed. Other exertion and ground recovery keep their environmental modifiers. Below 25% satiety or hydration, the lower fraction scales stamina costs up to 150% and regeneration down to 35%. Diet remains descriptive.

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

- `forage.ts` defines diets, recovery values, range checks and seeded tile ownership. `ForageField.tsx` batches models into nine instanced meshes with one material. Simulation tiles supply nodes only when collision is ready. No individual rigid bodies are created.
- The resource save now includes a validated camp ID and only outstanding food deadlines keyed by stable source IDs. Successful interactions save immediately. Expiry uses the local wall clock, so food can regrow while the game is closed. Clock changes can affect this timing. Pre-9C saves default to the clearing with all nodes available.

- `model.ts` handles resource calculations. The fixed-step motor spends stamina and handles impacts. `session.ts` runs metabolism, fire, rest and checkpoint recovery. `oxygen.ts` compares the animated joint offset with exposed water at the same horizontal coordinates. Each form defines its breathable medium and full reserve duration. A shift changes only the rate. Gauges update directly without publishing per-frame React state.
- `save.ts` uses `primal.resources.v1` alongside the existing progression key. Pre-9A saves start full. Invalid fields receive defaults and finite values are clamped. Legacy saves start at 100 oxygen. Existing oxygen is clamped to 0–100 and persists at full precision. Save on rest, defeat, trial entry, pause, visibility changes, page exit and every ten seconds of play (every second while oxygen is below full). Use one tab with local storage enabled. Abrupt termination can lose the last interval. Time away is free.
- Trial attempts borrow fresh vitals and pause metabolism. They never write temporary reserves. Returning restores the pre-trial snapshot including exhaustion and recovery delay. Restarting the browser mid-attempt reloads that snapshot.

## Checks

Use `tests/browser-forage.mjs` with the isolated Playwright setup described below. It seeds low reserves, previews forms and relocates for targeted checks. Set `FORAGE_GALLERY` to capture Waystone Meadow. The fresh-save quest and trial route is independent.

Run `npm test` and `npm run build`. Follow the [trial route](../trials/README.md#verification) for the fresh-save browser check. In the same isolated Playwright setup run `tests/browser-resources.mjs` with `GAME_URL` set to Vite. This second check seeds a depleted save, enables developer Rabbit and relocates to fire for a controlled defeat. Set `RESOURCE_GALLERY` to capture the warning HUD.

Phase 9B verification uses `tests/browser-climate.mjs` with the same isolated browser setup. Set `CLIMATE_GALLERY` to capture the heat warning.

Phase 9A verification passed 102 Node tests, 45 clip checks, the production build and a Chrome production preview check. The isolated resource check verified the paused clock, reload after a Rabbit shift, camp recovery, fire damage and defeat with one player collider and an unchanged journal. The fresh-save route completed six quests, all three trials and subsequent shifts at 5,250 total XP. It used ordinary camp recovery after the southern run. The browser script allows extra travel time for exhaustion and waits for recovery before comparing pre- and post-trial stamina.

Phase 9B passed 106 Node tests and the production build. Chrome verified all four simulated profiles, the clock and rain controls, changing resistance on a developer Wolf shift, stress persistence and camp relief. The production preview started without a stress warning or developer controls. The independent fresh-save route completed six quests and all three trials at 5,250 XP without developer assistance.

Phase 9C passed 112 Node tests, 45 clip checks and the production build. The isolated Chrome check used all four forms, confirmed the saltwater rejection, activated all 11 checkpoints and returned to Waystone Meadow after a reload and defeat. Production preview preserved a consumed bread deadline across reload. The independent fresh-save run completed six quests and three trials at 5,250 XP. The subsequent Tidewatch-only placement fix was verified in the checkpoint run.
