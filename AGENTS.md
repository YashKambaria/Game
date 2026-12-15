# Primal Ascension contributor guide

## Project and phases

This repository is a desktop browser exploration RPG. Phase 1 established camera-relative movement, fixed-step Rapier physics, the articulated human, the chase camera, the HUD and the original valley. Phase 2 adds Emerald Valley's six locations, paths, ecology, water, clock, weather, ambient life, discovery and future ability landmarks.

Phase 4 added safe form changes. Phase 5 adds distinct ground movement, flight and exploration abilities. Production begins as Human with animal forms gated by trials. Keep the shrine readable during quests and water limited to wading. Keep inventory and networking outside this phase.

## Design

- Keep a clear sightline from the starting trail to the arch and lake. Build distinct silhouettes and give each trail a destination.
- Maintain a stylized, faceted palette and legible silhouettes at night and in fog. Keep decorative motion subtle and camera movement comfortable.
- Use original assets. Document provenance, license and attribution for imported assets. Keep runtime resources local.
- Give generated features a stable seed. Explicitly reserve paths, camps, shrine space, shorelines and future traversal landmarks when scattering props.

## Ownership and conventions

- Use strict TypeScript, React function components, single quotes, no trailing semicolons and readable names. Follow the neighboring files. Keep numerical configuration near the owning system.
- `src/game/core` owns the canvas, input, simulation scheduling and light rig. `src/game/player` owns the form contract, movement and animation. `src/game/camera` owns orbit and collision. Register new forms in the creature registry and reuse `createMovement` for ground movement.
- `src/game/world/region.ts` owns named locations, environmental masks, paths, river shape and future ability metadata. `terrain.ts` builds the shared height mesh. Keep the collision indices, ground sampling diagonal and rendering identical. World units are metres, +Y is up, north is −Z.
- `Valley.tsx` assembles the scene. Use `Shapes` for batched geometry. Solid landmarks belong in the static collision mesh. Check player and camera clearance separately. Keep the wading collider out of camera casts.
- `src/game/environment` drives shader uniforms, ambient effects and weather. `discovery.ts` stores a timestamp per stable location ID. Preserve the browser storage key or migrate its contents.
- Use Zustand for discrete UI changes and mutable simulation objects for high-frequency values. Avoid React state updates per frame. Keep debug helpers behind `import.meta.env.DEV`.

## Performance and verification

- Target 60 FPS on a capable desktop. Keep physics fixed at 60 Hz and movement interpolation frame-rate independent. Reuse materials, instance vegetation, cull tiles, simplify distant trees, bound particles, throttle reflections and dispose GPU resources and listeners on teardown.
- Run `npm ci` on fresh checkouts, `npm run dev` for playtesting, then `npm run build` and `npm run preview`. Inspect the console and actual rendered output. Do not mask warnings with size-limit or logging changes.
- Check walking, jumping, landing, ground drift, boulder and pillar collisions, camera occlusion, water boundaries, the ridge ascent and all six discovery triggers. Repeat a visit after reload. Test daylight, night, fog and rain on different presets. Record viewport, preset and measured sample duration when reporting FPS.
- Keep generated builds, dependencies, temporary test scripts and browser profiles out of Git. Refresh the README gallery when the world changes materially.

## Phase 3 · Models and animation

Phase 3 adds four locally authored GLBs, 45 skeletal clips, the creature registry, preview studio and decorative wildlife. The human uses the existing kinematic controller. Keep player identity, discoveries and HUD state independent of the model. Mastery and future unlock requirements remain configuration only.

- Read [the asset guide](docs/creatures/README.md) before changing a rig. Commit Blender Python recipes in `tools/creatures` alongside regenerated assets in `public/models`. Preserve the original artwork provenance. This repository grants no separate asset license.
- Define species in `src/game/creatures/registry.ts`. Use lowercase IDs, PascalCase GLB actions, lowerCamelCase animation keys and a required Idle. Keep forward along −Z and place the origin at the feet. Record stride in metres per cycle. Keep simulation code separate from registry data.
- Share geometry, materials and clips through `useCreature`. Each instance owns a cloned skeleton and one Animator. Dispose its mixer and skeleton on teardown and leave shared resources in the loader cache. Keep wildlife counts low and cull animation at distance.
- Run `npm run verify:creatures` and inspect `/creatures` with the dev server. Orbit, zoom, scrub, replay, change speed, inspect colliders and interrupt fades. Check contact, joint continuity and independent playback. Verify human locomotion, jumps, camera, wildlife and frame rate in the valley. Never include the studio in the production game.
- The Phase 3 baseline is about 60 FPS in short local Chrome samples at 1440 × 900 High. See the asset guide for method and limitations. Inspect sloped ground manually because the flat-floor checks cannot detect all foot sliding.

