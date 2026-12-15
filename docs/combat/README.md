# Phase 11A · Core combat

![Incoming attack warning near the forest wolves](encounter.jpg)

Face a nearby animal and press **Z**. A warning gives you time to leave its reach. Attacks spend stamina even when they miss. Retreat to a camp to recover. Encounters award no XP, items or food.

| Move | Input | Damage | Reach (m) | Base stamina | Cooldown (s) | Active fraction of clip |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Human strike | Z | 16 | 1.8 | 8 | 0.85 | 42–62% |
| Rabbit kick | Z | 6 | 1.25 | 4 | 0.70 | 40–60% |
| Wolf bite | Z | 24 | 2 | 10 | 0.90 | 40–63% |
| Wolf lunge | Shift + Z | 32 | 2 | 18 | 1.60 | 38–68% |
| Eagle talons | Z | 18 | 1.85 | 8 | 0.95 | 38–65% |
| Eagle dive strike | Hold W + C, then Z in a dive | 36 | 2.6 | 15 | 1.60 | 28–71% |

- Human **X** steps back for 0.25 s at 7 m/s, costing 10 stamina with a 1.2 s cooldown. Rabbit **X** escapes for 0.29 s at 11 m/s, costing 7 with a 0.95 s cooldown. Evasion briefly protects the player. Wolf lunges at 6 m/s for up to 0.32 s. Rapier constrains each burst. Flight retains normal banking, steering, collision, stamina and landing behavior. Leaving the dive cancels its special strike.
- Resistance reduces damage by 10% for Human, 0% for Rabbit, 22% for Wolf and 8% for Eagle. Round to the nearest point. A hit interrupts attacks and causes a 0.18 s reaction with 0.55 s immunity. Reduced effects disables the vignette and visual recoil.
- Wolves and eagles threaten prey, challenge rivals and retaliate for six seconds after a hit. Rabbits retreat. Wildlife warns for 0.48 s and checks reach again during execution. Successful sequences add 2.6 s of recovery to the base cooldown and 1.2 s of disengagement before another warning. Wild eagles engage at close range on existing circuits. Wildlife does not damage other wildlife.
- Camps, checkpoint pads, the shrine, trial starts and gate centres are protected. Borrowed trial attempts suppress all combat. Human, Rabbit, Wolf and Eagle share the player's saved HP, cooldown and immunity. Defeat uses the existing checkpoint path. Attacks do not grant progression.

## Implementation

Tune moves, windows, resistance, recovery and protected distances in `src/game/combat/model.ts`. The per-surface session in `session.ts` drives the active animation and damage from the same 60 Hz clock. A successful contact consumes the move's single hit. Target selection checks 3D distance, facing and a Rapier line of sight through fixed geometry. Contact uses agent positions rather than per-bone colliders. The target display indicates nearby wildlife and prioritizes incoming attacks. No target lock or automatic flight steering is applied.

The streamed animal pool owns no extra rigid bodies. Wildlife starts with 26 HP for Rabbit, 76 for Wolf and 52 for Eagle. Sparse records in `primal.wildlife.hp.v1` use stable nest IDs. At zero HP the resident disappears. Two real minutes after the last hit, wounds expire and the resident can return at full health. Time outside the game counts. Player damage saves immediately through the shared resource store. Normal climate and exhaustion modifiers apply to attack costs.

## Verification

Run `npm test`, `npm run verify:creatures` and `npm run build`. Follow the [Playwright setup](../shifting/README.md#repeat-verification), copy `tests/browser-combat.mjs` to the QA directory and run it against the Vite development server with GAME_URL. Set COMBAT_GALLERY to an existing directory to capture the warning.

The focused Chrome check uses developer relocation, form preview and a separate low-health fixture. It exercises all four forms, a live Wolf encounter, charge timing, escape, flight, reload, checkpoint return and progression preservation. The dive contact test uses a fixed target along the simulated Rapier flight path. Aerial contact with a moving animal was not measured. The [fresh-save trial check](../trials/README.md#verification) uses normal progression separately.

Local headless Chrome at 1440 × 900 High with 11 active animals in the Ancient Forest measured 60.0 FPS over 240 frames (4 s) during repeated strikes. Mean frame time was 16.67 ms, p95 17.4 ms and p99 17.7 ms. This short sample excludes startup. The prior Phase 8B forest sample averaged 60 FPS with p95 17.2 ms.

Phase 11A passed 127 automated tests, 48 animation clip checks and the production build. The production preview rejected attacks at camp. The fresh Chrome route completed six quests and three trials, reached 5,250 XP and retained all four forms after reload. The existing Vite chunk-size warning remains.
