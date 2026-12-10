# Security

## Reporting

Please report vulnerabilities through GitHub's private vulnerability reporting on this repository. Do not open a public issue for a live secret or an access-control bug.

## Local and production secrets

- `farm/.env.local` is ignored by git. Never commit it.
- `FARM_AUTH_SECRET` signs sessions. Rotate it to invalidate every session.
- `KAMA_AGENT_TOKEN` grants full MCP access to the workspace. Treat it like a password. Rotate it by changing the environment value and restarting the app.
- `DATABASE_URL` includes the database password. Keep it server-side.
- The local `docker-compose.yml` uses `kama` / `kama` and binds Postgres to `127.0.0.1` only. Do not reuse those credentials for a public database.

## Access model

- The browser workspace and every `/api/workspace/*` route require an owner session.
- `KAMA_OWNER_EMAIL` is the production allowlist. If it is unset in production, nobody is treated as the owner.
- `/api/chat` requires an owner session and rejects cross-site requests. It strips client-supplied system messages.
- `/api/mcp` requires either an owner session or the bearer token. `authorize` returns an explicit tool allowlist, and every route re-runs its own middleware.
- `propose_changes` never writes directly. A person must confirm the proposal in the workspace. The confirm/dismiss routes are not exposed as MCP tools.
- Sign-up is open in the UI. In a single-owner deployment, hide or disable the "First time" flow after the owner account exists.

## Data

The workspace row stores notes, comments, tags, and references in one JSONB column. There is no per-user isolation in this version: every owner email shares the same workspace. If you need multi-user isolation, add a `user_id` or a workspaces table before inviting other people.
