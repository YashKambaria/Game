# Greenward · Blender environment kit

## Blender previews

Cycles renders of the exported GLBs re-imported into Blender 4.5.17.

![Elder, cedar, copper, fallen tree, ferns and flowers](woodland.jpg)
![Mossy gate, fractured pillars, outcrops and nurse log](gateway.jpg)
![Tower cladding below the existing landing platform](tower.jpg)

## In-game comparison

Chrome on High at 1440 × 900. Clear skies at 09:30, HUD hidden. Both runs used the same player anchors and chase-camera settings in Sandbox. Wildlife and wind can vary.

| X/Z, yaw/pitch in radians | 307545f | Blender kit |
| --- | --- | --- |
| Forest −21/7, 1.4/0.1 | ![Forest before](before-forest.jpg) | ![Forest after](after-forest.jpg) |
| Trail −15/9, 1.35/0.02 | ![Trail before](before-grove.jpg) | ![Trail after](after-grove.jpg) |
| Ruins −8/−3, 0/−0.1 | ![Ruin before](before-ruin.jpg) | ![Ruin after](after-ruin.jpg) |

## Moving samples

Headless Chrome, Vite dev server, five seconds holding W on each route. Player placement used Sandbox. Frame times use requestAnimationFrame intervals.

| Route | FPS before → after | p95 ms before → after |
| --- | --- | --- |
| Human west from trail anchor, 14.8 m | 60.1 → 60.1 | 18.2 → 17.3 |
| Eagle north at X −17, Y 22, Z 38 to −37, 74.6 m | 60.1 → 60.1 | 19.6 → 17.6 |

The ground endpoint rose from 101 to 112 draw calls and 1.89M to 2.40M triangles. Short samples near the display refresh limit cannot predict slower GPU performance. No browser errors appeared. Rock, gate and site collision position buffers matched 307545f by SHA-256. The old hulls approximate the new silhouettes. Fine roots, moss and leaves have no individual colliders. A single production build passed with the existing engine and physics size warning.

## Rebuild

Run from the repository root in a dedicated Python 3.11 environment. The recipes reset their own Blender scene.

```sh
python -m pip install bpy==4.5.17 Pillow==13.0.0
python tools/environment/build.py
python tools/environment/preview.py
```

Original project artwork generated offline with Blender Python and seeded texture painting. No external artwork or separate asset license. The game consumes two self-contained files in `public/environment`. The 3,189,224-byte woods.glb contains three trees, two outcrops, two logs and three ground plants. The 2,147,632-byte sanctum.glb contains the arch, two broken pillar variants and tower cladding. Each uses an embedded 1536² cutout atlas and vertex pigments.

Greenward.tsx reuses seeded transforms around the forest and ruins. Grove.tsx selects instanced kit trees within the graphics preset range and keeps inexpensive distant crowns. Detail batches cull at distance. Both files stay cached with resident Emerald Valley. Outer chunk streaming, progression and saves are unchanged.
