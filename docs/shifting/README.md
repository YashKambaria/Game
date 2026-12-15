# Shapeshifting in Emerald Valley

| Awakening | Dissolve |
| --- | --- |
| ![Energy gathers around the human](awakening.jpg) | ![The human dissolves into light](dissolve.jpg) |
| **Materialization** | **Recovery** |
| ![Rabbit emerges through the spirals](materialization.jpg) | ![Rabbit at ground level](recovery.jpg) |

| Wolf at dusk | Eagle taking shape |
| --- | --- |
| ![Wolf turning into light](wolf.jpg) | ![Folded wings emerging from light](eagle.jpg) |

[Grounded eagle](perched.jpg) · [Wheel](wheel.jpg) · [Collection](collection.jpg) · [Wolf collider in the studio](studio.jpg)

## Phase 10 · Wheel and collection

| Hold Q to choose | P to inspect and assign |
| --- | --- |
| ![Wheel showing the locked Rabbit and Trial of Agility](wheel.jpg) | ![Wolf portrait, abilities and eight slots](collection.jpg) |

- Aim from the centre or use the arrow keys. Slots run clockwise from the top. While holding Q, 1–8 focus slots. Release Q to request a shift. Escape, focus loss, an empty slot or a tap without a direction cancels. The wheel keeps pointer lock and gameplay time running. The usual engine checks apply at request and midpoint. PE means Primal Energy.
- P opens a paused collection. Choose a portrait, then a slot to swap or move the form. Select the same slot again to clear it. Reset slots restores the four cardinal defaults. Locked forms show the required level and trial. Eligible players can open the trial journal here. Direct 1–4 shortcuts remain independent. If the browser declines mouse capture after closing, click the world.
- The collection uses original inline vector portraits. Registry categories, abilities, resistances, compatible foods and resting rates come from gameplay definitions. Actual consumption varies with movement and exposure. Reduced effects disables menu motion.
- `primal.collection.v1` stores only eight species references, the last inspected portrait and wheel hints. Missing or malformed records fall back to defaults. Temporary access never authorizes assignment. The collection is session-only if local storage is blocked.
- With the Playwright setup below, copy `tests/browser-wheel.mjs` to the QA directory and run it with `GAME_URL` pointing at Vite. Set `WHEEL_GALLERY` to an existing directory for screenshots. This check uses the developer override for shifts and an isolated low-energy save. The separate fresh-save trial route uses normal unlocks.

## Playing in development

Run `npm run dev`, open the printed address and press Escape. Check **Unlock all forms (dev)** and resume. Select with **1–4** or hold **Q** and release over a form. **Reset energy** in the development pause menu restores 100. Reloading clears the temporary unlock and resets the play session. Discovery timestamps still persist per origin.

| Key | Form | Level | Cost | Ground movement |
| --- | --- | ---: | ---: | --- |
| 1 | Human | 1 | 0 | Walk, run, sprint and Space to jump |
| 2 | Rabbit | 2 | 5 | Hop and fast hop |
| 3 | Wolf | 5 | 10 | Walk, trot, run and sprint |
| 4 | Eagle | 10 | 20 | Walk with wings folded |

Everyone uses WASD. Hold Shift to accelerate where supported. The Phase 4 baseline covered grounded movement. See [Phase 5](../locomotion/README.md) for the current animal controls and flight model. Energy has no automatic regeneration or drain. The developer override bypasses progression gates only. New players start at level 1 with Human unlocked. Levels 2, 5 and 10 establish Rabbit, Wolf and Eagle trial eligibility. Track a [shrine trial](../trials/README.md) with J and begin with E as Human at the Ancient Ruins. P shows current and lifetime XP plus remaining form requirements.

## Transaction and player state