## Phase 4 · Shapeshifting

- Read [the transformation guide](docs/shifting/README.md) before changing the registry, player or camera. One player owns one body, one collider, one motor and one orbit. Preload the local GLBs and keep one independent mixer per player rig. Only the active rig should animate and render.
- `transformations/engine.ts` owns the 0.9 s sequence and 1 s cooldown. Validate both at request and midpoint. Use `clearance.ts` for the sole-relative sweep and reversible collider installation. Publish form and energy together after rig preparation. A denial or rollback must leave stats and discoveries intact. Preserve the engine when pausing.
- `poses.ts` maps physical speed to registry gait thresholds and strides. Configure costs, levels, camera, collider and optional gates per species. The level-1 production identity can use Human. Keep the temporary unlock and energy refill behind Vite DEV. Never bypass physical clearance, cooldown or energy for the developer toggle.
- Keep effect materials private to the player. Respect reduced effects, particle presets and optional audio. Preserve the chase sweep, alternate shoulder check and manual zoom ratio across swaps.
- Run `npm test`, `npm run verify:creatures`, the dev game and studio, and the production build. Use Escape to unlock all forms in development and Q or 1–4 to switch. Recheck mid-shift pause, locked and low-energy denials, the cramped arch ledge, slopes and movement. Repeat `tests/browser-stress.mjs` as documented for lifecycle changes. Record resource counts, frame times and measurement conditions.

## Phase 5 · Creature movement and flight

- Read [the movement guide](docs/locomotion/README.md) for controls, exploration sites, measurements and limitations. Keep the four current species and the development unlock. Leave combat, progression, survival balancing and new forms to later phases.
- Use the same fixed-step motor, camera, input listener set, kinematic body and attached collider for every species. The registry selects the ground profile. Put input edges in `GameInput`, motion in `form.ts`, tuning in `tuning.ts` and physical outcome tests in `tests/movement.mjs`. Maintain Rapier support, jump buffering and controlled air steering.
- `flight.ts` owns aerial states, climb, lift, drag, banking, braking and collision response. Sweep the player's shape each tick, including recovery. Validate landing normals, water height, clearance and tree exclusions. Keep the wading fence active for ground travel only. Check that the camera retracts around pillars and recovers after perching.
- Keep WASD, Shift and Space common. Rabbit uses Ctrl or C to crouch. Wolf uses E, R and N for tracking, howl and vision. Eagle uses A/D to bank, S to brake, Ctrl or C to descend, W+C to dive, G to glide, L to land and X to stretch. Update the contextual HUD with binding changes.
- Stamina lives in the player's persistent resources object. Never reset it on a shift. Clear held keys, queued actions, vision and active trails on form activation. Keep cooldowns across changes. Reject airborne swaps before energy debit. Keep the narrow passage physical and check exit clearance before allowing growth in a one-way chamber.
- Use the player-only clip adaptation in `asset.ts` to avoid adding showcase elevation to physics displacement. Preserve the cached artwork and studio clips. Tune feedback through `poses.ts`, `instruments.ts` and the obstruction-aware chase camera. Night vision affects the canvas only.
- The Phase 5 verification includes 32 Node tests, 45 clips, individual Chrome movement samples near 60 FPS at 1440 × 900 High and short gameplay recordings. Run `tests/browser-flight.mjs` as documented, then check the den, both scent trails, canopy collision, sky platforms and repeated landings. Record regressions and retain genuine warnings.

## Phase 5.5A · World masterplan

