# Primal Ascension contributor guide

## Project and phases

This repository is a desktop browser exploration RPG. Phase 1 established camera-relative movement, fixed-step Rapier physics, the articulated human, the chase camera, the HUD and the original valley. Phase 2 adds Emerald Valley's six locations, paths, ecology, water, clock, weather, ambient life, discovery and future ability landmarks.

Only the human is playable. Keep the shrine inactive, water limited to wading, and animal forms, combat, quests, progression, inventory, AI and networking outside this phase. Discovery records first visits without granting rewards.

## Design

- Keep a clear sightline from the starting trail to the arch and lake. Build distinct silhouettes and give each trail a destination.
- Maintain a stylized, faceted palette and legible silhouettes at night and in fog. Keep decorative motion subtle and camera movement comfortable.
- Use original assets. Document provenance, license and attribution for imported assets. Keep runtime resources local.
- Give generated features a stable seed. Explicitly reserve paths, camps, shrine space, shorelines and future traversal landmarks when scattering props.

## Ownership and conventions

- Use strict TypeScript, React function components, single quotes, no trailing semicolons and readable names. Follow the neighboring files. Keep numerical configuration near the owning system.
- `src/game/core` owns the canvas, input, simulation scheduling and light rig. `src/game/player` owns the form contract, movement and animation. `src/game/camera` owns orbit and collision. Implement future forms through `Form`.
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

Phase 3 adds four locally authored GLBs, 45 skeletal clips, the creature registry, preview studio and decorative wildlife. The human uses the existing kinematic controller. Keep player identity, discoveries and HUD state independent of the model. Species levels, energy, abilities and mastery are configuration only.

- Read [the asset guide](docs/creatures/README.md) before changing a rig. Commit Blender Python recipes in `tools/creatures` alongside regenerated assets in `public/models`. Preserve the original artwork provenance. This repository grants no separate asset license.
- Define species in `src/game/creatures/registry.ts`. Use lowercase IDs, PascalCase GLB actions, lowerCamelCase animation keys and a required Idle. Keep forward along −Z and place the origin at the feet. Record stride in metres per cycle. New playable controllers will implement `Form` separately from the registry.
- Share geometry, materials and clips through `useCreature`. Each instance owns a cloned skeleton and one Animator. Dispose its mixer and skeleton on teardown and leave shared resources in the loader cache. Keep wildlife counts low and cull animation at distance.
- Run `npm run verify:creatures` and inspect `/creatures` with the dev server. Orbit, zoom, scrub, replay, change speed, inspect colliders and interrupt fades. Check contact, joint continuity and independent playback. Verify human locomotion, jumps, camera, wildlife and frame rate in the valley. Never include the studio in the production game.
- The Phase 3 baseline is about 60 FPS in short local Chrome samples at 1440 × 900 High. See the asset guide for method and limitations. Inspect sloped ground manually because the flat-floor checks cannot detect all foot sliding.
