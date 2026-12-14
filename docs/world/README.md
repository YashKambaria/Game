# World architecture · Phases 5.5A–B

Run `npm run dev` and open **/world** on the Vite URL. Select a coloured region or use the menu to inspect its climate, seed, borders and connections. Toggle names and routes, switch to **World bounds** to see the entire envelope, or click the emerald marker for a [local survey](valley.png). The atlas is a development tool. It neither mounts the player nor writes discoveries.

![Registry-derived world atlas with the Verdant Basin selected](atlas.png)

The green diamond is enlarged for legibility. Emerald Valley remains the only authored playable area. The outline of its 136 m square includes the inaccessible rim. The dashed square around it is the first expansion target. Dashed links show travel intent between anchors, without specifying navigable paths. Coastlines and rivers are planning sketches. The valley survey samples the existing ground triangles on demand, with approximate water edges, trigger radii and a chunk grid.

## Measured baseline

The Phase 5 source at `251ff79` and the two README-only commits through `b19e378` use the same valley. Measurements below distinguish generated terrain, movement restrictions and the camera frustum.

| System | Current values and implementation |
| --- | --- |
| Coordinates | Metres, +X east, +Y up, −Z north. The origin is inside the valley. Spawn X/Z is (0, 14). |
| Terrain | X and Z each run from −68 to 68. The **136 × 136 m** square has 224 × 224 cells at 0.607143 m spacing, 225 × 225 vertices and 100,352 triangles. Generated vertex Y ranges from −4.090 to 23.480 m. |
| Generation | `terrain.ts` combines radial ridges, Gaussian hills, sinusoidal detail, shoreline masks and a river channel with a sculpted ridge approach and campsite shelf. Vertex colours respond to paths, slope, forest and water. Ground queries interpolate across the exact diagonal shared by rendering and the Rapier trimesh. |
| Ground limits | An 80-sided barrier at radius 63 m runs from Y −2 to 40. Cliffs and water further limit travel. A 128-segment shoreline fence follows the lake bed at 0.47 m depth. Ground movement sees the fence, camera and aerial casts exclude it. |
| Rendering | Camera near/far planes are 0.055/340 m. Distant mountain scenery has no traversable terrain. Full tree detail switches at 34/49/70 m on Low/High/Ultra. Grass density tapers out by that range plus 9 m. |
| Vegetation | `flora.ts` uses authored trees, seeded sampling (781), forest weights, spacing, slope, water, path exclusions and final pruning. After filtering there are 236 trees in four groups (90, 94, 39, 13), 383 bushes, 728 blooms and 23,708 grass instances in 16 tiles before quality scaling. Grove repartitions near/far instances after 2 m camera movement. |
| Ground speeds | Human 3.15/6.8, Rabbit 5/10, Wolf 6/14 m/s normal/sprint. Eagle walks at 1.17 m/s with ground sprint disabled. These are controller targets. |
| Air limits | Eagle cruises at 12, advances at 15, boosts to 20 and dives up to 30 m/s total. Minimum glide target 7 m/s. Steering biases inward past 52 m on outbound headings. Hard radius 62 m, absolute ceiling Y 36 m. |

The terrain and vegetation audit bundled the live modules with the project's esbuild and counted the exported arrays. SHA-256 over the raw vertex and triangle buffers followed by JSON of `[grove,bushes,grassTiles,blooms]` matched before and after the shared anchor extraction, `5de4bde0f6c60d6cf3af3a7e4c73831a17719ed5feba88022f1b8f59013d680a`. This compares geometry and placement, not every pixel.

### Emerald Valley survey

| Discovery ID | X, Z (m) | Radius (m) | Related anchors (X, Z) |
| --- | --- | ---: | --- |
| clearing | 0, 14 | 6.6 | Campfire (2.72, 13.04) |
| forest | −29, 6 | 12 | Burrow (−32, 2), thicket (−36, 12) |
| lake | 17, −7 | 16.6 | Water centre (17, −10), Y −0.65. Grotto (22, −17) |
| falls | 14, −26 | 9.5 | Seal (9, −26.36) |
| ruins | −8, −15 | 7.8 | Arch (−8, −13), shrine (−8, −18), Sunspire (−8, −24) |
| ridge | 40, 11 | 8 | Ledge (35, 3), roost (45, 3) |

Keep `primal.emerald.discoveries.v1` and the six IDs. Registry entries consume the original triggers, opportunity IDs and common survey anchors in `region.ts`. An existing landmark can have a future ability hint. For example, a physical seal exists even though strength is unavailable. Only discovery circles participate in the current discovery system.

## Geography and ownership