- Read the [world architecture guide](docs/world/README.md). Preserve the existing Emerald Valley mesh, placement streams, six discovery IDs and save key. Keep anchors in `region.ts`. The playable valley is the `emerald` subregion of `aetheria/heartlands`.
- Add planned geography under `src/game/world/plan/`. Keep stable IDs, reversed shared polygon edges and explicit travel links. Use global metre coordinates and separate signed chunk addresses. The 128 m grid also addresses streamed terrain. The first expansion is live. Larger envelopes remain design targets.
- Keep `/world` behind Vite DEV and derive the atlas from the registry. Run `npm test`, the [atlas browser checks](docs/world/README.md#verification) and a production build. Verify a registry-only change leaves gameplay and discoveries intact.

## Phase 5.5B · Streaming range

- Keep `/stream` and diagnostics behind Vite DEV. Inject a `PlaySurface` into the shared game. Keep Emerald Valley resident through `Emerald.tsx` and keep the test field independent of valley discoveries, water and travel limits.
- In `src/game/world/stream/`, sample global heights with a halo. Keep every perimeter vertex at each LOD, the fine collision diagonal and one owner per plant. Transfer worker buffers and update scene resources outside React. Bound live tiles, pending work and telemetry.
- Protect the full player footprint until Rapier has stepped with all required tiles. Accept cross-tile landing probes only for registered ground. Release collider handles, instances and geometry on eviction. Dispose shared assets on range teardown.
- Follow the [browser checks](docs/world/README.md#verification). Repeat edge crossings, delayed loading, flight, signed world limits and cold returns. Compare resource counts at the same location and include sample durations and percentiles.

## Phase 5.5C · Verdant Basin

- The normal route uses `Emerald.tsx` and shared `stream/Field.tsx`. Keep the six valley IDs, original placement seed and save key. The 136 m core joins four cut tiles at ±72 m via `basin/stitch.ts`. Change rendering, probes and collision together. Preserve both exit lanes.
- Author outer sites, rivers, paths and forest masks in `basin/routes.ts`. Use globally unique IDs. Update graded pads in `field.ts`, exclusions in `populate.ts` and solid geometry in `architecture.ts`. Keep one owning tile per structure and its full footprint inside the physics margin. Recheck dry landing clearance, wading fences and both bridges.
- The registry, discoveries and developer atlas share the site records. Keep the horizon visual only. Use **B** in development to inspect the streaming window. Follow the [verification guide](docs/world/README.md#verification), including `tests/browser-basin.mjs`, alongside the independent range tests. Compare resources after the same return path with work drained.

## Phase 5.5E · Navigation

- Keep the player chart in `world/navigation` separate from the DEV atlas and test field. Reuse terrain masks, playable limits and discovery IDs. Migrate the exploration grid when bounds or resolution change. Keep camera bearing separate from body heading.
- Run `tests/browser-navigation.mjs` using the [world verification guide](docs/world/README.md#verification) for map, minimap, input or persistence changes.

## Phase 6 · Progression

- Configure XP in `game/progression/rewards.ts`. Use `award` with stable event IDs scoped to the reward kind. Derive level and remainder from receipts. Keep trial completions and permanent unlocks separate from level eligibility. The DEV override never grants XP or saves unlocks.
- Keep `primal.progression.v1` and the legacy map timestamps separate. Import old timestamps once, before any developer visits. Preserve the independent exploration grid. Run `npm test` and `tests/browser-progression.mjs` with the [browser setup](docs/world/README.md#verification), `GAME_URL` and `PREVIEW_URL`. Set `XP_GALLERY` to capture the HUD.

## Phase 7A · Adventure quests

- Read the [quest guide](docs/quests/README.md). Define quests in `src/game/quests/catalog.ts` with stable IDs, ordered stages and parallel objectives. Bind actions in `stores/quests.ts`. Keep the introductory route achievable as Human. E reads inscriptions and retains its Wolf scent binding.
- Persist the log and one-time XP receipts together. Keep dev preview isolated and personal waypoints independent of tracked objectives. Run `npm test`, `tests/browser-quests.mjs` and the navigation and progression checks for changes to these systems.

## Phase 7B · Transformation trials

- Keep courses in `game/trials/course.ts` and temporary attempts in `stores/trials.ts`. Sample actual fixed-step movement. Reuse the same body, rig and collider. Never persist a borrowed form, grant XP in developer preview or advance other objectives with trial actions.
- Keep the receipt, trial ID and permanent form in the same save. Preserve lifetime XP when changing the curve. Check the [route budget](docs/quests/README.md#progression-budget) before changing rewards. Run the [fresh-save Chrome test](docs/trials/README.md) without changing the save or using developer relocation.

## Phase 8A · Wildlife

- Keep habitat rules, limits and decisions in `creatures/wildlifeAI.ts`. Use a stable tile ID and seed per candidate. Keep active wildlife separate from the player, quests and saves.
- `Wildlife.tsx` owns the bounded rig pool, simulation distance and static collision queries. Keep B diagnostics in development. Run `npm test` and follow the [wildlife checks](docs/wildlife/README.md) after changing lifecycle or movement.

## Phase 8B · Ecosystem and observations

- Configure observer relationships and activity in `creatures/ecosystem.ts`. Query nearby active agents through spatial buckets. Preserve the territory leash, cooldowns and collision checks.
- Record **O** sightings through `stores/observations.ts` with one wildlife receipt per species. Keep **J → Wildlife** independent of quest selection. Preserve preview, relocation and trial guards. Run `tests/browser-ecosystem.mjs` as described in the [wildlife guide](docs/wildlife/README.md).

## Phase 9A · Player resources

- Keep rates in `game/resources/config.ts`, calculations in `model.ts` and versioned persistence in `save.ts`. Mutate the shared vitals in place. Preserve atomic energy debits, exhaustion across shifts and safe glide at zero stamina.
- Keep borrowed trial resources out of storage. Reuse the existing body and resident checkpoint on defeat. Run the [resource checks](docs/resources/README.md#checks) and fresh-save trial route after tuning movement costs.

## Phase 9B · Environmental adaptation

- Keep resistance, efficiency and diet on registry definitions. Sample existing regional climate and canopy masks in `resources/exposure.ts`. Keep stress on persistent player vitals and simulation overrides behind Vite DEV.
- Follow the [climate checks](docs/resources/README.md#checks) after changing thermal tuning. Preserve the comfortable starting valley, trial isolation and Eagle glide recovery.

## Phase 9C · Food and checkpoints

- Keep food IDs stable and scope nodes to simulated tiles with ready collision. Tune diets in the creature registry and sources in `resources/forage.ts`. Keep harvest deadlines and the checkpoint ID together with saved vitals.
- Preserve E for quests, trials and scent. Y eats, U drinks and K rests. Check ground, occlusion and water classification. Never grant supplies during a trial. Validate the human collider at remote checkpoints and retain the resident fallback. Run the [forage checks](docs/resources/README.md#checks).

## Phase 10 · Transformation wheel and collection

- Keep Q selection in GameInput and pass the confirmed ID to requestForm on release. Preserve direct shortcuts, the running trial guard, live resource ticks and pointer lock. P opens the paused collection.
- Keep slot IDs and preferences separate from progression. Validate assignments against permanent access. Use registry traits and local SVG portraits. Check tests/browser-wheel.mjs and the [shifting guide](docs/shifting/README.md).

## Phase 11A · Core combat

- Keep balance and contact rules in game/combat/model.ts. Use the fixed player step and shared wildlife pool in session.ts. Preserve normal Rapier sweeps, trial isolation, cooldowns across shifts and persistent vitals.
- Rebuild changed clips with the local Blender recipes. Run npm test, npm run verify:creatures and the [combat browser checks](docs/combat/README.md#verification).

## Phase 11B · Hunting

- Use the visible heading and shared contact test for player and wildlife. Sweep relative motion during active lunge and dive windows. Preserve fixed-geometry obstruction checks and sanctuaries.
- Keep yields and recovery times in `resources/hunt.ts`. Save claims, material counts and vitals together. Preserve the stable nest record until respawn even after the last claim. Run both hunting checks in the combat guide.

## Phase 11B.1 · Mouse combat and Eagle focus

- Keep mouse edges on the gameplay canvas and route primary attacks through the keyboard combat path. Maintain menu, wheel and trial isolation.
- Keep target selection and bounded guidance in `combat/focus.ts`. The flight motor owns movement and collision. Only the shared attack window and contact query may award damage. Run the [mouse and focus checks](docs/combat/README.md#verification) after changing these paths.

## Phase 11B.2 · Eagle homing

- Keep pursuit state in `combat/focus.ts` and authoritative movement in `player/flight.ts`. Preserve target identity, physical contact, sanctuary checks, recovery clearance and the one-time lock debit.
- Store stamina as the shared 0–100 gauge. Convert Eagle points only at the resource boundary. Use the [earned-save browser route](docs/combat/README.md#verification) for hunting, with no relocation or unlock overrides.

## WildMorph v0.1.1 Alpha

- Keep every player storage key behind `core/mode.ts` → `profileKey`. Preserve the original Adventure keys. Mode switches reload the page. Gate in-game diagnostics with `testing`, keep standalone developer routes DEV-only and never grant Sandbox XP or trial rewards.
- Save location and vitals together. In `player/resume.ts`, wait for streamed collision readiness, validate form and clearance, and reuse the existing transfer path. Never persist a borrowed trial body. See [alpha checks](docs/alpha.md) for isolated browser verification.
- Keep Vercel Analytics limited to page views without player state or custom identifiers.
