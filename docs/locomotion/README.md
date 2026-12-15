# Moving through Emerald Valley

Use the development server, press Escape, enable **Unlock all forms (dev)** and resume. Choose 1–4 or Q. The existing progression gate still limits the production build to Human. Press H for the active control guide. The pause menu includes an energy reset for local testing.

| Form | Normal and sprint speeds | Movement and abilities | Recorded gameplay |
| --- | --- | --- | --- |
| Human | 3.15 / 6.8 m/s | Camera-relative WASD, Shift and Space. A jump rises about 1.3 m. | [Baseline](../shifting/README.md) |
| Rabbit | 5 / 10 m/s | Shift accelerates the hop cycle. Space gives a 1.97 m jump. Ctrl or C crouches and lets you creep at 1.1 m/s. | [Jump over the trail](rabbit.webm) |
| Wolf | 6 / 14 m/s | Shift sprints. Space launches a forward leap about 1.79 m high. E tracks, R howls and N toggles night vision. | [Leap over a boulder](wolf.webm) |
| Eagle | Walk 1.17 m/s, fly 12–20 m/s | Space launches and climbs. X stretches the wings on land. | [Takeoff through touchdown](eagle.webm) |

![Rabbit jump](bound.jpg)
![Wolf leap](leap.jpg)

## Flying

Take off from open ground. The first second spreads the wings and builds forward and upward speed. Hold Space to gain altitude. The camera follows your heading and the mouse still orbits. A and D turn and bank. W targets 15 m/s, Shift boosts to 20 and S brakes. Release the boost and climb keys before toggling G for a gentle glide. Ctrl or C descends. W with C starts a dive, capped at 30 m/s total. Prefer C where Ctrl+W closes a browser tab.

The flight strip reports state, height above **terrain**, speed and remaining stamina. A perch above terrain can have a nonzero altitude. Brake, tilt the camera down and watch for **L land**. Press L above a clear surface. Allow a little room for forward travel during braking. A second L or a climb cancels an approach. Unsafe approaches return to flight. If stamina is exhausted, steer the glide towards dry ground. The eagle starts its own approach within 2.8 m of valid support.

| [Takeoff](liftoff.jpg) | [Bank](bank.jpg) | [Dive](stoop.jpg) | [Approach](approach.jpg) |
| --- | --- | --- | --- |
| ![Takeoff](liftoff.jpg) | ![Turn](bank.jpg) | ![Dive](stoop.jpg) | ![Landing approach](approach.jpg) |

## Places to try

- Face west from the clearing as Wolf and press E. [Two coloured trails](scentfinal.jpg) split near the path. The amber one ends [beneath an old stump](glow.jpg) and the turquoise one leads towards the thicket at (−36, 12). Sniff and howl start when standing still. Movement interrupts the poses. N brightens the player's view after dark. Compare [normal night](wolfsight.jpg) and [night vision](wolfnight.jpg).
- As Rabbit approach (−32, 4.8) facing north. Centre yourself on the old roots and creep forward to [Mooncap Hollow](den.jpg). The opening is 0.56 m wide. The rabbit's capsule diameter is 0.334 m. Larger colliders physically block at the door. Growth is [denied in the passage](small.jpg) and restricted inside the chamber because the only exit is narrow. Back out along the same line.
- Fly north past the shrine to [Sunspire](spire.jpg) at (−8, −24). The ridge ledge and [hidden nest](eggs.jpg) sit atop two stone towers at (35, 3) and (45, 3). Climb above the standing stones and aim for the centre. These are environmental rewards without XP or trials. Coordinates are world X and Z in metres, with north along negative Z.

## Code and tuning

- `src/game/player/form.ts` defines movement input, surface samples and motion. `ground.ts` owns one fixed 60 Hz Rapier character controller. Registry categories select acceleration, decay, launch impulse, gravity and steering. Rabbit has sharp acceleration and air control. Wolf turns with velocity and preserves momentum when the keys are released mid-leap. The ground solver handles snapping, collision, short jump buffering and a 95 ms grace period after leaving an edge.
- `flight.ts` moves the same kinematic body through grounded → takeoff → flapping, gliding or diving → approach → landing or perched. Forward thrust competes with quadratic drag. Speed-dependent lift reduces glide sink. A controlled climb or descent changes vertical velocity gradually. The flight envelope softens near Y = 36 m and steers inward near the 62 m radius.
- Launch checks overhead travel and space for the wings. Every flight step sweeps the ball against terrain, rocks, trees and structures. A hit removes inward velocity and sweeps the remaining slide once more to check corners. After contact the Eagle brakes and automatically lands on clear, dry footing. On a steep face it turns downhill to seek a landing. Hold Space after the impact delay to climb away. A blocked approach returns control without forcing a landing on a tree, wall or water. The flight query excludes the underwater fence. Landing candidates require both a ray and a shape cast, an upward normal of at least 0.72, dry clearance and a non-tree collider. The HUD samples eligibility at 10 Hz. Actual requests and approaches always validate at simulation frequency.
- Eagle collisions use `flight.impact` in `player/tuning.ts`. Only speed into the surface counts. Above 8 m/s, damage is `ceil((normalSpeed - 8) × 0.85)`, capped at 48 HP. Hard impacts retain 55% of tangential velocity and disrupt attacks and powered acceleration for 0.45 s. Damage rearms after 0.6 s clear of contact. Valid landings are exempt. The health notice uses the existing HUD without camera shake.
- `Player.tsx` connects the motor to ShiftEngine. Airborne requests preserve form and energy. On installation the motor clears transient actions and input while retaining the existing body, statistics, discovery record and cooldowns. `chase.ts` eases towards a wider orbit and adds up to five degrees of FOV. Reduced effects disables FOV changes, reduces scent particles and softens night vision.
- `poses.ts` maps physical states to registry clips and scales gait playback by distance. Player-only copies of selected GLB tracks limit the studio's built-in elevation and orient banks for the chase view. The source GLBs, wildlife and Creature Studio retain their original clips. The two scent curves in `world/ScentTrails.tsx` share a buffered point cloud. Lighting and the world clock remain independent of the wolf's canvas filter.
- Edit speeds, jump impulses, gait thresholds and strides in `creatures/registry.ts`. Edit action bindings and flight parameters in `player/tuning.ts` and [resource costs](../resources/README.md) in `resources/config.ts`. Stamina capacity is 100 for ground forms and 250 for Eagle. Rabbit and Wolf sprint cost 7 and 9 per second. Tracking costs 9 for 14 seconds with a 19-second cooldown. Howling costs 5 with a 6-second cooldown. Vision costs 1.25 per second. Eagle launch costs 5, powered flight 0.8 per second, boost 1.5 total and climbing 2 total. Glide recovers 3 per second. Approach is free. [Homing](../combat/README.md) costs 15 per lock. Ground recovery is 13 per second after a rest delay. Primal Energy remains separate.

