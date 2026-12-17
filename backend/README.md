# WildMorph backend · Phase 11.5A

Use [Node 22 LTS](https://nodejs.org/en/about/previous-releases) (22.18+). The backend has its own lockfile. The browser app has no dependency on it.

```sh
cd backend
npm ci
npm test
npm run build
npm run dev
```

Optional overrides live in `.env` (see `.env.example`). Development listens on loopback by default. Check `GET http://127.0.0.1:2567/health`. Two local SDK clients can join `sync_probe` and send `adjust` with exactly `{ delta: 1 }` or `{ delta: -1 }`. The server owns the counter, participant count and tick counter. `TICK_RATE` is 1–60 Hz, default 20. The probe is unauthenticated and disposable. Keep it local.

After building, `npm start` runs the compiled entry point. Only explicit development mode registers matchmaking. Production (default) serves health and the protected account endpoint. See [Supabase configuration](../supabase/README.md). Logs are JSON lines. From the repository root:

```sh
docker build -f backend/Dockerfile -t wildmorph-backend .
docker run --rm -p 127.0.0.1:2567:2567 wildmorph-backend
```

## Approved rules for future implementation

- Private, invitation-only worlds target 10–50 players. Check durable membership on every join, including when the creator is offline. Only the creator changes PvP. Settlements always remain safe.
- World missions and their XP receipts are shared. New members inherit the world total. Combine that total with personal receipts for the current world only. Hunting credit, trials and unlocks belong to the world player.
- Respawn at a checkpoint with resource loss and all XP intact. Freeze on last departure, commit the snapshot before unloading, then restore on authorized return. Retain a failed save for retry.
- Hunting uses (world, encounter, persistent player). Eagle scouting and marking followed by Wolf tracking and combat credit the same participant across form changes and brief reconnects. Each event records the form then in use. Deduplicate server events, credit scouting and marking once each, require measurable progress and cap repeated actions. Settle once atomically with personal receipts, weighted by valid contribution.

[World records](../shared/world.ts), [ledger](../shared/hunting.ts) and [persistence and simulation ports](src/ports.ts) are contracts only. Tracking and payouts belong to Phase 11.6C. World creation, gameplay networking and browser save import remain out of scope. Adventure and Sandbox storage remain local.

API references: [Colyseus 0.18](https://docs.colyseus.io/migrating/0.18), [Schema](https://docs.colyseus.io/state/schema), [Express 5](https://expressjs.com/en/5x/api.html).
