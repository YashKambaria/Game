# Combat and hunting

![Incoming attack warning near the forest wolves](encounter.jpg)

Face a nearby animal and left-click or press **Z**. Shift works with either input for Wolf lunge. A warning gives you time to leave its reach. Attacks spend stamina even when they miss. Retreat to a camp to recover. Encounters award no XP.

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
- Wolves and eagles threaten prey, challenge rivals and retaliate for six seconds after a hit. Rabbits retreat. Wildlife warns for 0.48 s and checks reach again during execution. Successful sequences add 2.6 s of recovery to the base cooldown and 1.2 s of disengagement before another warning. Wild eagles engage at close range on existing circuits. Predators also attack sensed prey with a 0.14 s warning. Both participants must be outside protected areas.
- Camps, checkpoint pads, the shrine, trial starts and gate centres are protected. Borrowed trial attempts suppress all combat. Human, Rabbit, Wolf and Eagle share the player's saved HP, cooldown and immunity. Defeat uses the existing checkpoint path. Attacks do not grant progression.

## Eagle focus · Phase 11B.1

Once airborne, release the flight keys. Right-click to narrow the view and aim with the mouse. Golden corners show the closest eligible animal to the reticle with its name, HP and distance. Aim elsewhere to change selection. Right-click again to commit to one animal. Escape or manual flight input cancels. Left click and Z still perform manual attacks.

The camera and Eagle both need clear sight. Acquisition is limited to 55 m ahead and below, outside sanctuaries. The fixed-step controller leads movement by up to 0.14 s, uses normal banking limits and aims for 15 m/s. Assistance ends after four seconds at most. An obstruction, lost target, exhaustion or overshoot can end the approach early. Release the controls for a short pull-up. The ordinary swept strike must connect during its active window. Its 15 base stamina cost and 1.6 s cooldown apply once the strike starts, including misses. The lock grants no damage of its own.

## Hunting

Stand still beside the golden marker on the ground. **Y** eats one portion as Wolf or Eagle. **I** gathers materials as any form. **P** shows the saved totals. Eating and gathering are independent. Existing scavenging sources remain available.

| Animal | HP | Meat satiety | Materials | Respawn |
| --- | ---: | ---: | --- | ---: |
| Rabbit | 26 | +32 | None | 90 s |
| Wolf | 76 | +48 | 1 fur | 180 s |
| Eagle | 52 | +36 | 2 feathers | 150 s |

The real-time respawn deadline also expires any remaining drops. Nonlethal wounds heal after 120 seconds without damage. Tune yields and respawn delays in `resources/hunt.ts`. Each stable nest ID owns one record in `primal.resources.v1` with HP, expiry and separate meat and material flags. Claims save with vitals and counts. Even an empty drop keeps the nest inactive until recovery. Saves without hunting data import valid `primal.wildlife.hp.v1` wounds without creating retroactive drops.

## Implementation

The old test skipped facing within 0.32 m and used intended heading during turns. A Human strike previously reduced a Wolf 0.22 m behind the player from 76 to 64 HP. Now the player and wildlife use the visible body heading, with no player auto-aim. Each move defines a forward tapered volume with width, reach and vertical limits in `combat/model.ts`. The session synchronizes contact with the clip at 60 Hz and permits one hit. Lunges and dives sweep relative motion between active samples. A Rapier sphere cast checks fixed geometry between contact points. The volumes approximate bodies without individual bone colliders.

## Verification

Run `npm test`, `npm run verify:creatures` and `npm run build`. Follow the [Playwright setup](../shifting/README.md#repeat-verification) and copy these scripts from `tests/` to the QA directory. Set GAME_URL to the development server. Set COMBAT_GALLERY to an existing directory for captures.

- `browser-combat.mjs` checks all four forms, defense, flight and checkpoint recovery with development relocation and form access.
- `browser-hunt.mjs` uses an isolated wounded Wolf save. It checks the rear miss, forward defeat, diet, independent claims, chunk eviction, reload and recovery with an accelerated clock.
- `browser-dive-hunt.mjs` uses development launch positioning and timed flight inputs. The live fleeing Rabbit moved 0.69 m from attack input to contact and dropped meat while the Eagle was diving. This route depends on flight and wildlife timing.

For Phase 11B.1, run `browser-mouse.mjs` for all four forms, lunge, pointer capture and menu isolation. Run `browser-focus.mjs` for moving prey, then repeat with `CANCEL_DIVE=1` for Escape during the attack. These Chrome routes use developer form access and launch positioning. Wildlife moves autonomously, so timing and cover matter. The browser check zooms in to reduce trailing camera obstruction near trees.

Phase 11B.1 passed 131 automated tests and the production build. In Chrome, the Rabbit moved 1.73 m horizontally before the assisted strike defeated it. The Eagle resumed flapping at 1.02 m clearance. Cancelling mid-strike left the Rabbit at 26 HP. A separate tree-obstructed approach also left it unharmed. Target switching was checked with projected test animals. The automated suite also checks switching, obstruction, loss of a target, low stamina and overshoot.

Phase 11B passed 130 automated tests, 48 clip checks and the production build. In a separate live observation, two Wolves defeated one Rabbit while the player stayed at camp. Local headless Chrome at 1440 × 900 High with 11 active animals averaged 60 FPS during 240 frames of repeated strikes (4 s, excluding startup). Frame times were 16.67 ms mean, 17.0 ms p95 and 17.5 ms p99. The existing Vite chunk-size warning remains.