`src/game/world/plan` is a metadata layer. The starting hierarchy is **primal → aetheria → heartlands (Verdant Basin) → emerald → clearing**. Regions awaiting detailed design can have no subregions yet. The Endless Ocean occupies a continent-level slot of kind `ocean`, with the Pelagic Waters region and a planned Twilight Rift subregion. Its envelope fills gaps between the land polygons. The floating islands are a 2D footprint for now.

| Territory | Centre X, Z (km) | Geography and transitions |
| --- | --- | --- |
| Aetheria | −1, −1 | Moist westerlies feed Rainwood and the Cloudbreak headwaters. Alder Run drains the west. Silverflow crosses gentler basin grasslands into Silverfen and the eastern sea. Beach and salt marsh meet along the southern strand. Preserve the enclosed valley catchment inside the basin. |
| Solara | −10.3, −5.9 | High northern latitudes and altitude sustain Frostmarch. The Pale Divide separates ice and scree from the warmer, drier leeward canyons. Seasonal Sunwash drains west. Gravel fans grade into southern dunes. Basalt foothills rise to the volcanic east coast. |
| Mythoria | 8.6, −3.4 | Dragonspine shelters legendary territories. Glasswater feeds humid Veilwood and the lower terraces of the Opaline Cities. Aerial routes bridge the gap to the cooler floating islands. |
| Shattered Isles | 0.4, 7.5 | Warm southern ocean currents and orographic rain support jungle on the high island. Short rivers reach sheltered lagoons. Reefs, sand bars and low atolls surround shallow channels. |
| Endless Ocean | Full envelope | Coastal shelves deepen into open sea and trenches. Future diving access depends on depth and ability. The registry's ocean anchor marks a survey site. |

North is provisionally colder and the far south approaches the tropical belt. These are compressed fantasy climate bands. Elevation intervals in metres, reference temperatures in °C and relative moisture from 0 to 1 are design inputs. They do not drive today's weather. For future blending use continuous latitude, lapse rate, windward rainfall, distance to water and slope. Blend vegetation and soil through foothills, riparian corridors and tidal margins. Reserve sharp boundaries for actual cliffs and coasts.

### Editing the plan

- `coordinates.ts` holds independent target widths of 30,000 m worldwide, 8,000 m per land group, 2,000 m around the origin for the first expansion and 128 m per technical cell. Bounds are [west, north, east, south]. Adjusting an envelope does not rescale landmarks or author terrain.
- `model.ts` types geography, biomes, status, access hints, features and connections. `ChunkSource` separates worker dispatch and main-thread attachment. `TerrainSource` and `WorldEdit` reserve future biome and edit contracts.
- Author each land group independently with `land.ts`, following `aetheria.ts`. Register it in `geography.ts`. Use stable lowercase IDs and a global centre in metres. Local outline, anchor, label and feature coordinates use 100 m units. They are converted once to global metres. Order polygon vertices clockwise on the map. Match shared edges with reversed endpoints. Store rivers in downhill order.
- `registry.ts` composes these groups. `regionAt` uses polygon membership, stable ID order on borders and ocean fallback within bounds. `adjacent` checks geographic contact. Add a separate bidirectional travel link for an intended trail, pass, sea crossing, channel or air route. A shared edge alone grants no passage. Add subregions and landmarks as they are designed, and keep existing IDs independent of titles and grid size.
- `seedFor` hashes a parent seed, stable key and optional signed cell address. The root seed is 52107. The live valley retains its original independent generation streams. Never use a seed as an entity ID.

## Streaming range

Launch the development game at `/stream`. Press Escape, enable **Unlock all forms (dev)**, resume and use **1–4**. The usual movement and camera controls apply. **B** toggles the gold grid. Fly north from spawn to follow X = 0 along a shared edge. The signed axes have a clear corridor for repeatable runs.

| [Ground view](range.jpg) | [Flight with boundaries](flight-grid.jpg) |
| --- | --- |
| ![Human in the sample pine hills](range.jpg) | ![Eagle at altitude with streaming diagnostics and chunk grid](flight-grid.jpg) |

`StreamLab.tsx` takes the world seed, chunk width and default envelope from the plan. Use `/stream?half=1000&ceiling=125`. The square half-width accepts 256–15,000 m. The flight ceiling accepts absolute Y values of 55–200 m. The default square intersects 16 × 16 cells. A fixed perimeter sits 3 m inside the requested limits so the support check fits. Short triangular faces avoid the precision loss of kilometre-long convex wall shapes. Cells at the margins render in full.

### Ownership and data flow

