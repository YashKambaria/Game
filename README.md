# Primal Ascension

**Phase 2 · Emerald Valley** is a single-player third-person exploration game for desktop browsers. Start by the campfire, follow the arch trail north, or take the lakeshore path east to the ridge. The adventurer and environment use original procedural geometry and shaders. There are no third-party model downloads.

![Adventurer’s Clearing in the production build](docs/valley.jpg)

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

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move relative to the camera |
| Hold Shift | Sprint |
| Space | Jump |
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
| `src/game/player/form.ts` | Contract for a form's collider, camera focus, movement and animated model |
| `src/game/player/Player.tsx` | Connects the active form to the fixed simulation and interpolated render loop |
| `src/game/player/human.ts` | Rapier kinematic controller, acceleration, gravity, ground snapping and jump buffering |
| `src/game/player/adventurer.ts` | Articulated human model and blended idle, walk, sprint, jump, fall and landing poses |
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
- The current human can wade up to a bed-derived boundary. Swimming, climbing, flying and animal forms remain future work. HUD progression values are placeholders.

## Gameplay checks

- Walk and sprint down the starting slope. Jump while moving, release the keys, and confirm the landing settles.
- Walk into the boulder left of the trail. Check that movement follows the edge. Walk against an arch pillar to test a flat surface.
- Stop halfway up the hill and check for drift. Rotate the camera near a tree and tilt toward the ground to check obstruction recovery.
- Pause, change graphics and sensitivity, resume and toggle the controls guide. In development, press F to check frame rate and inspect `window.primal` for live movement and camera values.
- Repeat in the production preview. The debug readout and `window.primal` are development-only.

## Build notes

React Three Rapier 2.2.0 calls the public zero-argument initializer of Rapier Compat 0.19.2. Inside that package, the WebAssembly loader receives a positional buffer and logs a deprecation warning. The game uses the documented public signature. Vite also flags the separate engine and physics chunks. The physics package embeds its WebAssembly, and the renderer and physics runtime are both needed at startup. These warnings remain visible. No vendor patches or raised warning limits are applied.

See [AGENTS.md](AGENTS.md) for development conventions and verification guidance.
