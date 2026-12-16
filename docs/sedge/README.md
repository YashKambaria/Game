# Sedge Crossing · Phase 11C.0C

Follow the wooden bridge south at **X 800, Z 222**. The mill stands on the river to the west, the joinery beyond it by the covered timber rack, and the lodge faces back toward the crossing. The discovery ID remains `ferry`.

As Human, press **E** beside a door to slide it open or closed. Step away from the threshold before closing. Inside, use **E** by a chest or the ledger on the back table. The red handle on the right inside the mill drives both the outdoor wheel and the millstone. These are environmental clues with no loot or quest effects.

![Bridge and watermill](wheel.jpg)

| Exterior | Interior |
| --- | --- |
| ![Mill](mill.jpg) | ![Runner and mill ledger](mill-in.jpg) |
| ![Joinery and covered storage](works.jpg) | ![Opening the joiner's chest](works-chest.jpg) |
| ![Ferry lodge](lodge.jpg) | ![Lodge storage](lodge-chest.jpg) |

[Lever](lever.jpg) · [Wheel in motion, second frame](wheel-turn.jpg) · [Open mill chest](mill-chest.jpg) · [Mill ledger](mill-book.jpg)

## Implementation

Run `python tools/environment/sedge.py` with Blender 4.5 bpy in a **fresh isolated process**. It resets the scene. The original ten-mesh [GLB](../../public/environment/sedge.glb) is 3,475,152 bytes. Basin startup caches it once. Tile 6,1 owns the scene, animation and Rapier lifecycle. Shells and chest bases use their mesh triangles. Door slabs translate with the sliders. The wheel has a cylindrical guard volume and the board overlay follows the existing bridge collider. Rotating blades and lifting lids have no separate physical response.

House-relative placements and interaction zones live in `settlement.ts` and `buildings.ts`. The profile-scoped `wildmorph.sedge.v1` record stores door, lid, ledger and mill flags independently of quest and resource saves. Existing trial and quest interactions take priority.

Streamed trees retain one species, atlas and instance tint across their three mesh levels. Staggered thresholds and hysteresis reduce simultaneous swaps. [Same elm at 63 m](elm63.jpg) · [29 m](elm29.jpg) · [11 m](elm11.jpg). Some silhouette changes remain.

Flying formerly used short ground simulation ranges and spherical camera/agent cutoffs. Flight now chooses nests ahead and below within 90 horizontal metres on collision-ready tiles. Existing caps remain six rabbits, three wolves and two eagles. Observation and focus still require line of sight and true 3D ranges of 92 and 105 m respectively. [Rabbit in focus at 73 m](focus.jpg).

## Checks

Chrome at 1440 × 900 High, Vite development server. Gameplay captures hide most HUD elements. Isolated Sandbox positions placed the Human outside each building. Walking, E interactions, collision and reloads were live. Each door blocked entry before opening. All three chests and ledgers responded. The mill remained running on reload and stopped via the lever. Closing and reopening its door restored and cleared the physical barrier. An assisted camera aim against live rabbit 0,1/33 produced a defeat, drop and recovery. An isolated earned Adventure save with a positioned flight start displayed both Eagle and Rabbit observation prompts.

| Continuous route | Duration | FPS | Frame p95 | Peak triangles |
| --- | ---: | ---: | ---: | ---: |
| Walk 20 m along the bridge | 6.5 s | 60.1 | 18.6 ms | 649,089 |
| Accelerated Eagle flight 154 m over grassland | 8 s | 60.0 | 19.0 ms | 907,750 |

Flight had 8–9 active animals and zero terrain waits. Short samples exclude cold startup. Twelve targeted tests passed across sedge, wildlife and the homing/missed-pass cases in combat and movement. Production build passed with the existing Vite large-chunk warning.
