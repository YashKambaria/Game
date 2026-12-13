# Primal Ascension

Phase 1 is a single-player, third-person exploration game for desktop browsers. Follow the dirt trail from the clearing to the ancient arch, or turn right and explore the lakeshore. The adventurer, terrain, trees, ruins and sky are built from original procedural geometry.

![The starting trail, ancient arch and lake in the production build](docs/valley.jpg)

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

The gear button opens the pause menu. Adjust mouse sensitivity and choose Low, High or Ultra graphics. Low reduces grass density, shadow resolution and pixel ratio. Settings reset on reload.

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
| `src/game/world/` | Seeded terrain, vegetation, rocks, ruin, water, sky and collision geometry |
| `src/components/ui/` and `src/stores/` | HUD, controls and settings backed by Zustand |
| `src/config/` and `src/utils/` | Fixed time step, quality presets, seeded random stream and interpolation functions |

Physics runs at 60 Hz. Input, movement and animation use mutable simulation data outside React state. Rapier interpolates the body for rendering. The camera follows that interpolated position and retracts when its path is obstructed. The compass and development FPS readout update without rerendering the HUD every frame.

Terrain rendering and collision share the same vertex and index arrays. Rock and ruin faces are batched into a fixed collider alongside simplified tree volumes. Grass is split into spatial tiles for frustum culling. The world uses a 136 × 136 metre terrain grid with a steep outer ridge. Distant mountains are scenery.

A future form can supply its own movement controller, collider, model and animation logic through `Form`. Only the human is active in Phase 1. The lake is shallow and walkable. Level, health, stamina, energy and XP are display values. Transformations, abilities, quests, combat, progression and multiplayer are outside this phase.

## Gameplay checks

- Walk and sprint down the starting slope. Jump while moving, release the keys, and confirm the landing settles.
- Walk into the boulder left of the trail. Check that movement follows the edge. Walk against an arch pillar to test a flat surface.
- Stop halfway up the hill and check for drift. Rotate the camera near a tree and tilt toward the ground to check obstruction recovery.
- Pause, change graphics and sensitivity, resume and toggle the controls guide. In development, press F to check frame rate and inspect `window.primal` for live movement and camera values.
- Repeat in the production preview. The debug readout and `window.primal` are development-only.

The bundled Rapier adapter can emit an initialization deprecation warning. Vite reports large engine and physics chunks, including Rapier's embedded WebAssembly. Both warnings were present in the tested build.
