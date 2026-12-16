# Character and creature assets

[Human](Human.jpg) · [Rabbit](Rabbit.jpg) · [Wolf](Wolf.jpg) · [Eagle](Eagle.jpg) · [Gliding](flight.jpg) · [Phase 3 collider](WolfCollider.jpg)

![The wolf in the creature studio](Wolf.jpg)

## Source and license

All four meshes, rigs, vertex colours and actions are original project artwork. The human recipe builds on the previous Emerald Valley adventurer. No third-party meshes, textures, motion libraries or remote asset services are used. There is no separate license grant for these assets. Blender is an offline authoring tool. The game ships the resulting GLBs.

## Phase 11A · Combat actions

The original Blender recipes now export Human Strike, Rabbit Kick and Eagle Talon. Wolf reuses Attack for bite and lunge. These additions bring the library to 48 clips. The [combat session](../combat/README.md) drives contact timing in play. Studio playback remains independent.

## Rebuild

The tracked files in `public/models` work directly after `npm ci`. To edit the models, start at the repository root with Node 22.12+ and Python 3.11. The verified export used the Blender 4.5.17 Python module on Apple silicon. Run in an isolated Python process because the exporter resets the Blender scene.

```sh
npm ci
python3.11 -m venv /tmp/primal-bpy
/tmp/primal-bpy/bin/python -m pip install bpy==4.5.17 numpy==1.26.4
/tmp/primal-bpy/bin/python tools/creatures/build.py
npm run verify:creatures
npm run dev
```

Pass module names after `build.py` for a subset, for example `humanoid wolf`. The human recipe runs `human.ts` with Node to reuse the original costume geometry. Each module defines anatomy, joints, clip lengths and a pose function. `rig.py` converts coordinates, builds one skinned mesh with a matte vertex-colour material, keys the armature at 30 fps and exports named Blender actions. The preview reads these same files. Reload after regenerating to clear the in-page model cache.

## Clip contract

Use a feet-level origin, metres, Y up and −Z forward. Give each action a unique PascalCase name. The registry maps each name to a lowerCamelCase state, such as `EarTwitch` to `earTwitch`. Every model needs an `Idle` fallback.

| Rig | Loops | One-shots |
| --- | --- | --- |
| Human | Idle, Walk, Run, Sprint, Fall, Crouch | Jump, Land, Turn, Interact |
| Rabbit | Idle, Hop, FastHop, Fall, Crouch, Sit | EarTwitch, LookAround, HighJump, Land, Sniff |
| Wolf | Idle, Walk, Trot, Run, Sprint, Fall, Sit | Jump, Land, Sniff, Howl, Attack |
| Eagle | Idle, Walk, Flap, Glide, BankLeft, BankRight, Dive, Perch | LookAround, Stretch, Takeoff, Land |

`asset.ts` caches each local GLB and clones skeletons while sharing mesh data, materials and clips. `Animator` resolves available actions by name and blends from the current action weights, including interrupted fades. Use `play(key, options)` to specify fade seconds, normalized phase sync, forced interruption, restart and the next state. Protected actions block normal interruptions while running. One-shots notify listeners in `completed` and normally return to idle. Set `next` to null to hold the final pose. The studio uses that mode and overrides protection for inspection.

`src/game/player/ground.ts` selects movement states from Rapier motion. `matchSpeed` scales cadence by measured horizontal speed and the distance of one stride. The controller owns world displacement. Turn, Crouch and Interact are available for preview. Attack is only a wolf clip. The studio skips gameplay unlocks. See [Phase 4](../shifting/README.md) for the playable forms.

## Add a species

1. Write a module under `tools/creatures` with a `build()` function and add it to the default list in `build.py`. Export `public/models/<id>.glb`. Keep locomotion cycles in place and align phase across related gaits. Record provenance and license.
2. Add a stable ID to `species` in `src/game/creatures/registry.ts`. Configure clip names, one-shots, protection, strides and optional floor contact joints. Set level, category, speeds, jump, scale, abilities, breathing medium, joint, local breathing offset and breath duration, environment tags and mastery. Configure the preview framing independently of the chase camera.
3. Match collider dimensions to the intended body volume. Capsule arguments are half the straight section and radius, box arguments are half-extents and ball arguments are radius. Set centre height above the feet. Add a matching SVG path to `symbols` in `src/game/creatures/symbols.ts`. Open [the studio](http://localhost:5173/creatures) on the Vite dev port and follow the [preview controls](../../README.md#creature-studio).
4. Run verification and inspect contact, silhouette and transitions in the browser. Wildlife uses the shared rig pool in `Wildlife.tsx`. The game uses each form’s ground policy with the shared `GroundController`. Keep new forms behind the player unlock checks.

## Phase 3 verification and limits

These measurements and screenshots are historical. Phase 4 replaces the preview wolf box with a capsule in both the studio and the valley.

- Headless Chrome on macOS, development server, High, 1440 × 900, DPR 1, clear weather. Separate 2.2-second requestAnimationFrame samples measured 60.2 FPS at the [clearing](clearing.jpg), 60.4 sprinting, 60.4 near the [forest wolf](forest.jpg) and 60.2 at the [ridge](ridge.jpg). The 95th percentile frame interval was 16.7–16.8 ms. These are short local samples. [Asset sizes and timings](../../README.md#creature-studio) are also machine-specific.
- Chrome played all 45 clips at 2× with 0.12 s fades. Checks included selected poses, rapid gait changes, held one-shots, pause, scrub, replay controls, camera and wireframes. Production loaded [the valley](game.jpg) and allowed [sprinting and jumping](leap.jpg) without exposing the studio. The existing Rapier initialization and Vite chunk warnings remain documented in the main README.
- `npm run verify:creatures` checks clip discovery, action validity, independent playback, interruption rules, completion, blending, seek, fallback and finite skinned vertices across 31 samples per clip. The first 44% of Walk showed 3.3 mm forward drift for the left boot and 2.1 mm for the wolf's left front paw after compensating for stride. This spot check covers one contact interval per rig.
- These are stylized, procedurally authored rigs with rigidly weighted sections. Pose blending includes floor clearance for human boots and wolf paws. Sampled minimum vertex heights were −23 mm human, −15 mm rabbit, −2 mm wolf and −12 mm eagle. Small intersections and sliding can remain during fast transitions and on slopes. There is no terrain-aware foot IK or exhaustive frame-by-frame visual review.
- Phase 8A replaced the original timed displays with [streamed wildlife](../wildlife/README.md). Animal collider sizes, camera values and balance data are provisional.