- `src/game/transformations/engine.ts` owns the fixed-step state machine. Configure duration (0.9 s), post-completion cooldown (1 s), and ground policy in `rules`. Maximum energy comes from `resources/config.ts`. A single accepted request goes through stable → validating → awakening → dissolving → switching → forming → recovering → stable. Early denials leave the current form active. A second request during the sequence cannot queue a later shift.
- Validation checks the registry, active form, level and permanent unlock list, optional creature discovery and trial gates, cooldown, ground contact, energy, environmental rules and actual space. Invalid destinations and unsafe airborne requests are rejected. The lake check prevents shifting to a body that would start too deep. Future airborne shifts and swimming require a new placement policy before relaxing ground checks.
- `Player.tsx` keeps input, chase orbit, body, collider, orientation group and ground motor alive. Motion stops during the shift. The rest of the valley keeps running. Pausing the game freezes the physics clock and effect. At halfway the engine validates again. A successful synchronous installation resets only the incoming animation and publishes form and energy together. If placement changes or rig preparation fails, failure recovery reveals the previous rig, with no cost or cooldown.
- `src/stores/game.ts` owns player stats and unlock metadata across form changes. The developer unlock does not write to the permanent list. Discovery remains in the existing location store. Future inventory, mastery and quest records belong with the player, outside rig instances. The progression journal persists trial and unlock IDs. The current form is session-only. Energy persists with [player resources](../resources/README.md). Preview visits can update the map, but only a normal visit earns XP.
- `src/game/transformations/clearance.ts` uses a short downward Rapier shape sweep, excludes the persistent body, requires a walkable surface and checks overlap at the proposed centre. The query never moves sideways and allows at most 14 cm of height correction. The body origin is just above the soles. The collider changes shape and parent-relative offset in place. A failed preparation restores the old shape, offset and next translation. The provisional wolf box was replaced by an upright capsule so changes in facing do not sweep a box corner into nearby walls.
- `src/game/player/ground.ts` shares the existing 60 Hz motor. The registry orders gait thresholds from fastest to slowest and maps each to its own rig. Stride lengths drive phase-matched playback. The camera interpolates the registry offset and baseline distance, preserves manual zoom as a ratio and keeps yaw and pitch input. A small pitch bias helps shorter forms. The sphere sweep limits the orbit. For close side obstructions, the camera also checks a path past the open shoulder. Near grass bends out of the sightline.

## Art and feedback

The four local [Blender assets](../creatures/README.md) load through Drei's GLB cache. Each player rig has one independent skeleton and mixer. Only the current rig advances and renders. Wildlife and the developer studio keep their own animation instances. The player uses a shared vertex-colour material and matching depth shader for dissolve, without changing wildlife.

`aura.ts` synchronizes the dissolve with a local halo, two spiral ribbons, a ground sigil and a seeded 144-point GPU buffer. Particle density follows the graphics preset. A transparent startup frame prepares effect programs. The **Reduced effects** option defaults to the OS motion preference and removes ribbons, reduces light intensity and cuts particle count by 80%. **Transformation sounds** enables original Web Audio oscillator chords in `sound.ts`. Sound is off by default. Enabling it in the pause menu initializes the audio device before gameplay resumes. No imported sound samples or additional asset licenses are involved.

## Extending the roster