- **World adapter.** Both routes mount the same Game, Player, Rapier motor, camera and form engine. The injected `PlaySurface` supplies ground, water, flight rules and optional restrictions, visits and support checks. The resident `Emerald.tsx` adapter owns the original Valley, creatures, discoveries and den rules. The isolated sample uses rolling pine hills with no water or discovery writes. The production entry excludes the range and worker.
- **Coordinates.** `plan/coordinates.ts` uses floor division and half-open cells. X/Z (−0.1, 0) belongs to `-1,0`. Mesh vertices stay local to a translated cell. In Float32, adjacent values at ±15,000 m are 0.9765625 mm apart, below the 14 mm player skin. The envelope tests include real movement near both X limits. Keep global metres for now and revisit rebasing for larger distances or finer interactions.
- **Generation.** `generate.ts` samples a continuous global height field on a 64 × 64 grid of quads per tile. A one-sample halo gives matching central-difference normals and surface colours. The ground probe and fine collision mesh use the same rounded vertices and diagonal. Separate per-cell seed streams place pines and grass, with half-open root ownership, a tree inset and a seeded order for thinning. The module worker transfers five typed buffers per result.
- **Detail.** Shared index patterns with strides 1, 2 and 4 draw 8,192, 2,424 or 824 terrain triangles. Coarse boundary cells fan out to every fine edge vertex, including corners. Neighbours can switch independently. Distance thresholds of 100 and 190 m have 12 m hysteresis. Physics demand forces full detail. Instanced pines simplify and thin to 70% and 35%. Nearby grass uses preset density and only simulated cells advance sway. Three.js culls the batches.
- **Scheduling.** `scheduler.ts` tracks queued → generating → prepared → resident → retiring. A fresh priority window replaces obsolete demand after 4 m of travel or a velocity change above 3 m/s. The nearest 64 requested cells bound the working set. One outstanding ticket and one result slot limit worker backpressure. Late replies cannot reattach retired cells. The main thread attaches at most one cell and activates at most one cell's physics per frame.
- **Radii.** Measure from the player to the nearest point of a tile. Render within 307.2 m, activate physics within 102.4 m and simulate within 48.64 m. Retain a 15.36 m band to limit churn. Include the predicted position for rendering and physics using two seconds of filtered velocity capped at 30 m/s. This adds up to 60 m in front without sacrificing rear coverage. Configure ratios and lookahead in `StreamLab.tsx`.
- **Safety.** Rapier steps at 60 Hz. The motor holds its pose until every cell within ±2 m on both axes has stepped with its ground and forest colliders. This covers corners, collider radius and up to 0.5 m travel in a tick. Two landing probes may hit different handles only when both belong to the live ground set. Trees and walls stay excluded. Removing terrain also unregisters its handle.
- **Lifetime.** Eviction detaches the scene group and disposes private geometry, instance buffers, grid and colliders. The range shares materials and plant geometry until teardown, then terminates the worker and removes listeners. No inactive terrain cache survives eviction. A worker error is displayed and the safety gate stays closed where support is missing. Reload to restart the worker.

### Diagnostics

The panel refreshes at 5 Hz. In its 7 × 7 window, blue means resident, green means queryable collision, gold means simulated and white marks the player. Active includes queued and in-flight requests. Draw and triangle counts include resident meshes before frustum culling. Three counts show fine, medium and coarse tiles. Tile MiB counts CPU payload arrays. Browser heap, when exposed, excludes GPU allocations.

In the development console, `window.streaming()` reports current demand, holds, evictions, LOD counts and rolling samples (up to 240 per metric). Times are milliseconds. Generation is worker computation. Round trip adds dispatch and transfer. Uploads measure main-thread attachment/update work on installation frames, including Rapier, excluding GPU completion. The frame window excludes paused updates.

### Integration limits

The sample tests streaming independently of Emerald Valley. Before joining them, stitch the valley's 136/224 m perimeter to the outer lattice without resampling its interior. Resolve the backstop, water, flight radius, horizon and scatter exclusions together. The sample uses discrete LOD changes and simple vegetation simulation. Sparse edits, full regional recipes, persistent simulation and an authored transition into the valley remain future work.

## Verification