## Verification

Run `npm test`, `npm run verify:creatures` and `npm run build`. Use the [isolated Chrome setup](../shifting/README.md#repeat-verification) with Vite running. In that same shell, copy and run the movement suite separately from the other browser runs.

```sh
cp tests/browser-flight.mjs "$QA/"
GAME_URL=http://127.0.0.1:5173/ node "$QA/browser-flight.mjs"
```

Use the URL printed by Vite. The tests enable the development unlock through the menu. Development relocation places the character at the start of some independent routes. Traversal, flight, leaps, approaches and touchdowns use keyboard input and the actual game simulation.

- Reproduced Phase 4 in Chrome before editing. Animal jumps were deliberately disabled. Eagle had a grounded walk only. Rabbit Shift already selected FastHop, but the observed speed was only about 5.4 m/s. Wolf sprint was about 9 m/s.
- All 32 Node tests passed, covering 18 transformation cases and 14 movement cases with real Rapier worlds. Coverage includes repeated jump attempts, crouch clearance, forward leap over a test log, ability cooldowns, thin-wall sweeps, ceiling and radius limits, launch clearance, invalid landings, perches, stamina exhaustion, resource preservation and return to Human. All 45 GLB clip checks passed. The production build succeeded.
- Chrome checks included human movement, obstruction, orbit, zoom, slope and pillar contacts, rabbit acceleration and tunnel entry, growth denial and exit, wolf boulder clearance, sniff, howl and night filter. Aerial checks included wing stretch, launch, ascent, bank, brake, glide, dive, descent, three consecutive landing cycles, a canopy collision and recovery, perching on both ridge towers and Sunspire, relaunch from the nest and a rejected midair change with unchanged energy.
- All six location timestamps survived a reload. Checked clear dawn on High, cloudy noon on Low, rainy sunset on Ultra and fog at night on High.
- The four Creature Studio selectors, clip counts, collider toggle, pause, scrub and replay worked. Production retained the level gate and excluded the debug hook. The gameplay regression script passed, including pause during transformation, energy rejection and discovery persistence. No new browser console errors appeared.
- The 108-shift Chrome stress run covered all 12 directed pairs with one player collider and unchanged body and collider handles. Four GLB requests were recorded. After warmup, 43 WebGL programs, 46 geometries and 10 textures stayed constant. Post-GC JS heap was 31.92 MB after 12 changes and 32.94 MB after 108. Other QA activity overlapped part of this resource check. The timing table below uses a separate run without recording.

### Frame timing

Local headless Chrome, 1440 × 900, High, Vite development server. The table uses requestAnimationFrame intervals, rounded to 0.1 ms. Landing includes the approach and return to ground animation. High forest cruise ran roughly 31–33 m above the terrain from X −22 to −42 at Z 14.

| Segment | Sample duration | FPS | 95th percentile frame interval |
| --- | ---: | ---: | ---: |
| Human sprint and jump | 1.250 s | 60.0 | 16.7 ms |
| Rabbit sprint and jump | 1.250 s | 60.0 | 16.8 ms |
| Wolf sprint and jump | 1.250 s | 60.0 | 16.7 ms |
| Eagle takeoff | 0.950 s | 60.0 | 16.7 ms |
| Normal forward flight | 1.100 s | 60.0 | 16.7 ms |
| Glide | 0.883 s | 60.0 | 16.8 ms |
| Dive | 0.600 s | 60.0 | 16.7 ms |
| Landing | 3 × 3.92 s | 60.0 | 16.8 ms |
| High forest cruise | 1.617 s | 60.0 | 16.8 ms |

### Limits

These are short, refresh-limited local browser samples. They cannot establish sustained GPU performance or leak freedom on all hardware. The three WebMs are silent 1440 × 900 canvas captures without the HTML HUD. Screenshots include the HUD. Howling is a skeletal action with no new audio.

Flight is an assisted arcade model. The body sweep approximates the torso. Wingtips, ears, paws and tails can overlap scenery. Tight passages shorten the camera and may hide the rig. Large rocks use the same normal and clearance rules as platforms. Small, uneven or crowded tops may refuse a landing. Night vision is a local display adjustment. Ability costs are provisional. The existing Rapier initializer warning and Vite chunk advisories remain visible.
