# KAMA Workspace

[![CI](https://github.com/TamLem/kama-workspace/actions/workflows/ci.yml/badge.svg)](https://github.com/TamLem/kama-workspace/actions/workflows/ci.yml)

A private review workspace for the 21 published **KAMA 2026** challenge briefs, rebuilt on [Farm.js](https://farmjs.dev).

Read the briefs, keep notes, add dated comments and references, tag them, build a longlist and shortlist, and work through the set with an AI review partner. The same operations are exposed to external agents through an authenticated MCP server.

![Challenge browser](docs/home.png)

> **Built in one shot with [DeepSeek V4.1 Flash](https://www.deepseek.com/).**
> Product direction, the review workflow, and final review are the repository owner's.
> This is an independent project and is **not affiliated with or endorsed by KAMA Ethiopia**.

## What is inside

- **Public briefs** — a browseable index and one server-rendered page per challenge.
- **Agent-readable pages** — every brief answers at `/challenges/<code>.md`, with `?outline`, `?section=`, `?max_tokens=`, and `Accept: text/markdown`.
- **A private workspace** — status, longlist, shortlist, tags, notes, comments, references, progress, export and restore.
- **Live sync** — changes made through the agent or MCP appear in the open workspace within a few seconds, without a refresh.
- **Visual and source editor** — switch between formatting directly in the page and editing the Markdown source. It opens in visual mode.
- **A review agent** — chat with tools that can search, read, compare, and *propose* changes.
- **Human confirmation** — the agent cannot write directly. In-app changes are proposals that the owner applies from the workspace or the chat card.
- **MCP for external agents** — Claude Code, Codex, or any MCP client can read and update the workspace through `/api/mcp`, with a bearer token and a per-request tool allowlist.
- **Markdown mirrors** — `/llms.txt` and `/llms-full.txt` list and inline all 21 briefs.

![Challenge brief](docs/brief.png)

## How Farm.js enabled this project

This project needs the same operations to serve a person and an agent. Farm.js removed most of the infrastructure between those two callers.

| Farm.js capability | What it replaced here |
|---|---|
| `src/app` routing + SSR | A separate React router/SSR setup. The public briefs are server-rendered; the 21 challenge pages are prerendered. |
| `createEndpoint` + Zod | Hand-written request parsing, validation, error mapping, and response handling. |
| Generated API client (`src/lib/api.generated.ts`) | Hand-maintained fetch wrappers and duplicated request/response types. |
| Route-owned MCP metadata (`mcp: { name }`) | A second MCP server, a tool registry, duplicate schemas, and a second auth layer. |
| `@farm.js/mcp` | Streamable HTTP transport, `tools/list` and `tools/call`, Zod → JSON Schema, authorization hooks, server card, and discovery. |
| Markdown mirrors | Custom HTML → Markdown conversion, `.md` routes, content negotiation, `?outline`, `?section`, `Link` headers, and ETags. |
| `llms.txt` / `llms-full.txt` | A custom agent index. We override the generated files in `src/app/llms.ts` and `llms-full.ts` so the 21 dynamic briefs are included. |
| Farm Auth | Auth routes, sessions, password hashing, the database adapter, migrations, and client/server helpers. |
| `deploy.target: "vercel"` | `vercel.json`, build-output wiring, and a separate deployment configuration. |
| `farm generate` | Route, API, environment, and link types, regenerated on dev start and before builds. |

### One route, two callers

`POST /api/workspace/status` is both the browser mutation and the MCP tool `set_review_status`:

- The workspace calls it through the generated `apiClient`.
- Claude Code calls it through `/api/mcp`.
- The Zod schema, `requireOwner` middleware, handler, and response contract are the same code.

There is no second implementation to keep in sync. If the status schema changes, the UI and the agent change together.

### Agent-readable by default

Farm serves `/challenges/EAG-01.md`, negotiates `Accept: text/markdown`, and exposes `/.well-known/ai-catalog.json` and `/api/mcp/server-card` without custom route code. The MCP server is mounted by configuration, not by a separate process.

### What Farm.js did not write

The workspace model, optimistic concurrency, owner/agent policy, `ChangeSet` proposals, confirmation UI, chat prompt, and review interface are application code. Farm.js removed the agent plumbing; it did not decide what the agent may do.

Two framework notes from this build:

- React is pinned to **19.2.9**. React 19.3.1 produced duplicate-dispatcher hook errors with Farm.js 0.2.7 in this setup.
- MCP route tools use Farm's `{ query | params | body }` argument envelope. The in-app chat tools are separate, flat AI SDK tools; both call the same service layer.

## Stack

| Layer | Choice |
|---|---|
| Framework | Farm.js 0.2, React 19, Vite/Nitro |
| API | `createEndpoint` + Zod + generated typed client |
| Auth | Farm.js Auth (Better Auth) with email/password sessions |
| Database | Postgres in production, SQLite for local-only use |
| Chat | Vercel AI SDK 7 + Vercel AI Gateway |
| Agent tools | AI SDK tools + `@farm.js/mcp` |
| Briefs | Markdown mirrors generated by Farm.js |
| Deploy | Vercel, or any Node host |

## Quick start

Requirements:

- Node.js **22.13+** (24 recommended)
- pnpm **10**
- Docker for the local Postgres (optional — see below)

```bash
pnpm install
pnpm setup:local
pnpm dev
```

`setup:local` writes a fresh `.env.local`, starts Postgres 17 in Docker on `127.0.0.1:55432`, and applies the Farm Auth schema.

Open <http://localhost:3000>:

1. Go to **Sign in** → **First time**.
2. Create the owner account (password at least 10 characters).
3. In local development any signed-in account is treated as the owner.

To enforce a specific owner locally, add this to `.env.local` and restart:

```bash
KAMA_OWNER_EMAIL=you@example.com
```

### Without Docker

The app falls back to SQLite when `DATABASE_URL` is unset:

- `.farm/auth.sqlite` for auth
- `.farm/kama.sqlite` for the workspace

Just run `pnpm dev`. If you later add `DATABASE_URL`, run `pnpm db:migrate` once against that database.

### Local commands

```bash
pnpm dev          # development server
pnpm type-check   # TypeScript
pnpm build        # production build (Vercel target)
pnpm build:node   # production build for a Node server

pnpm db:up        # start local Postgres
pnpm db:migrate   # apply Farm Auth schema
pnpm db:psql      # psql into the local database
pnpm db:logs      # follow Postgres logs
pnpm db:down      # stop, keep data
pnpm db:reset     # wipe the volume, start fresh
```

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | Production | Postgres for auth + workspace. Use the pooled URL at runtime. |
| `FARM_AUTH_SECRET` | Production | Session signing secret. `openssl rand -base64 32`. |
| `FARM_AUTH_URL` | Production | Canonical origin, e.g. `https://kama.example.com`. |
| `KAMA_OWNER_EMAIL` | Production | Comma-separated owner allowlist. Unset in production locks everyone out. |
| `KAMA_AGENT_TOKEN` | Recommended | Bearer token for MCP clients. At least 24 characters. |
| `AI_GATEWAY_API_KEY` | Local / non-Vercel | Vercel AI Gateway key. |
| `AI_MODEL` | No | Gateway model id, default `anthropic/claude-sonnet-5.5`. |
| `KAMA_SEED_FILE` | No | Optional JSON workspace seed on first run. |

Use `.env.local` locally. The committed template is `.env.example`.

## AI review agent

The chat route is `/api/chat`. It requires an owner session and streams an AI SDK UI message response.

```bash
AI_GATEWAY_API_KEY=...
AI_MODEL=anthropic/claude-sonnet-5.5
```

On Vercel, AI Gateway can authenticate with OIDC instead of a key.

The agent has six tools:

| Tool | Purpose |
|---|---|
| `list_challenges` | Filtered summaries with status, tags and lists |
| `get_challenge` | Full brief plus the owner's review state |
| `search_workspace` | Search briefs, notes, comments, tags and links |
| `workspace_stats` | Review counts |
| `list_proposals` | Pending proposals |
| `propose_changes` | Queue a `ChangeSet` for confirmation |

The system prompt and tool definitions are in `src/lib/chat-agent.ts`. The prompt tells the agent to cite challenge codes, prefer search over reciting briefs, and never claim a proposal is already applied.

## MCP for external agents

Endpoint:

```text
http://localhost:3000/api/mcp
Authorization: Bearer $KAMA_AGENT_TOKEN
```

The server exposes 12 tools backed by the same typed API routes the UI calls:

`list_challenges`, `get_challenge`, `search_workspace`, `workspace_stats`, `list_proposals`, `set_review_status`, `set_lists`, `edit_tags`, `save_note`, `edit_comments`, `edit_references`, `propose_changes`.

Farm.js maps route inputs into one argument object:

- reads from a query: `{ "query": { ... } }`
- one challenge by path: `{ "params": { "code": "EAG-01" } }`
- writes: `{ "body": { ... } }`

`authorize` accepts an owner session or the bearer token and returns an explicit tool allowlist. `confirm` and `dismiss` are **not** MCP tools, so an external agent cannot approve its own proposals.

Discovery is public:

- `/.well-known/ai-catalog.json`
- `/api/mcp/server-card`
- `/llms.txt`
- `/llms-full.txt`

### Claude Code

```bash
export KAMA_AGENT_TOKEN=$(grep '^KAMA_AGENT_TOKEN=' .env.local | cut -d= -f2-)

claude mcp add \
  --transport http \
  --scope user \
  kama \
  http://localhost:3000/api/mcp \
  --header "Authorization: Bearer $KAMA_AGENT_TOKEN"
```

## Architecture

```text
Browser
  /, /challenges/[code]        server-rendered public briefs + .md mirrors
  /workspace                   owner-only review UI
        │
        ▼
Typed API routes  ──────────────┐
  /api/workspace/*              │  same validation, middleware and handler
  /api/chat                     │
  /api/mcp  ◄───────────────────┘
        │
        ▼
  kama_workspace (JSONB, revision)
  Farm Auth tables
        │
        ▼
     Postgres
```

The important part: a route such as `POST /api/workspace/status` is the UI mutation **and** the MCP tool `set_review_status`. There is no second server and no duplicated schema.

### Storage

The workspace is one optimistic-concurrency row:

- `id = 'kama'`
- `revision` integer
- `data` JSONB

Writes use `UPDATE ... WHERE revision = expected`, so a stale tab gets a conflict instead of overwriting newer notes. See `src/lib/store.ts`.

### Live updates

The browser polls `GET /api/workspace/revision` every 5 seconds. If the revision moved, it fetches the full workspace once and replaces the client state. Chat tool calls and MCP writes go through the same store, so external changes show up without a reload. An unsaved note draft is kept if the agent changes that note, with a warning; otherwise the new server value is loaded.

### Proposals

`ChangeSetSchema` in `src/lib/validation.ts` describes a proposed change:

```ts
{
  status?, longlisted?, shortlisted?,
  addTags?, removeTags?,
  notes?,
  addComments?, addResources?
}
```

The agent writes a proposal, never the record. The owner confirms it; `applyChanges()` then updates the workspace and marks the proposal applied.

## Deploy to Vercel

1. Create a Postgres database. Neon free tier works.
2. Set the project root to this directory.
3. Add environment variables:

```bash
DATABASE_URL=postgres://...-pooler.../db?sslmode=require
FARM_AUTH_SECRET=<openssl rand -base64 32>
FARM_AUTH_URL=https://your-domain.example
KAMA_OWNER_EMAIL=you@example.com
KAMA_AGENT_TOKEN=<openssl rand -hex 32>
AI_GATEWAY_API_KEY=...
AI_MODEL=anthropic/claude-sonnet-5.5
```

4. Run the auth migration once with the **direct** Neon URL:

```bash
DATABASE_URL='postgres://...direct...' pnpm db:migrate
```

5. Deploy with `pnpm build`. `farm.config.ts` already targets Vercel.
6. Open `/sign-in` → **First time** and create the owner account.

Vercel Hobby is enough for one owner and occasional agents: 1M function invocations, 100 GB transfer, 300s max function duration, and 2 GB memory. AI model tokens are billed separately by AI Gateway.

### Self-host on Node

```bash
pnpm build:node
DATABASE_URL=... FARM_AUTH_SECRET=... FARM_AUTH_URL=... KAMA_OWNER_EMAIL=... \
  node .farm/.output/server/index.mjs
```

## Security and scope

See [SECURITY.md](SECURITY.md).

- **Single workspace.** Multiple accounts can be allowed, but they share one workspace. There is no per-user isolation yet.
- **No email verification or password reset.** Add an email provider before opening sign-up publicly.
- **Chat history is browser-only.** No thread persistence.
- **The MCP token is full workspace access.** Rotate it if exposed.

## Credits and license

- Code: [MIT](LICENSE).
- Build: one shot with **DeepSeek V4.1 Flash** in OpenCode.
- Framework: Farm.js, React, Vercel AI SDK.
- Briefs: KAMA Ethiopia, retrieved 28 November 2026. See [NOTICE.md](NOTICE.md).
- Full credits: [CREDITS.md](CREDITS.md).

This project is independent and is not affiliated with KAMA Ethiopia.
