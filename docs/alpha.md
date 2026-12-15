# WildMorph v0.1 Alpha

## Vercel Git deployment

Import `YashKambaria/Game` with the repository root (`.`) as the project root. Set the production branch to `codex/alpha-v0.1` and select Node.js 24.x in the project settings. Keep this branch stable between approved releases.

| Setting | Value |
| --- | --- |
| Framework preset | Vite |
| Install | `npm ci` |
| Build | `npm run build` |
| Output | `dist` |
| Environment variables | None |
| Site base | `/` |

[vercel.json](../vercel.json) configures the build and [Vite SPA fallback](https://vercel.com/docs/frameworks/frontend/vite). Static files take precedence over the rewrite to `/index.html`. Serve from the domain root. No backend, external asset host or separate WASM upload is required. Production serves the game at developer URLs. Vite removes the studio, atlas, stream lab, unlock controls and diagnostic hooks.

## Alpha checks and limits

The local production build produced 15 files totaling 7,389,684 bytes. The largest file was the physics bundle at 2,334,790 bytes, including Rapier WASM. Four GLBs total 3,611,560 bytes. Materials and generated textures require no separate image downloads. The tracked source tree is about 30 MB. [Vercel's upload limits](https://vercel.com/docs/limits) of 100 MB on Hobby and 1 GB on Pro apply to CLI source uploads. This release uses Git deployment.

For a local smoke check run `npm run build` then `npm run preview`. Chrome loaded all models, initialized WASM, uploaded WebGL textures and received terrain, horizon and relief worker messages. Root and nested paths worked, developer controls were absent and the local progression record survived navigation. Repeat the smoke check on the public domain after deployment.

Desktop keyboard, mouse and WebGL 2 are required. Large physics and rendering bundles still trigger Vite's size warning and can slow cold starts. Browser saves remain local to each origin and browser profile. Localhost, preview URLs and the public domain have separate saves. Keep the same public domain for updates. Clearing site data removes progress.