Run `npm test`, `npm run verify:creatures` and `npm run build`. Start Vite development and preview servers in separate terminals. With local Chrome and the [isolated Playwright setup](../shifting/README.md#repeat-verification), use the actual server URLs in place of the examples below.

```sh
cp tests/browser-world.mjs tests/browser-stream.mjs "$QA/"
GAME_URL=http://127.0.0.1:5173 PREVIEW_URL=http://127.0.0.1:4173 node "$QA/browser-stream.mjs"
GAME_URL=http://127.0.0.1:5173 PREVIEW_URL=http://127.0.0.1:4173 node "$QA/browser-world.mjs"
```

Set `STREAM_GALLERY` to a directory for the range screenshots. Set `WORLD_GALLERY` to an output directory to capture both atlas views. The browser test checks the region selector, route layer, labels, bounds, local survey and absence of discovery writes or GLB downloads in the atlas. With a preview URL it also verifies that the same path serves the game in production.

### Phase 5.5B results

All 49 Node tests passed, including nine new checks for determinism, signed sampling, scatter ownership, mixed LOD topology, interpolation, precision, predictive coverage, late results, collision readiness and bounded retirement. All 45 clips passed verification. The production build passed. Chrome loaded the production game on the test URL without diagnostics. The existing Vite size advisory and Rapier initialization warning remain.

The streaming test ran in local headless Chrome at 1440 × 900 on High. Times below use animation-frame timestamps during real input after initial loading. All intervals are in milliseconds.

| Sample | Seconds | FPS | p50 | p95 | p99 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Human sprint and jump | 1.90 | 60 | 16.7 | 16.7 | 16.8 |
| Rabbit sprint and jump | 1.83 | 60 | 16.7 | 16.7 | 16.8 |
| Wolf sprint and leap | 1.95 | 60 | 16.7 | 16.7 | 16.8 |
| Eagle takeoff and ascent | 17.50 | 60 | 16.7 | 16.7 | 16.8 |
| Dive across two edges | 5.62 | 60 | 16.7 | 16.8 | 16.8 |

- Chrome crossed the origin on foot, reversed direction at sprint speed and recorded airborne crossings followed by landing clips for all three jumping forms. The eagle flew from Z = 0 to −390.5 m, peaking at 29.53 m/s in the dive. No additional support waits occurred between takeoff and landing. A separate 600 ms worker delay at an unloaded corner held the player stationary until collision was ready.
- Through touchdown, 62 generation samples gave **3.7/7.9 ms** worker p50/p95 and **4.0/11.4 ms** dispatch-to-receipt p50/p95. The longest round trip was 59.7 ms. Main-thread installation frames measured 0.1/7.2 ms p50/p95 over 81 samples. At landing, 32 resident tiles included six physics and four simulated tiles, with 86,576 terrain triangles. The on-screen timer uses render-loop deltas and includes startup. The initial screenshot shows 57 FPS and 33.2 ms p95 during warmup.
- After flight, three passes through 15 remote sites used the developer relocation helper to force cold loads. At the third return, 1,238 chunks had attached and 1,206 had retired. Each return retained 32 tiles (6.89 MiB of arrays), four physics tiles, four simulated tiles, ten colliders including one player, 38 geometries, 13 programs and five textures. Post-GC JS heap measured 19.68, 19.76 and 19.79 MiB. These bounded samples cannot rule out long-session GPU or WASM leaks.
- With the 30 km envelope selected, a human sprint stopped at X −14,996.67 and +14,996.69 m. The 55 m ceiling override held. At X = 0, all 85 sampled landing probes over an unobstructed seam reported clear ground after recognising adjacent ground handles. The full envelope was never resident.
- Emerald Valley reproduced the terrain and placement digest below the baseline table. Its flight suite measured 60 FPS, p95 16.7–16.8 ms on 1.25 s ground samples and 16.8 ms over 1.62 s of forest cruise. The 108-shift run covered all 12 form pairs, retained one player collider and fetched four GLBs. Discovery persistence, weather, camera, ridge, wading, den, perch, studio and atlas checks were repeated.

### Phase 5.5A baseline

The Phase 5.5A run passed 40 Node tests including eight world checks and all 45 clip checks. The production build passed with the existing Vite chunk advisory. The existing Rapier initialization warning remains visible in the game.

Chrome exercised the main game, four forms, airborne denial, terrain and obstacle collisions, camera, wading boundary, ridge route, den, tracking, perch and three repeated flight landings. All six discovery records persisted after reload. Clear dawn, cloudy noon, rainy sunset and fog at night were checked across High, Low, Ultra and High respectively. The four studio selectors and playback controls were exercised.

The existing flight suite measured 60 FPS in short local headless Chrome samples at 1440 × 900 on High. Sprint/jump samples ran 1.25 s per ground form and forest cruise ran 1.62 s, with 95th percentile frame intervals of 16.7–16.8 ms. These figures describe the resident valley.

The 108-shift stress run exercised all 12 directed form pairs. It retained one player collider and four rig instances, with four GLB requests. After warmup the graphics counts stayed at 43 programs, 46 geometries and 10 textures. Post-GC JavaScript heap went from 31.92 MB after 12 shifts to 32.93 MB after 108. This bounded run cannot establish long-session memory behaviour.
