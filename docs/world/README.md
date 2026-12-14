# World architecture · Phase 5.5A

Run `npm run dev` and open **/world** on the Vite URL. Select a coloured region or use the menu to inspect its climate, seed, borders and connections. Toggle names and routes, switch to **World bounds** to see the entire envelope, or click the emerald marker for a [local survey](valley.png). The atlas is a development tool. It neither mounts the player nor writes discoveries.

![Registry-derived world atlas with the Verdant Basin selected](atlas.png)

The green diamond is enlarged for legibility. Only Emerald Valley exists in play. The outline of its 136 m square includes the inaccessible rim. The dashed square around it is the first expansion target. Dashed links show travel intent between anchors, without specifying navigable paths. Coastlines and rivers are planning sketches. The valley survey samples the existing ground triangles on demand, with approximate water edges, trigger radii and a chunk grid.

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
- `model.ts` types geography, biomes, status, access hints, features and connections. `TerrainSource`, `ChunkSource` and `WorldEdit` describe integration boundaries only. No loader runs.
- Author each land group independently with `land.ts`, following `aetheria.ts`. Register it in `geography.ts`. Use stable lowercase IDs and a global centre in metres. Local outline, anchor, label and feature coordinates use 100 m units. They are converted once to global metres. Order polygon vertices clockwise on the map. Match shared edges with reversed endpoints. Store rivers in downhill order.
- `registry.ts` composes these groups. `regionAt` uses polygon membership, stable ID order on borders and ocean fallback within bounds. `adjacent` checks geographic contact. Add a separate bidirectional travel link for an intended trail, pass, sea crossing, channel or air route. A shared edge alone grants no passage. Add subregions and landmarks as they are designed, and keep existing IDs independent of titles and grid size.
- `seedFor` hashes a parent seed, stable key and optional signed cell address. The root seed is 52107. The live valley retains its original independent generation streams. Never use a seed as an entity ID.

## Phase 5.5B implementation plan

1. **Partition technical work.** Use floor division in X and Z and half-open cells. At 128 m, (−0.1, 0) maps to (−1, 0). Emerald Valley crosses four cells despite its small size. The first 2 km square intersects 16 × 16 cells with clipped margins. Keep the existing valley resident as a single authored patch until a seam test can reproduce it. Avoid duplicate colliders where patches meet. Handle its backstop, radial flight limit and horizon explicitly before opening any exit.
2. **Generate deterministically.** Replace eager module-wide arrays with region recipes over a global lattice. Sample elevation, hydrology and biome weights from global coordinates. Reserve authored valleys, landmarks and paths before procedural scatter. Use per-layer seeds for independent features. Generate a neighbour halo for spacing and normals and emit an object only from the cell containing its root. Today, one ordered random stream and global tree spacing tests depend on iteration order.
3. **Keep seams continuous.** Evaluate border heights at identical integer sample addresses, including a one-sample apron for gradients. Match the valley's exact 136/224 m lattice along its perimeter through a dedicated transition strip. Blend outwards without resampling its interior. Keep terrain sampling and collision on the same triangle diagonal. Use nested power-of-two mesh strides, at most one LOD change between neighbours, stitched indices and hysteresis. Visual skirts alone cannot seal collision.
4. **Budget independently.** Start profiling with a coarse render ring of four cells, physics within two and full simulation within one. Pin player support and pending landing surfaces even when off camera. Keep distant rendering cheap with proxies and instance batches. Replace the current global static obstacle meshes and whole-grove scans with cell-local batches. Revisit the 340 m far plane, fog and shadow budget together. Keep global identity and saves in metres and allow a local floating origin for render and physics precision.
5. **Predict flight.** At 30 m/s a full 128 m cell takes 4.27 s to cross, but a player may begin at an edge. Prioritise a swept corridor along velocity plus turn and braking margins. Use measured p95 generation, transfer, upload and collider installation latency plus a safety margin. A 2 s lookahead gives 60 m at maximum speed. Keep a surrounding ring for turns, protect downward casts during dives and limit travel before missing collision rather than dropping the player into unloaded terrain.
6. **Manage jobs and resources.** Workers should produce transferable typed arrays for expensive sampling and scatter. Keep scene changes and Rapier installation on the main thread with bounded queues and a per-frame upload budget. Cancel stale jobs by version, discard obsolete results and evict unpinned cells outside a wider unload ring. Remove bodies and listeners, release buffers, dispose cell-owned geometry and reference-count shared resources. Store sparse versioned edits by stable target ID and world position. Replay after deterministic generation and preserve discoveries separately.
7. **Gate rollout.** Compare adjacent borders in both generation orders and at mixed LOD. Fly across negative coordinates and seams with delayed jobs and rapid reversals. Check landing, shifting, camera sweeps and ground contact. Repeat long routes while recording frame-time percentiles, memory, worker queue depth and live collider counts before expanding the envelope.

## Verification

Run `npm test`, `npm run verify:creatures` and `npm run build`. Start Vite development and preview servers in separate terminals. With local Chrome and the [isolated Playwright setup](../shifting/README.md#repeat-verification), use the actual server URLs in place of the examples below.

```sh
cp tests/browser-world.mjs "$QA/"
GAME_URL=http://127.0.0.1:5173 PREVIEW_URL=http://127.0.0.1:4173 node "$QA/browser-world.mjs"
```

Set `WORLD_GALLERY` to an output directory to capture both atlas views. The browser test checks the region selector, route layer, labels, bounds, local survey and absence of discovery writes or GLB downloads in the atlas. With a preview URL it also verifies that the same path serves the game in production.

The Phase 5.5A run passed 40 Node tests including eight world checks and all 45 clip checks. The production build passed with the existing Vite chunk advisory. The existing Rapier initialization warning remains visible in the game.

Chrome exercised the main game, four forms, airborne denial, terrain and obstacle collisions, camera, wading boundary, ridge route, den, tracking, perch and three repeated flight landings. All six discovery records persisted after reload. Clear dawn, cloudy noon, rainy sunset and fog at night were checked across High, Low, Ultra and High respectively. The four studio selectors and playback controls were exercised.

The existing flight suite measured 60 FPS in short local headless Chrome samples at 1440 × 900 on High. Sprint/jump samples ran 1.25 s per ground form and forest cruise ran 1.62 s, with 95th percentile frame intervals of 16.7–16.8 ms. These figures describe today's resident valley. No streaming throughput, full-continent simulation or large-world frame rate has been measured.

The 108-shift stress run exercised all 12 directed form pairs. It retained one player collider and four rig instances, with four GLB requests. After warmup the graphics counts stayed at 43 programs, 46 geometries and 10 textures. Post-GC JavaScript heap went from 31.92 MB after 12 shifts to 32.93 MB after 108. This bounded run cannot establish long-session memory behaviour.
