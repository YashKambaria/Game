# WildMorph accounts

1. Use your Supabase project. Apply [the profile migration](migrations/20261217000100_account_profiles.sql) through the SQL editor or your linked CLI migration workflow. It backfills existing accounts. Keep RLS enabled, email confirmation on, anonymous sign-ins off and the default authenticated audience. Expose public.profiles through the Data API.
2. Copy the root .env.example to .env.local and backend/.env.example to backend/.env. Fill both pairs with the same project URL (origin only) and **publishable** key from Supabase. Restart both services. Vite embeds its two public values at build time. Never put a secret key, service role token, JWT signing key or Google secret in Vite. The backend verifies user tokens with the publishable key and needs no privileged database access.
3. In Auth → URL Configuration, set the site URL and allow the exact account return URLs, e.g. `http://127.0.0.1:5176/account` for local Vite and `https://your-domain/account` for your site. Enable Email. Open confirmation links in the original browser for PKCE.
4. For [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google), configure the consent screen and a Web OAuth client. Add your app origin and the exact authorized redirect URI shown under Supabase Auth → Providers → Google (normally `https://<project-ref>.supabase.co/auth/v1/callback`). Enable Google there and enter its client ID and secret there only. Add test users if Google is in testing mode.

Open **Esc → WildMorph account** or `/account`. The account page uses Supabase directly. Auth sessions are browser-local and separate from game saves. Profile avatars are built-in portraits. The backend verifies access tokens on `GET /api/account` via the Authorization Bearer header. Missing configuration returns 503. Invalid credentials return 401. The room hook accepts only the transport token. The disposable development probe remains independent. Sign-out revokes this browser's refresh session. Already-issued JWTs can remain valid until expiry.

## Focused checks

In backend with Node 22.18+, run `node --test test/auth.test.ts`. For integration, use a disposable local Supabase CLI stack with this migration applied, email confirmation off for testing only and URL on 127.0.0.1. Export SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for that stack and run `WM_LOCAL_AUTH=1 node --test test/auth.test.ts`. This creates two local users. Discard the test stack afterwards.

## Username availability upgrade

For existing projects with profiles, run only [20261217000200_username_availability.sql](migrations/20261217000200_username_availability.sql) once in the Supabase SQL Editor. New projects apply both migrations in timestamp order. Leave wildmorph_private outside the exposed Data API schemas. No profile data changes. The original unique index handles concurrent claims. Until the new function is installed, changed names cannot be saved.

Check the authenticated flow in /account. New accounts start with a generated name. Try an invalid name, a name belonging to another account, then a new one. The original spelling and case-only edits are allowed. For local UI tests, serve the frontend on 127.0.0.1:5182 with the disposable local project configured and run tests/browser-profile.mjs using Playwright Core and Chrome.

## Profile completion and local saves

After the username upgrade, run [the onboarding migration](migrations/20261217000300_profile_onboarding.sql) once in SQL Editor. Existing profiles with a generated `Ranger_` name (13 lowercase hex digits) and Human avatar must confirm a username and portrait. Other existing profiles are marked complete. Missing rows are recreated only for the authenticated caller.

Legacy progress stays with the guest. Signed-in progress is local to this browser and origin, keyed by Supabase user ID and game mode. Signing out reloads the guest save.

## Private worlds

After the profile, username and onboarding migrations, run [20261217000400_private_worlds.sql](migrations/20261217000400_private_worlds.sql) once in SQL Editor. Keep `wildmorph_private` outside exposed schemas. No additional keys or Colyseus configuration are needed. Open Esc → Multiplayer or /multiplayer.

The authenticated world_lobby RPC handles membership and settings in PostgreSQL. Capacity includes the creator. Invitation codes are reusable and displayed only when generated. Only their digests are stored. Revoke outstanding invitations to prevent removed members from using those codes again. Leaving or removal deactivates membership and retains the player ID for rejoining. Deleting a world cascades to its roster and invitations. PvP is a setting only. No gameplay state is synchronized.

## Live lobby

After private worlds, run [20261217000500_live_lobby.sql](migrations/20261217000500_live_lobby.sql) once in the project's SQL Editor. Realtime must be enabled. Keep the private schema unexposed. No tables need adding to the Postgres Changes publication. Private Broadcast sends empty invalidations to each affected account. The existing authorized list RPC supplies all data. Presence counts distinct players with the selected lobby open, never membership or gameplay activity. Network loss may take a heartbeat timeout to appear offline.
