# Emerald Valley · Phase 11C.0A

The clearing and Ancient Forest use original curved limb meshes, root flares, cutout leaf sprays, layered grass and petalled flowers. Fallen leaves collect near trunks and shale clusters around existing rocks. The 136 m resident terrain and its stitched edges keep their original coordinates. Local daylight grading fades out at 90 m from the origin. Outer streamed vegetation retains its existing assets.

| View | Before | After |
| --- | --- | --- |
| Clearing | ![Clearing before](before-ground.jpg) | ![Clearing after](after-ground.jpg) |
| Ancient Forest | ![Forest before](before-forest.jpg) | ![Forest after](after-forest.jpg) |
| Eagle | ![Overhead before](before-eagle.jpg) | ![Overhead after](after-eagle.jpg) |

## Chrome comparison

Headless Chrome, Vite development server, High, 1440 × 900, clear at 09:30. Each view warmed up for 3 seconds before a 5-second animation-frame sample. HUD hidden. The capture harness held the airborne Eagle still in both runs. Wind, wildlife and wing phase vary. These short samples measure stationary rendering, not travel or low-end GPU performance.

| Player X/Z, yaw/pitch in radians | FPS before → after | p95 ms before → after | Draw calls | Triangles |
| --- | --- | --- | --- | --- |
| Clearing 0/14, 0/0.09 | 60.2 → 60.0 | 19.8 → 19.2 | 115 → 116 | 1.74M → 1.95M |
| Forest −21/7, 1.4/0.1 | 60.1 → 60.1 | 18.2 → 18.5 | 95 → 96 | 1.69M → 1.84M |
| Eagle 0/38 at Y 27.986, 0/0.55 | 60.1 → 60.1 | 19.7 → 19.8 | 94 → 95 | 1.72M → 1.80M |

The two seeded textures (512² foliage/bark and 256² mineral grain) occupy about 1.67 MiB together as RGBA8 with mipmaps. No new model or texture downloads. Uncompressed build files including models grew from 7,403,786 to 7,412,517 bytes. Meshes reuse existing instancing and near/far batches. The original simplified collision volumes still approximate foliage and exclude decorative details.