1. Follow the [GLB recipe](../creatures/README.md#add-a-species). Register a unique lowercase ID, PascalCase actions and lowerCamelCase states in `src/game/creatures/registry.ts`. Add its glyph to `symbols.ts`. Existing registry order defines number shortcuts and the selection list.
2. Supply speed thresholds, strides, jump and sprint policies, collider dimensions in metres, centre height, camera, energy and level. Configure optional `requires.discovery` and `requires.trial` gates. Do not add earned abilities to the player's initial unlock list.
3. Reuse the shared ground motor or provide a suitable movement policy for a new environment. Extend environment checks and placement together. Keep cost and identity changes inside the transaction.
4. Update registry expectations and the directed tour in the tests. Verify the studio, body fit, failed requests, animation, cooldown and every supported direction in the browser.

## Repeat verification

Run `npm test`, `npm run verify:creatures` and `npm run build`. The Node tests use the installed Rapier runtime. To repeat the longer browser run, use the dev server, local Chrome and an isolated Playwright Core installation. The test exercises real keyboard events and the development menu.

```sh
QA=$(mktemp -d)
cp tests/browser-stress.mjs tests/browser-play.mjs "$QA/"
npm install --prefix "$QA" playwright-core@1.66.0
GAME_URL=http://127.0.0.1:5173/ node "$QA/browser-play.mjs"
GAME_URL=http://127.0.0.1:5173/ node "$QA/browser-stress.mjs"
```

Use the port printed by Vite. The play test uses a fresh browser profile and the development relocation hook to check specific landmarks. Set `SHIFT_GALLERY` to an output directory to save its screenshots. In development, `window.primal.inspect()` reports the active clip, rig and collider counts, handles, phase, energy and render resources. Run the two scripts separately to avoid timing interference. The stress test samples requestAnimationFrame during active shifts, excludes cooldown gaps, and checks heap usage after garbage collection every twelve shifts.


## Gameplay checks and limitations

- The 18 Node tests cover the twelve directed swaps, registry mapping, energy, unlocks, invalid and repeated commands, timing, airborne and environmental denial, state preservation, low ceilings, midpoint revalidation and rollback. They create actual Rapier bodies, colliders and character controllers.
- Browser checks include a mid-dissolve pause, camera rotation and zoom, hopping, trotting, sprinting, grounded eagle walking, the [arch ledge](blocked.jpg), nearby [tree](tree.jpg) and [rock](rock.jpg), a hillside, insufficient energy, free return, [rain at night](rain.jpg), [reduced effects](reduced.jpg) and retained discovery timestamps after reload.
- Capsules and the ball approximate body volume. Ears, noses, tails and clothing can overlap nearby scenery. Terrain-aware foot IK, precise animal footfall and special movement abilities are outside this phase. Tight camera obstructions can still require hiding the rig at very short range. Effects follow a level ground plane, so parts of the ring can disappear into a steep slope.
- Measurements describe one local machine and Chrome configuration. A bounded test cannot establish leak freedom for every session length or hardware target. The existing upstream Rapier initialization warning and Vite engine and physics chunk advisories remain visible.


## Performance investigation

The initial 108-shift run averaged 59.9 FPS during changes, but one frame took 150 ms. A separate cold-start test reproduced the gap when the first shift opened the audio device. The same probe found no frame over 23 ms on its next three starts after moving audio initialization to the opt-in setting. The tests exercised the sound controls and scheduling. Sound quality was not evaluated by ear.

## Final sample with audio enabled in the pause menu

Headless Chrome on macOS, development server, High preset, 1440 × 900 at DPR 1. The browser test ran nine tours of all 12 directed transitions in the starting clearing with normal effects, duplicate key presses and real cooldowns. It reset energy from the pause menu every six shifts.

| Sample | Frame intervals | Mean FPS | 95th percentile | 99th percentile | Longest |
| --- | ---: | ---: | ---: | ---: | ---: |
| Before, 2.4 s | 143 | 60.0 | 16.8 ms | 16.8 ms | 16.8 ms |
| Active shifts | 5,724 | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |
| After, 2.4 s | 144 | 60.0 | 16.7 ms | 16.8 ms | 16.8 ms |

All 108 shifts completed with the expected cost and one visible player rig. Each GLB was requested once. The body and collider handles stayed fixed. Counts stayed at two world bodies, four world colliders, one player collider and four player rigs. After the first tour, Chrome reported 43 shader programs, 46 geometries and 10 textures throughout the remaining tours. Collected JS heap measured 31.10 MB at shift 12, 32.04 MB at 72, 32.08 MB at 96 and 32.21 MB at 108. The test also retains frame samples in JS memory. No browser console errors occurred during the run.

The production preview loaded all four assets and showed three locked forms with no developer controls. In Creature Studio, all four models loaded with their expected clip counts and collider previews. The browser exercised playback, pause and scrubbing on one clip per species. The offline verification sampled all 45 clips.
