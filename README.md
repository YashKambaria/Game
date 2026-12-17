# Primal Ascension

**WildMorph v0.1.1 Alpha** · [Vercel deployment and release notes](docs/alpha.md)

Start in Emerald Valley and explore the surrounding **Verdant Basin**. Follow forest scents as a wolf, squeeze through Amber Hollow as a rabbit or soar above the Silverflow as an eagle.

| | |
| --- | --- |
| [![Human](docs/creatures/Human.jpg)](docs/creatures/Human.jpg)<br>**Human** | [![Rabbit](docs/creatures/Rabbit.jpg)](docs/creatures/Rabbit.jpg)<br>**Rabbit** |
| [![Wolf](docs/creatures/Wolf.jpg)](docs/creatures/Wolf.jpg)<br>**Wolf** | [![Eagle](docs/creatures/Eagle.jpg)](docs/creatures/Eagle.jpg)<br>**Eagle** |

[Gameplay highlights](#screenshot-gallery) · [Run locally](#run-locally) · [Controls](#controls)

[Movement guide and verification](docs/locomotion/README.md) · [Rabbit jump](docs/locomotion/rabbit.webm) · [Wolf leap](docs/locomotion/wolf.webm) · [Eagle flight](docs/locomotion/eagle.webm)

**Alpha Sandbox.** Press Escape and select **Enter Sandbox Mode** to test all four forms in a separate save without XP or trial rewards. Return to Adventure through the same menu. Both modes resume from the last safe location or checkpoint.

**Try all four in development.** Start Vite, press Escape, check **Unlock all forms (dev)** and resume. Hold **Q** and release over a form or **1–4** to shift directly. New players start at level 1 with Human unlocked. Developer preview pauses XP and does not grant permanent forms.

| Key | Form | Level | Breath | Movement |
| --- | --- | ---: | ---: | --- |
| 1 | Human | 1 | 40 s | Walk, run, sprint, jump |
| 2 | [Rabbit](docs/shifting/tree.jpg) | 2 | 20 s | Hop, sprint, high jump and crouch |
| 3 | [Wolf](docs/shifting/sprint3.jpg) | 5 | 30 s | Run, sprint, leap, track, howl and use night vision |
| 4 | [Eagle](docs/shifting/rock.jpg) | 7 | 15 s | Walk, fly, glide, dive and perch |

Shifts take 0.9 seconds, require stable ground and sufficient space, then have a one-second cooldown. Shifts preserve your oxygen percentage. When your nose or beak goes underwater, the blue bubble gauge drains. At zero you lose 5 HP per second. Surface to recover 20 oxygen per second. Pause settings also include **Reduced effects** and opt-in **Transformation sounds**. The temporary unlock resets on reload.

[Transformation wheel](docs/shifting/wheel.jpg) · [Creature collection](docs/shifting/collection.jpg) · [Shift stages, architecture and test results](docs/shifting/README.md) · [Creature assets](docs/creatures/README.md)

## Phase 11B.3 · High-speed Eagle hunts

Face wildlife and **left-click** or press **Z** to strike. Watch for the incoming attack warning. Human and Rabbit can evade with **X**, Wolf can lunge with **Shift + left click** or **Shift + Z**, and Eagle can strike during a dive. Camps, shrines and active trials are protected.

As a flying Eagle, **right-click** to focus and aim at visible wildlife above, level with or below you. Your Eagle moves out of view while aiming. **Right-click again** when the golden brackets appear. The Eagle pursues at up to 45 m/s or dives at up to 65 m/s, strikes on contact and climbs back to half the height above terrain recorded at lock. **Escape** cancels. You can still dive and strike manually.

Eagle stamina caps at **250**. Cruise costs 0.8/s, boost costs 1.5/s and climbing costs 2/s. Glide with **G** to recover 3/s. A lock costs **15** once, including pursuit and recovery. Shifting preserves your stamina percentage.

Follow the golden marker after a defeat and stand still nearby. **Y** eats meat as Wolf or Eagle. **I** gathers fur or feathers in any form. **P** shows material totals. [Controls, balance and verification](docs/combat/README.md)

## Phase 10 · Transformation wheel and collection

Hold **Q** and point toward a form. The top slot is 1 and slots run clockwise to 8. While holding Q, you can also press a slot number. Release Q to confirm. The world keeps moving. Press **P** or click the current form to pause and inspect portraits, abilities, diets and resistances. Select an unlocked form and a slot to move or swap it. Select its own slot to clear it. Direct shortcuts **1–4** stay fixed.

## Phase 9C · Food, water and camp recovery

Health, stamina, oxygen, satiety and hydration persist between forms and reloads. Stand still near food and press **Y** to eat. Use **U** at a freshwater bank to drink. **K** at the campfire or a teal pennant restores all resources and sets your defeat checkpoint. Avoid the flames and long falls. Hunger and thirst weaken stamina recovery and endurance. Empty food or water gauges gradually drain health. Defeat returns you to your last safe camp with your progression intact.

Heat increases water use. Cold increases food use. Both make exertion more costly. Shade and rest help in heat, while movement helps in cold. Wolf has the strongest cold resistance and Eagle the strongest heat resistance. In development use **Esc → Environment controls → Climate profile** to simulate extreme conditions.

[Foods and all 11 camps](docs/resources/README.md#food-and-drinking) · [Climate profiles and resistance](docs/resources/README.md#environmental-adaptation) · [Rates, recovery and saving](docs/resources/README.md) · [Resource warnings](docs/resources/needs.jpg)

## Explore Emerald Valley

| Location | Where to look |
| --- | --- |
| [Adventurer’s Clearing](docs/emerald/clearing.jpg) | Explore the canvas tent, supplies and [nighttime campfire](docs/emerald/camp.jpg). |
| [Ancient Forest](docs/emerald/forest.jpg) | Follow the fork west of camp through ferns, mushrooms, fallen logs and branching side trails. |
| [Crystal Lake](docs/emerald/lake.jpg) | Turn east before the arch. Follow the reeds, watch the reflections, and wade along the shallows. |
| [Whispering Waterfall](docs/emerald/falls.jpg) | Walk around the lake to the northern cliffs. The upland river spills beside a sealed cave. |
| [Ancient Ruins](docs/emerald/ruins.jpg) | Start transformation trials at the ring beneath the arch. |
| [Mountain Ridge](docs/emerald/ridge.jpg) | Follow the path around the southern lake edge and uphill to the sunset lookout. |

The first visit to each location displays its name. Open the Verdant Basin section of the pause menu to see the discovery list. First-visit timestamps stay in this browser under `primal.emerald.discoveries.v1`. Private sessions or blocked storage may limit persistence. The development and preview ports have separate records.

## Phase 6 · Player progression

New players begin with **0 XP**. Discovering Adventurer’s Clearing immediately grants 50 XP. Each new landmark earns 50 XP and each major region earns 150 XP once. Step beyond Emerald Valley to discover Verdant Basin. The other regional rewards follow the borders of Rainwood, Silverfen and Sunlit Strand.

Press **P** to see total XP, progress toward the next level and form requirements. Each level costs `100 × current level` XP. Extra XP carries forward. Rabbit, Wolf and Eagle become eligible for trials at levels 2, 5 and 7. Complete the matching trial to keep the form. Existing saves recalculate level from lifetime XP and keep their reward history.

Returning players receive credit once for saved landmarks and the outer regions those locations establish. Saves stay in this browser. [Level-up screenshot](docs/progression/level-up.jpg) · [Progression panel](docs/progression/progression.jpg)

## Village quests

Press **J** to accept Orchard Harvest and Broken Well at Orchard Row south of camp. Return via the west trail for A Borrowed Heartbeat and finish Ranger’s Request at the campfire. Track shrine trials before heading east for Silent Mill. Press **E** as Human to interact and **O** to observe wildlife.

[Quest guide and XP budget](docs/quests/README.md)

## Phase 7B · Transformation trials

Open **J**, select a trial and choose **Track trial**. Follow the gold star north of camp to the Ancient Ruins. Approach the ring as **Human** and press **E**. The shrine lends you the animal for two minutes. **T** retries, **V** cancels and **E** restarts after failure. You return to the ring as Human. Press **2**, **3** or **4** to use an earned form.

| Trial | Eligibility | Course | Permanent reward |
| --- | --- | --- | --- |
| [Agility](docs/trials/Agility.jpg) | Level 2 · 100 XP | Sprint, leap the log, crouch through the root tunnel | Rabbit + 250 XP |
| [Instinct](docs/trials/scent.jpg) | Level 5 · 1,000 XP | Follow scent, find three fragments and clear the log | Wolf + 500 XP |
| [Freedom](docs/trials/glide.jpg) | Level 7 · 2,100 XP | Launch, fly through two rings, glide and perch at Sunspire | Eagle + 750 XP |

The journal adds three one-time challenges. See the [route to level 7](docs/quests/README.md#progression-budget) and [trial controls and verification](docs/trials/README.md).

## Phase 8B · Wildlife and field notes

Look for [Rabbits near camp](docs/wildlife/clearing.jpg), [Wolves in the Ancient Forest](docs/wildlife/forest.jpg) and [Eagles above Sunspire](docs/wildlife/flight.jpg). Watch from a distance to see animals forage, patrol or return to a perch. Your form changes their response. Try approaching the forest pack as Rabbit and then Wolf. Wildlife cannot hurt you or block trials.

Face a visible animal and press **O** when prompted. Open **J → Wildlife** for [field notes](docs/wildlife/notes.jpg). Each first species observation grants 25 XP, up to 75 XP. Repeat observations add behaviours. Trial attempts and temporary developer forms cannot earn observation XP.

In development press **B** to inspect active animals, AI states and population limits. See the [wildlife guide](docs/wildlife/README.md) for tuning and measurements.

## Run locally

Use Node.js 22.12 or newer, npm, and a desktop browser with WebGL 2 and WebAssembly enabled. Hardware acceleration is recommended.

```sh
git clone https://github.com/YashKambaria/Game.git
cd Game
npm ci
npm run dev
```

Open the local address printed by Vite, usually [localhost:5173](http://localhost:5173). Left-clicking the landscape requests pointer capture and attacks where permitted. You can move before capturing it.

## Beyond the valley · Phases 5.5C–D

The **2 × 2 km** basin and three adjoining trails contain **26 discoveries**, including the original six. From camp, head south to Waystone Meadow. Fork southwest for the Court of the Sun or northeast for Lake Mirrorglass. Cross the outlet at Sedge Crossing to explore the wetlands.

North of the old shrine, use Wolf scent to find the rabbit passage. Follow the river upstream from Silverflow Arch to Ravensong Falls. Eagles can land on the two high platforms along the northern skyline.

| Sedge Crossing | Flying over the Silverflow |
| --- | --- |
| [![Crossing the wetland bridge](docs/world/crossing.jpg)](docs/world/crossing.jpg) | [![Eagle above the northern trails](docs/world/overlook.jpg)](docs/world/overlook.jpg) |

Head west from the Westwatch fork to Rainwood’s Alder Rootway. East of Sedge Crossing the path passes through [Lantern Fen](docs/world/lantern-fen.jpg) in Silverfen. Turn south before the Honeyfields to reach [Sunlit Strand](docs/world/strand.jpg) and Tidewatch Roost. Only the approaches to these three regions are open.

In development, open `/world` and choose **Playable basin** for the [survey](docs/world/basin.png). Click **EV** for the [valley detail](docs/world/valley.png). The separate `/stream?half=1000&ceiling=125` range still tests synthetic terrain. See the [world guide](docs/world/README.md) for streaming settings, verification and measurements.

## Creature studio

Append `/creatures` to the **development** server URL, usually [localhost:5173/creatures](http://localhost:5173/creatures). The studio runs separately from the valley and is excluded from production builds. Select a species, drag to orbit, right-drag to pan and scroll to zoom. Use the model panel to check idle height, scale, triangles, bone count and the [collider wireframe](docs/shifting/studio.jpg).

Choose a clip to play it. The infinity symbol marks loops. One-shots hold their final pose for inspection. Pause, replay or scrub the timeline, change speed from 0.1× to 2× and set a crossfade up to 0.8 seconds. Switch clips during playback to test interruptions. The studio allows forced transitions and uses a reference collider without physics.

| Model | Planned level | Idle height | Bones | Triangles | Clips | GLB bytes | Local fetch | Node parse |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Human](docs/creatures/Human.jpg) | 1 | 2.03 m | 15 | 4,196 | 10 | 813,696 | 2.3 ms | 8.9 ms |
| [Rabbit](docs/creatures/Rabbit.jpg) | 2 | 0.69 m | 14 | 5,372 | 11 | 705,528 | 3.0 ms | 2.3 ms |
| [Wolf](docs/creatures/Wolf.jpg) | 5 | 1.39 m | 24 | 7,452 | 12 | 1,024,892 | 2.1 ms | 3.1 ms |
| [Eagle](docs/creatures/Eagle.jpg) | 7 | 0.86 m | 13 | 8,472 | 12 | 1,038,516 | 4.0 ms | 2.0 ms |

Heights include hair and ears. Fetch times are individual Chrome Resource Timing samples on localhost, one request per model including the two rabbits. Parse times are separate GLTFLoader samples from in-memory bytes in Node 25.2.1. Neither measurement includes first-frame GPU work. See the [asset workflow, clip list and test notes](docs/creatures/README.md).

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move relative to the camera on land. In flight W accelerates, S brakes and A / D turn and bank. |
| Hold Shift | Sprint on land or boost in flight |
| Space | Jump or take off. Hold to climb as Eagle. |
| C or Ctrl | Crouch as Rabbit or descend as Eagle. Use W + C to dive without triggering browser shortcuts. |
| J / Escape | Open the quest journal / close it |
| E | Read or interact at a quest prompt as Human |
| Y / U | Eat compatible food / drink fresh water while stationary on the ground |
| Left click or Z | Strike, kick, bite or use talons. Press during an Eagle dive for a stronger strike. |
| Right click | Focus in flight, then lock and dive on the highlighted animal. |
| X / Shift + left click or Shift + Z | Human backstep or Rabbit escape / Wolf lunge |
| K | Rest and set your checkpoint near a camp |
| E / R / N | Wolf scent trails / howl / toggle night vision |
| X / G / L | Eagle wing stretch on land / toggle glide / land or perch above a clear surface |
| 1 / 2 / 3 / 4 | Human / Rabbit / Wolf / Eagle |
| Hold Q | Aim with the mouse or cycle with arrows. Release Q to shift. Escape cancels. |
| P | Pause and open the creature collection. View trial requirements and customize the wheel. |
| M | Open or close the world map. Escape also closes it. |
| Mouse | Rotate after clicking the landscape. Drag if pointer lock is unavailable. |
| Mouse wheel | Zoom in or out |
| Escape | Cancel Eagle focus first. Otherwise release the pointer and pause. Press again to return or click Resume to recapture the pointer. |
| H | Hide or show the controls guide |
| F | Toggle the FPS counter in development |
| B | Toggle chunk boundaries and streaming diagnostics in development |

Open the [player map](docs/world/player-map.jpg) to pause and plan a route. Drag to pan, scroll to zoom, or center on yourself or a discovered site. Click inside the gold border to place or replace a waypoint. Use **Remove waypoint** to clear it. The compass and [minimap](docs/world/minimap.jpg) guide you by horizontal distance, even in flight. Click the landscape to recapture the mouse. Choose Small, Large or Off for the minimap in the pause menu.

Explored terrain stays in this browser. Flying reveals a wider area, while landmark names still require a visit. Waypoints and minimap settings last for the current session.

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
| `src/game/world/secrets.ts` and `ScentTrails.tsx` | Hidden chamber, aerial rewards and four scent paths |
| `src/game/transformations/` | Fixed-step transaction, clearance queries, shader effects and synthesized sound |
| `src/components/ui/FormHud.tsx` | Selector, availability, feedback and developer settings |
| `src/game/creatures/registry.ts` | Model, clip mapping, movement, collision, camera and future ability parameters |
| `src/game/creatures/asset.ts` and `animation.ts` | Cached GLBs, independent skeletons, animation transitions and ground contact |
| `src/game/creatures/Wildlife.tsx` and `wildlifeAI.ts` | Pooled rigs, streamed habitats, movement and awareness |
| `src/game/world/plan/` and `src/dev/Atlas.tsx` | Typed world registry, signed grid calculations and development atlas |
| `src/dev/Studio.tsx` | Development preview and clip inspector |
| `tools/creatures/` and `public/models/` | Original Blender Python recipes, verification script and exported GLBs |
| `src/game/camera/` | Damped orbit, pitch limits and sphere sweep against static obstacles |
| `src/game/world/region.ts` | Location IDs, ability landmarks, trails, river geometry and placement masks |
| `src/game/world/plan/` and `src/game/world/stream/` | Geography, signed addresses, generation worker, streaming window and chunk resources |
| `src/game/world/basin/` | Regional terrain, trails, vegetation, waterways, structures and distant relief |
| `src/game/world/discovery.ts` | First-entry checks and map timestamps |
| `src/game/quests/` and `src/stores/quests.ts` | Quest catalog, objective events, tracking and rewards |
| `src/game/progression/` | Reward rules, level calculation and save migration |
| `src/game/world/` | Terrain, static collision, forest batches, water, landmarks and sky |
| `src/game/environment/` | Daylight, weather blending, shared uniforms and GPU particles |
| `src/components/ui/` and `src/stores/` | HUD, controls and settings backed by Zustand |
| `src/config/` and `src/utils/` | Fixed time step, quality presets, seeded random stream and interpolation functions |

Physics runs at 60 Hz. Input, movement and animation use mutable simulation data outside React state. Rapier interpolates the body for rendering. The camera follows that interpolated position and retracts when its path is obstructed. The compass and development FPS readout update without rerendering the HUD every frame.

Emerald Valley stays resident. Its 136 m square joins streamed 128 m chunks through a four-metre strip. Rendering and Rapier share fine triangles near the player. Workers generate the surrounding landscape and distant relief. Ground and flight use the same collision readiness checks.

## Configuration and scope

- Adjust `presets` in `src/config/game.ts` to tune pixel ratio, shadows, grass, vegetation range, reflection size and particle budget. Distant trees use simplified models. Grass density falls with distance.
- Edit `cycle` in `src/game/environment/climate.ts` to change the initial hour, day duration in seconds or automatic weather interval. The default interval is 155 seconds. Each weather entry supplies cloud, rain and mist targets.
- Add outer sites in `basin/routes.ts` and valley sites in `region.ts` with a stable ID, centre and discovery radius. The opportunity records describe a burrow, high roost, submerged passage, cliff ledge, blocked cave and hidden trail. The Agility course uses the original burrow, and Freedom ends on the elevated shrine.
- Walk into water to wade and swim. Use **WASD** to paddle, **Shift** for harder strokes, **C/Ctrl** to dive and **Space** to rise faster. Let go to float and recover stamina. Currents carry you downstream even while resting. Swim toward the quieter margins to exit. Eagle can press **Space** again at the surface to take off with enough stamina and clearance.

## Gameplay checks

- Run `npm test` for movement, transformations, Rapier, geography and streaming checks. Follow the [browser test guide](docs/shifting/README.md#repeat-verification) to repeat the 108-shift run. Try a rabbit beside the arch pillar and check that a [blocked shift](docs/shifting/blocked.jpg) preserves the current body.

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

[Phase 11C.4 · The Forgotten Temple and The Lost Expedition](docs/adventures/README.md)

[Phase 11C.0D · Orchard Row, Sunken Court, Rainwood Survey and indoor rain](docs/civil/README.md)

[Phase 11C.0C · Sedge Crossing, enterable buildings and aerial wildlife](docs/sedge/README.md)

[Phase 11C.0B · Five regions from the ground and sky, Blender kit and moving benchmarks](docs/biomes/README.md)

[Greenward · Blender asset renders, matched gameplay views and moving benchmarks](docs/greenward/README.md)

[Phase 11C.0A · Compare the clearing, Ancient Forest and Eagle views](docs/valley-art/README.md)

### The valley in Phases 1 and 2

| Original valley | Emerald Valley |
| --- | --- |
| [![Original valley](docs/valley.jpg)](docs/valley.jpg) | [![Emerald Valley](docs/emerald/clearing.jpg)](docs/emerald/clearing.jpg) |

### Phase 3 · Character models

See the [four Creature Studio portraits](#primal-ascension) at the top of this page.

### Phase 4 · Human to rabbit

| Before · Human | Mid-shift · Dissolve | After · Rabbit |
| --- | --- | --- |
| [![Before · Human](docs/creatures/game.jpg)](docs/creatures/game.jpg) | [![Mid-shift · Dissolve](docs/shifting/dissolve.jpg)](docs/shifting/dissolve.jpg) | [![After · Rabbit](docs/shifting/recovery.jpg)](docs/shifting/recovery.jpg) |

### Phase 5 · Creature abilities

| Rabbit high jump | Wolf scent tracking | Eagle flight |
| --- | --- | --- |
| [![Rabbit high jump](docs/locomotion/bound.jpg)](docs/locomotion/bound.jpg) | [![Wolf scent tracking](docs/locomotion/glow.jpg)](docs/locomotion/glow.jpg) | [![Eagle flight](docs/locomotion/soar.jpg)](docs/locomotion/soar.jpg) |
