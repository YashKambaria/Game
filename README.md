# Primal Ascension

**Phase 4 · Core shapeshifting** lets one adventurer take four forms in Emerald Valley. Magic gathers around the current body, the silhouette dissolves and the next form emerges with its own gait, collider and camera. The four original Blender rigs share a library of 45 animation clips.

![A wolf dissolves in a spiral of emerald and gold light](docs/shifting/wolf.jpg)

**Try all four in development.** Start Vite, press Escape, check **Unlock all forms (dev)** and resume. Press **Q** to choose a form or **1–4** to shift directly. The production game starts at level 1 with only Human unlocked. Progression is reserved for a later phase.

| Key | Form | Level | Primal Energy | Movement |
| --- | --- | ---: | ---: | --- |
| 1 | Human | 1 | 0 | Walk, run, sprint, jump |
| 2 | [Rabbit](docs/shifting/tree.jpg) | 2 | 5 | Hop and fast hop |
| 3 | [Wolf](docs/shifting/sprint3.jpg) | 5 | 10 | Walk, trot, run and sprint |
| 4 | [Eagle](docs/shifting/rock.jpg) | 10 | 20 | Grounded walk |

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

![Eagle gliding in the developer studio](docs/creatures/flight.jpg)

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
| W / A / S / D | Move relative to the camera |
| Hold Shift | Sprint or fast hop where supported |
| Space | Jump in human form |
| 1 / 2 / 3 / 4 | Human / Rabbit / Wolf / Eagle |
| Q | Open or close the form picker. Click the landscape afterwards to recapture the mouse. |
| Mouse | Rotate after clicking the landscape. Drag if pointer lock is unavailable. |
| Mouse wheel | Zoom in or out |
| Escape | Release the pointer and pause. Press again to return or click Resume to recapture the pointer. |
| H | Hide or show the controls guide |
| F | Toggle the FPS counter in development |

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
| `src/game/player/form.ts` | Movement, ground controller and motion interfaces |
| `src/game/player/Player.tsx` | Connects the active form to the fixed simulation and interpolated render loop |
| `src/game/player/ground.ts` | Rapier kinematic controller, acceleration, gravity, ground snapping and jump buffering |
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
- Add named sites in `region.ts` with a stable ID, centre and discovery radius. The opportunity records describe a burrow, high roost, submerged passage, cliff ledge, blocked cave and hidden trail. The models mark future traversal opportunities. They have no quest or unlock logic.
- All forms respect the wading boundary. Swimming, climbing, flight, advanced animal abilities and progression remain future work.

## Gameplay checks

- Run `npm test` for transformation and Rapier integration checks. Follow the [browser test guide](docs/shifting/README.md#repeat-verification) to repeat the 108-shift run. Try a rabbit beside the arch pillar and check that a [blocked shift](docs/shifting/blocked.jpg) leaves energy unchanged.

- Run `npm run verify:creatures` to validate the exported rigs, clip mappings, playback, sampled deformation and walking contact. In the studio, check all four models and switch between gaits, jumps and landings.
- Walk and sprint down the starting slope. Jump while moving, release the keys, and confirm the landing settles.
- Walk into the boulder left of the trail. Check that movement follows the edge. Walk against an arch pillar to test a flat surface.
- Stop halfway up the hill and check for drift. Rotate the camera near a tree and tilt toward the ground to check obstruction recovery.
- Pause, change graphics and sensitivity, resume and toggle the controls guide. In development, press F to check frame rate and inspect `window.primal` for live movement and camera values.
- Repeat in the production preview. The debug readout and `window.primal` are development-only.

The Phase 4 verification passed all 18 Node tests, 45 clip checks and 108 consecutive successful shifts through all 12 directions. The final local headless Chrome run measured 60.0 FPS on High at 1440 × 900 before, during and after shifts. See [measurement conditions and limitations](docs/shifting/README.md#performance-investigation).

## Build notes

React Three Rapier 2.2.0 calls the public zero-argument initializer of Rapier Compat 0.19.2. Inside that package, the WebAssembly loader receives a positional buffer and logs a deprecation warning. The game uses the documented public signature. Vite also flags the separate engine and physics chunks. The physics package embeds its WebAssembly, and the renderer and physics runtime are both needed at startup. These warnings remain visible. No vendor patches or raised warning limits are applied.

See [AGENTS.md](AGENTS.md) for development conventions and verification guidance.
