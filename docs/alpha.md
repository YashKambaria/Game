# WildMorph v0.1.1 Alpha

## Vercel Git deployment

Import `YashKambaria/Game` with the repository root (`.`) as the project root. Set the production branch to `alpha-v0.1` and select Node.js 24.x in the project settings. Keep this branch stable between approved releases.

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | `dist` |
| Environment variables | None |
| Site base | `/` |

[vercel.json](../vercel.json) configures the build and [Vite SPA fallback](https://vercel.com/docs/frameworks/frontend/vite). Static files take precedence over the rewrite to `/index.html`. Serve from the domain root. No backend, external asset host or separate WASM upload is required. Production serves the game at developer URLs. The studio, atlas and stream lab remain development-only. In production, only Sandbox enables in-game testing controls and diagnostics.

## Saves and modes

Adventure uses the original browser keys. A versioned location inside `primal.resources.v1` saves the active form, feet position, facing, camera yaw and pitch, and airborne flag alongside vitals. Saves occur every ten gameplay seconds and on events including pause, visibility changes, rest, form changes and combat. Reload waits for streamed collision readiness. An airborne Eagle restarts in powered flight (or exhausted glide) without restoring attack momentum. Unsafe positions, unfinished attacks, borrowed trials and old saves without a location use the active camp as Human, with the clearing as a final fallback. A normal restore does not refill resources.

Escape → **Enter Sandbox Mode** reloads into a separate `sandbox.` namespace. All forms, Reset energy, weather, clock, climate, F (FPS) and B (streaming diagnostics) are available. XP and trial rewards are disabled. **Return to Adventure Mode** reloads the original profile. The selected mode is tab-scoped. Both profiles persist locally. Avoid playing the same profile in multiple tabs simultaneously.

## Analytics

The HTTPS production app mounts `@vercel/analytics/react` for aggregate visitor and page-view counts. It strips query strings and fragments from page URLs. There are no custom gameplay events, player IDs or save uploads. Enable Web Analytics for the Vercel project and check its Analytics tab after visiting the deployed domain. Blockers may prevent reporting. A mode switch reloads the page and can count as another page view.

## Alpha checks and limits

The local production build produced 17 files totaling 7,403,786 bytes. The largest file was the physics bundle at 2,334,790 bytes, including Rapier WASM. Four GLBs total 3,611,560 bytes. Materials and generated textures require no separate image downloads. The tracked source tree is about 30 MB. [Vercel's upload limits](https://vercel.com/docs/limits) of 100 MB on Hobby and 1 GB on Pro apply to CLI source uploads. This release uses Git deployment.

Run `node --experimental-strip-types --test tests/location.mjs` for schema and migration checks. With `npm run preview` running, copy `tests/browser-resume.mjs` to a temporary directory with playwright-core and run it with Node and Chrome. Set GAME_URL if the local preview differs from http://127.0.0.1:4173. The test uses isolated profiles and verifies remote restoration, save cadence, airborne Eagle reload, mode isolation and unsafe-position fallback.

Desktop keyboard, mouse and WebGL 2 are required. Large physics and rendering bundles still trigger Vite's size warning and can slow cold starts. Browser saves remain local to each origin and browser profile. Localhost, preview URLs and the public domain have separate saves. Keep the same public domain for updates. Clearing site data removes progress.
