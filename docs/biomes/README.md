# WildMorph · Natural environments

Gameplay from Chrome on High at 1440 × 900. Each row shows the same area from two separate routes. Sandbox provided the starting positions. The HUD was hidden and time held at 09:30.

| Area and ground start X/Z (m) | Human | Eagle |
| --- | --- | --- |
| Verdant Basin · 48 / 188 | ![Meadow trail to the waystones](meadow.jpg) | ![Crossing above the grasslands](meadow-air.jpg) |
| Rainwood · −1500 / 530 | ![Root-flared trees along the forest road](rainwood.jpg) | ![Rainwood canopy](rainwood-air.jpg) |
| Mountains · 685 / −660 | ![Approach through the firs](peaks.jpg) | ![Slate ridge below the spire](peaks-air.jpg) |
| Silverfen · 1450 / 413 | ![Reeds and cypress at the outlet](fen.jpg) | ![Cypress and lily beds](fen-air.jpg) |
| Sunlit Strand · −144 / 1601 | ![Chalk outcrops on the beach](coast.jpg) | ![Shallows near Tidewatch](coast-air.jpg) |

## Asset pipeline

The [original Blender recipe](../../tools/environment/biomes.py) uses the shared Greenward mesh and atlas helpers. Run `python tools/environment/biomes.py` at the repository root with Blender's bpy 4.5.17 and Pillow in an isolated Python environment. The recipe resets its Blender scene. The 1,660,628-byte [local GLB](../../public/environment/biomes.glb) contains 23 meshes with a shared 1024² atlas. Five trees each have three detail levels. Chalk, slate, lichen stone, deadwood, lilies, rushes, marram and heather complete the kit. Nearby woods also use Greenward models.

The terrain worker keeps the original canopy seeds and samples new layers against the same ground diagonal and water levels. Existing channels and elevations stay in place. Shared instance batches follow the loaded tiles. Grass thins from 42 to 64 m and tree proxies end at 360 m. The northern horizon samples relief at 8 m within the inner grid. Rocks, logs and chalk use their render triangles for collision. Tree trunks and crowns retain coarse gameplay hulls. Fine roots and understory remain decorative.

## Continuous movement

Headless Chrome on the Vite development server. Each sample covers ten seconds after 0.7 s of acceleration with Shift + W, adding C for the dive. Frame intervals use requestAnimationFrame. Triangle counts are renderer samples. Worker p95 uses the streaming window including initial loads. Generated and evicted tiles are deltas during movement.

| Route | Horizontal m | FPS | Frame p50 / p95 / p99 ms | Mean / peak triangles (k) | Generated / evicted | Worker p95 ms |
| --- | ---: | ---: | --- | --- | --- | ---: |
| Meadow sprint | 66 | 60.0 | 16.7 / 18.4 / 19.0 | 1248 / 1313 | 3 / 1 | 16.7 |
| Rainwood flight | 198 | 60.0 | 16.7 / 18.4 / 19.6 | 743 / 816 | 4 / 8 | 18.4 |
| Mountain flight | 198 | 60.0 | 16.7 / 18.0 / 20.1 | 510 / 539 | 0 / 12 | 19.3 |
| Silverfen flight | 198 | 60.0 | 16.7 / 18.6 / 20.5 | 979 / 1048 | 0 / 8 | 19.5 |
| Strand flight | 198 | 60.0 | 16.7 / 18.3 / 19.8 | 383 / 433 | 1 / 1 | 15.7 |
| Rainwood dive | 259 | 60.0 | 16.7 / 18.3 / 22.3 | 479 / 859 | 8 / 11 | 21.5 |

No collision-readiness holds occurred during sampling. The dive descended 140 m. These short routes cover different views from the prior Greenward benchmark, so its 2.40M triangle figure is not a matched baseline. Detailed vegetation transitions can be visible from above. Other hardware, weather and long sessions remain unmeasured.

Run `node --experimental-strip-types --test tests/stream.mjs` for deterministic placement, trail clearance, water, terrain seams and lifecycle checks.
