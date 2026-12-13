# Primal Ascension

Explore Emerald Valley as a human adventurer, a rabbit, a wolf or an eagle. Follow forest scents, squeeze through ancient roots and soar above the waterfall to reach hidden ledges.

| | |
| --- | --- |
| [![Human](docs/creatures/Human.jpg)](docs/creatures/Human.jpg)<br>**Human** | [![Rabbit](docs/creatures/Rabbit.jpg)](docs/creatures/Rabbit.jpg)<br>**Rabbit** |
| [![Wolf](docs/creatures/Wolf.jpg)](docs/creatures/Wolf.jpg)<br>**Wolf** | [![Eagle](docs/creatures/Eagle.jpg)](docs/creatures/Eagle.jpg)<br>**Eagle** |

[All screenshots from Phases 1–5](#screenshot-gallery) · [Run locally](#run-locally) · [Controls](#controls)

[Movement guide and verification](docs/locomotion/README.md) · [Rabbit jump](docs/locomotion/rabbit.webm) · [Wolf leap](docs/locomotion/wolf.webm) · [Eagle flight](docs/locomotion/eagle.webm)

**Try all four in development.** Start Vite, press Escape, check **Unlock all forms (dev)** and resume. Press **Q** to choose a form or **1–4** to shift directly. The production game starts at level 1 with only Human unlocked. Progression is reserved for a later phase.

| Key | Form | Level | Primal Energy | Movement |
| --- | --- | ---: | ---: | --- |
| 1 | Human | 1 | 0 | Walk, run, sprint, jump |
| 2 | [Rabbit](docs/shifting/tree.jpg) | 2 | 5 | Hop, sprint, high jump and crouch |
| 3 | [Wolf](docs/shifting/sprint3.jpg) | 5 | 10 | Run, sprint, leap, track, howl and use night vision |
| 4 | [Eagle](docs/shifting/rock.jpg) | 10 | 20 | Walk, fly, glide, dive and perch |

Start with 100 energy. Shifts take 0.9 seconds, require stable ground and sufficient space, then have a one-second cooldown. Only a successful swap spends energy. In development, press Escape and select **Reset energy** to refill. There is no passive recharge yet. Pause settings also include **Reduced effects** and opt-in **Transformation sounds**. The temporary unlock resets on reload.

[Form selection](docs/shifting/choices.jpg) · [Shift stages, architecture and test results](docs/shifting/README.md) · [Creature assets](docs/creatures/README.md)

## Explore Emerald Valley

| Location | Where to look |
| --- | --- |
| [Adventurer’s Clearing](docs/emerald/clearing.jpg) | Explore the canvas tent, supplies and [nighttime campfire](docs/emerald/camp.jpg). |
| [Ancient Forest](docs/emerald/forest.jpg) | Follow the fork west of camp through ferns, mushrooms, fallen logs and branching side trails. |
| [Crystal Lake](docs/emerald/lake.jpg) | Turn east before the arch. Follow the reeds, watch the reflections, and wade along the shallows. |
| [Whispering Waterfall](docs/emerald/falls.jpg) | Walk around the lake to the northern cliffs. The upland river spills beside a sealed cave. |
| [Ancient Ruins](docs/emerald/ruins.jpg) | Walk beneath the stone arch to the inactive ring shrine. |
| [Mountain Ridge](docs/emerald/ridge.jpg) | Follow the path around the southern lake edge and uphill to the sunset lookout. |

The first visit to each location displays its name. Open the Emerald Valley section of the pause menu to see the discovery list. First-visit timestamps stay in this browser under `primal.emerald.discoveries.v1`. Private sessions or blocked storage may limit persistence. The development and preview ports have separate records.

## Run locally

Use Node.js 22.12 or newer, npm, and a desktop browser with WebGL 2 and WebAssembly enabled. Hardware acceleration is recommended.

```sh
git clone https://github.com/YashKambaria/Game.git
cd Game
npm ci
npm run dev
```

Open the local address printed by Vite, usually [localhost:5173](http://localhost:5173). Click the landscape to capture the pointer. You can move before capturing it.

## Creature studio

Append `/creatures` to the **development** server URL, usually [localhost:5173/creatures](http://localhost:5173/creatures). The studio runs separately from the valley and is excluded from production builds. Select a species, drag to orbit, right-drag to pan and scroll to zoom. Use the model panel to check idle height, scale, triangles, bone count and the [collider wireframe](docs/shifting/studio.jpg).

Choose a clip to play it. The infinity symbol marks loops. One-shots hold their final pose for inspection. Pause, replay or scrub the timeline, change speed from 0.1× to 2× and set a crossfade up to 0.8 seconds. Switch clips during playback to test interruptions. The studio allows forced transitions and uses a reference collider without physics.

| Model | Planned level | Idle height | Bones | Triangles | Clips | GLB bytes | Local fetch | Node parse |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Human](docs/creatures/Human.jpg) | 1 | 2.03 m | 15 | 4,196 | 10 | 813,696 | 2.3 ms | 8.9 ms |
| [Rabbit](docs/creatures/Rabbit.jpg) | 2 | 0.69 m | 14 | 5,372 | 11 | 705,528 | 3.0 ms | 2.3 ms |
| [Wolf](docs/creatures/Wolf.jpg) | 5 | 1.39 m | 24 | 7,452 | 12 | 1,024,892 | 2.1 ms | 3.1 ms |
| [Eagle](docs/creatures/Eagle.jpg) | 10 | 0.86 m | 13 | 8,472 | 12 | 1,038,516 | 4.0 ms | 2.0 ms |

Heights include hair and ears. Fetch times are individual Chrome Resource Timing samples on localhost, one request per model including the two rabbits. Parse times are separate GLTFLoader samples from in-memory bytes in Node 25.2.1. Neither measurement includes first-frame GPU work. See the [asset workflow, clip list and test notes](docs/creatures/README.md).

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move relative to the camera on land. In flight W accelerates, S brakes and A / D turn and bank. |
| Hold Shift | Sprint on land or boost in flight |
| Space | Jump or take off. Hold to climb as Eagle. |
| C or Ctrl | Crouch as Rabbit or descend as Eagle. Use W + C to dive without triggering browser shortcuts. |
| E / R / N | Wolf scent trails / howl / toggle night vision |
| X / G / L | Eagle wing stretch on land / toggle glide / land or perch above a clear surface |
| 1 / 2 / 3 / 4 | Human / Rabbit / Wolf / Eagle |
| Q | Open or close the form picker. Click the landscape afterwards to recapture the mouse. |
| Mouse | Rotate after clicking the landscape. Drag if pointer lock is unavailable. |
| Mouse wheel | Zoom in or out |
| Escape | Release the pointer and pause. Press again to return or click Resume to recapture the pointer. |
| H | Hide or show the controls guide |
| F | Toggle the FPS counter in development |

For a first flight, face the ruins in the starting clearing and hold Space for two seconds. Release Space and tap G. Steer with A and D. Hold S to slow down and tap L when the flight readout offers a landing. L again cancels an approach. You must land before changing form. Stamina recovers on the ground and persists across shifts. An exhausted eagle can still steer and glide to a safe landing.

The gear button opens the pause menu. Adjust sensitivity, choose a quality preset, or inspect discoveries. In development, expand **Environment controls** to set the hour, freeze the clock or choose automatic weather, clear skies, cloudy skies, light rain or fog. Resume to see the changes. Weather blends over several seconds. Freezing the clock leaves water, wind and weather running. A full day takes 20 minutes of active play. Settings reset on reload.

| Preset | Pixel ratio cap | Shadow map | Full tree detail | Particle density | Lake reflection |
| --- | --- | --- | --- | --- | --- |
| Low | 1 | 1024 | 34 m | 45% | 256 px every fourth visible frame |
| High | 1.5 | 2048 | 49 m | 80% | 512 px every fourth visible frame |
| Ultra | 2 | 3072 | 70 m | 100% | 768 px every second visible frame |

## Production

```sh
npm run build
npm run preview
```

The build type-checks TypeScript and writes a static site to `dist/`. Serve that directory over HTTP or HTTPS. All game resources ship with the build. No application server, account, API keys or remote asset requests are required.

## Architecture

The game uses React and TypeScript with Vite, Three.js, React Three Fiber, Drei, React Three Rapier and Zustand.

| Location | Responsibility |
| --- | --- |
| `src/game/core/` | Canvas, lighting, physics loop, input capture and pause handling |
| `src/game/player/form.ts` | Movement input, motor, surface and flight state contracts |
| `src/game/player/Player.tsx` | Connects the active form to the fixed simulation and interpolated render loop |
| `src/game/player/ground.ts` and `poses.ts` | Shared Rapier motor, distinct ground profiles, jump physics and animation selection |
| `src/game/player/flight.ts` and `tuning.ts` | Aerial states, sweeps, landing checks, steering, speed and resource costs |
| `src/game/player/abilities.ts` and `instruments.ts` | Wolf actions, night filter, cooldowns and flight instruments |
| `src/game/world/secrets.ts` and `ScentTrails.tsx` | Hidden chamber, aerial rewards and two scent paths |
| `src/game/transformations/` | Fixed-step transaction, clearance queries, shader effects and synthesized sound |
| `src/components/ui/FormHud.tsx` | Selector, availability, feedback and developer settings |
| `src/game/creatures/registry.ts` | Model, clip mapping, movement, collision, camera and future ability parameters |
| `src/game/creatures/asset.ts` and `animation.ts` | Cached GLBs, independent skeletons, animation transitions and ground contact |
| `src/game/creatures/Wildlife.tsx` | Decorative animals, timed sequences and distance culling |
| `src/dev/Studio.tsx` | Development preview and clip inspector |
| `tools/creatures/` and `public/models/` | Original Blender Python recipes, verification script and exported GLBs |
| `src/game/camera/` | Damped orbit, pitch limits and sphere sweep against static obstacles |
| `src/game/world/region.ts` | Location IDs, ability landmarks, trails, river geometry and placement masks |
| `src/game/world/discovery.ts` | First-entry checks and browser persistence |
| `src/game/world/` | Terrain, static collision, forest batches, water, landmarks and sky |
| `src/game/environment/` | Daylight, weather blending, shared uniforms and GPU particles |
| `src/components/ui/` and `src/stores/` | HUD, controls and settings backed by Zustand |
| `src/config/` and `src/utils/` | Fixed time step, quality presets, seeded random stream and interpolation functions |

Physics runs at 60 Hz. Input, movement and animation use mutable simulation data outside React state. Rapier interpolates the body for rendering. The camera follows that interpolated position and retracts when its path is obstructed. The compass and development FPS readout update without rerendering the HUD every frame.

Terrain rendering and collision share the same vertex and index arrays. Rock and ruin faces are batched into a fixed collider alongside simplified tree volumes. Grass is split into spatial tiles for frustum culling. The world uses a 136 × 136 metre terrain grid with a steep outer ridge. Distant mountains are scenery.

## Configuration and scope

- Adjust `presets` in `src/config/game.ts` to tune pixel ratio, shadows, grass, vegetation range, reflection size and particle budget. Distant trees use simplified models. Grass density falls with distance.
- Edit `cycle` in `src/game/environment/climate.ts` to change the initial hour, day duration in seconds or automatic weather interval. The default interval is 155 seconds. Each weather entry supplies cloud, rain and mist targets.
- Add named sites in `region.ts` with a stable ID, centre and discovery radius. The opportunity records describe a burrow, high roost, submerged passage, cliff ledge, blocked cave and hidden trail. The burrow and ridge are accessible in the right form. They have no quest or unlock logic.
- Ground travel respects the wading boundary. Eagles can cross water in flight and must land on dry surfaces. Swimming, climbing, combat and progression remain future work.

## Gameplay checks

- Run `npm test` for transformation and Rapier integration checks. Follow the [browser test guide](docs/shifting/README.md#repeat-verification) to repeat the 108-shift run. Try a rabbit beside the arch pillar and check that a [blocked shift](docs/shifting/blocked.jpg) leaves energy unchanged.

- Run `npm run verify:creatures` to validate the exported rigs, clip mappings, playback, sampled deformation and walking contact. In the studio, check all four models and switch between gaits, jumps and landings.
- Walk and sprint down the starting slope. Jump while moving, release the keys, and confirm the landing settles.
- Walk into the boulder left of the trail. Check that movement follows the edge. Walk against an arch pillar to test a flat surface.
- Stop halfway up the hill and check for drift. Rotate the camera near a tree and tilt toward the ground to check obstruction recovery.
- Pause, change graphics and sensitivity, resume and toggle the controls guide. In development, press F to check frame rate and inspect `window.primal` for live movement and camera values.
- Repeat in the production preview. The debug readout and `window.primal` are development-only.

The Phase 5 suite passed 32 Node tests and all 45 clip checks. Local Chrome movement samples measured 60 FPS at 1440 × 900 on High. See [measurements, browser verification and limitations](docs/locomotion/README.md) and the [Phase 4 baseline](docs/shifting/README.md#performance-investigation).

## Build notes

React Three Rapier 2.2.0 calls the public zero-argument initializer of Rapier Compat 0.19.2. Inside that package, the WebAssembly loader receives a positional buffer and logs a deprecation warning. The game uses the documented public signature. Vite also flags the separate engine and physics chunks. The physics package embeds its WebAssembly, and the renderer and physics runtime are both needed at startup. These warnings remain visible. No vendor patches or raised warning limits are applied.

See [AGENTS.md](AGENTS.md) for development conventions and verification guidance.

## Screenshot gallery

Select any image to view it at full size. The four [character portraits](#primal-ascension) above show the original studio models.

### Phase 1 · The original valley

![The adventurer in the original valley](docs/valley.jpg)

### Phase 2 · Emerald Valley

![Adventurer’s Clearing](docs/emerald/clearing.jpg)

| | |
| --- | --- |
| [![Campfire at night](docs/emerald/camp.jpg)](docs/emerald/camp.jpg)<br>**Campfire at night** | [![Ancient Forest](docs/emerald/forest.jpg)](docs/emerald/forest.jpg)<br>**Ancient Forest** |
| [![Crystal Lake](docs/emerald/lake.jpg)](docs/emerald/lake.jpg)<br>**Crystal Lake** | [![Whispering Waterfall](docs/emerald/falls.jpg)](docs/emerald/falls.jpg)<br>**Whispering Waterfall** |
| [![Ancient Ruins](docs/emerald/ruins.jpg)](docs/emerald/ruins.jpg)<br>**Ancient Ruins** | [![Mountain Ridge](docs/emerald/ridge.jpg)](docs/emerald/ridge.jpg)<br>**Mountain Ridge** |

### Phase 3 · Characters, animation and wildlife

| | |
| --- | --- |
| [![Human adventurer in the valley](docs/creatures/game.jpg)](docs/creatures/game.jpg)<br>**Human adventurer in the valley** | [![Human jump](docs/creatures/leap.jpg)](docs/creatures/leap.jpg)<br>**Human jump** |
| [![Starting clearing](docs/creatures/clearing.jpg)](docs/creatures/clearing.jpg)<br>**Starting clearing** | [![Wolf in the forest](docs/creatures/forest.jpg)](docs/creatures/forest.jpg)<br>**Wolf in the forest** |
| [![Ridge overlook](docs/creatures/ridge.jpg)](docs/creatures/ridge.jpg)<br>**Ridge overlook** | [![Eagle gliding in the studio](docs/creatures/flight.jpg)](docs/creatures/flight.jpg)<br>**Eagle gliding in the studio** |

![Wolf collider in Creature Studio](docs/creatures/WolfCollider.jpg)

### Phase 4 · Shapeshifting

![Choosing a form](docs/shifting/choices.jpg)

| | |
| --- | --- |
| [![Energy gathers around the adventurer](docs/shifting/awakening.jpg)](docs/shifting/awakening.jpg)<br>**Energy gathers around the adventurer** | [![Human silhouette dissolves](docs/shifting/dissolve.jpg)](docs/shifting/dissolve.jpg)<br>**Human silhouette dissolves** |
| [![Rabbit emerges](docs/shifting/materialization.jpg)](docs/shifting/materialization.jpg)<br>**Rabbit emerges** | [![Rabbit returns to the ground](docs/shifting/recovery.jpg)](docs/shifting/recovery.jpg)<br>**Rabbit returns to the ground** |
| [![Wolf dissolves](docs/shifting/wolf.jpg)](docs/shifting/wolf.jpg)<br>**Wolf dissolves** | [![Eagle appears](docs/shifting/eagle.jpg)](docs/shifting/eagle.jpg)<br>**Eagle appears** |
| [![Rabbit beside a tree](docs/shifting/tree.jpg)](docs/shifting/tree.jpg)<br>**Rabbit beside a tree** | [![Wolf sprint](docs/shifting/sprint3.jpg)](docs/shifting/sprint3.jpg)<br>**Wolf sprint** |
| [![Eagle at rest](docs/shifting/perched.jpg)](docs/shifting/perched.jpg)<br>**Eagle at rest** | [![Eagle beside a boulder](docs/shifting/rock.jpg)](docs/shifting/rock.jpg)<br>**Eagle beside a boulder** |
| [![Blocked transformation at the arch](docs/shifting/blocked.jpg)](docs/shifting/blocked.jpg)<br>**Blocked transformation at the arch** | [![Wolf collider inspection](docs/shifting/studio.jpg)](docs/shifting/studio.jpg)<br>**Wolf collider inspection** |
| [![Night rain](docs/shifting/rain.jpg)](docs/shifting/rain.jpg)<br>**Night rain** | [![Reduced effects](docs/shifting/reduced.jpg)](docs/shifting/reduced.jpg)<br>**Reduced effects** |

### Phase 5 · Creature movement and flight

![Eagle gliding beside Sunspire](docs/locomotion/soar.jpg)

| | |
| --- | --- |
| [![Rabbit high jump](docs/locomotion/bound.jpg)](docs/locomotion/bound.jpg)<br>**Rabbit high jump** | [![Narrow passage under the roots](docs/locomotion/small.jpg)](docs/locomotion/small.jpg)<br>**Narrow passage under the roots** |
| [![Amber trail to the burrow](docs/locomotion/glow.jpg)](docs/locomotion/glow.jpg)<br>**Amber trail to the burrow** | [![Mooncap Hollow](docs/locomotion/den.jpg)](docs/locomotion/den.jpg)<br>**Mooncap Hollow** |
| [![Wolf leaping over a boulder](docs/locomotion/leap.jpg)](docs/locomotion/leap.jpg)<br>**Wolf leaping over a boulder** | [![Wolf scent trails](docs/locomotion/scentfinal.jpg)](docs/locomotion/scentfinal.jpg)<br>**Wolf scent trails** |
| [![Normal night view](docs/locomotion/wolfsight.jpg)](docs/locomotion/wolfsight.jpg)<br>**Normal night view** | [![Wolf night vision](docs/locomotion/wolfnight.jpg)](docs/locomotion/wolfnight.jpg)<br>**Wolf night vision** |
| [![Eagle takeoff](docs/locomotion/liftoff.jpg)](docs/locomotion/liftoff.jpg)<br>**Eagle takeoff** | [![Banking above Sunspire](docs/locomotion/bank.jpg)](docs/locomotion/bank.jpg)<br>**Banking above Sunspire** |
| [![Diving over the forest](docs/locomotion/stoop.jpg)](docs/locomotion/stoop.jpg)<br>**Diving over the forest** | [![Landing approach](docs/locomotion/approach.jpg)](docs/locomotion/approach.jpg)<br>**Landing approach** |
| [![Sunspire platform](docs/locomotion/spire.jpg)](docs/locomotion/spire.jpg)<br>**Sunspire platform** | [![Hidden nest on the ridge](docs/locomotion/eggs.jpg)](docs/locomotion/eggs.jpg)<br>**Hidden nest on the ridge** |
