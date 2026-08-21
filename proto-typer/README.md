# proto-typer

Multi-platform social client: deck, feeds, and compose for Bluesky, Mastodon, and X. Vue 3 SPA + Hono API on Node.js.

## Features

- **Deck** — multi-column layout with home timelines and notifications
- **Compose** — Unified posting to Bluesky, Mastodon, and X with image upload
- **Feeds** — Authenticated home timelines for connected Bluesky, Mastodon, and X accounts
- **Accounts** — Connect each platform independently; Bluesky and X use OAuth, Mastodon uses per-instance dynamic OAuth app registration

## Stack

- **Frontend**: Vue 3, Vue Router, Tailwind CSS v4, Vite, axios
- **Backend**: Hono on Node.js 26+
- **Auth**: Mastodon and X use signed cookies; Bluesky OAuth sessions stay in the browser (IndexedDB)
- **Toolkit**: [Nub](https://github.com/nubjs/nub) — install, run scripts, execute bins, and run/watch TypeScript

## Setup

Requires [Node.js 26+](https://nodejs.org) (`.nvmrc`), [Nub](https://github.com/nubjs/nub), [just](https://github.com/casey/just), and [sops](https://github.com/getsops/sops) for server secrets.

### Install Nub

See the [Nub install docs](https://nubjs.com/docs) for Mac, Windows, Nix, mise, and npm global install.

### Project setup

```bash
cd proto-typer
nvm use              # reads .nvmrc (26); nub also auto-provisions Node from .nvmrc
nub install          # install deps from lock.yaml
cp env.example .env.sops.yaml   # then encrypt/edit with sops
just dev
```

`just dev` builds fonts/assets, starts Vite on :5173 and the API on `PORT` (default 8080).

API-only with hot reload: `just local` (runs `nub watch src/server/server.ts`).

## Commands

| Command         | Description                           |
| --------------- | ------------------------------------- |
| `nub install`   | Install dependencies (`lock.yaml`)    |
| `nub run start` | Run API server (production-style)     |
| `just dev`      | Vite dev server + API with hot reload |
| `just build`    | Production frontend build             |
| `just local`    | API only (`nub watch`)                |
| `just lint`     | Biome lint (`nubx biome`)             |
| `just format`   | Biome lint + format                   |
| `just docker`   | Build production Docker image         |

## Docker

```bash
docker build -t proto-typer .
# or
just docker

docker run --rm -p 8080:8080 \
  -e JWT_SECRET=… \
  -e X_OAUTH_CLIENT_ID=… \
  -e X_OAUTH_CLIENT_SECRET=… \
  -e SERVICE_HOST=proto-typer.example.com \
  -e SECURE_COOKIES=true \
  -e URL_SCHEME=https \
  proto-typer
```

Set env vars at run time (or via your orchestrator). Do not set `IS_LOCAL` or `USE_HMR` in production.

## Lockfile

Dependencies are locked in `lock.yaml` (Nub's native format).

## Environment Variables

Copy `.env.example` to `.env`, fill in values.

| Variable       | Purpose                                                                            |
| -------------- | ---------------------------------------------------------------------------------- |
| `JWT_SECRET`   | HMAC secret for signing platform credential cookies (HS512 JWT)                    |
| `SERVICE_NAME` | Name of the service                                                                |
| `SERVICE_HOST` | Host/ origin (e.g. `proto-typer.example.com` or `https://proto-typer.example.com`) |

When `SERVICE_HOST` is unset, Bluesky uses the [atproto loopback client](https://docs.bsky.app/docs/advanced-guides/oauth-client) (`client_id: http://localhost`, redirect `http://127.0.0.1:PORT/auth/bluesky/callback`) — no Bluesky env vars needed for local dev.

When `SERVICE_HOST` is set, also set `URL_SCHEME=https`, `SECURE_COOKIES=true`, and serve `/oauth-client-metadata.json` (handled automatically by the API). OAuth runs in the browser via `@atproto/oauth-client-browser`; Bluesky API calls also run in the browser with DPoP — credentials are not sent to this server.

| Variable         | Default | Purpose                                                             |
| ---------------- | ------- | ------------------------------------------------------------------- |
| `PORT`           | `8080`  | API listen port; also used for Bluesky loopback redirect URI        |
| `URL_SCHEME`     | `https` | OAuth callback scheme — set `http` for local dev                    |
| `IS_LOCAL`       | unset   | Set `true` for Vite dev server + local asset serving                |
| `USE_HMR`        | unset   | Set `true` to enable HMR in `vue-index` (with `IS_LOCAL`)           |
| `SECURE_COOKIES` | `false` | Set `true` in production over HTTPS (`Secure` flag on auth cookies) |
| `STAGE`          | `local` | Exposed in frontend config (`local`, `staging`, `production`, …)    |

### Optional — Mastodon OAuth fallback

| Variable                 | Purpose                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------- |
| `MASTODON_INSTANCE`      | Instance hostname for a pre-registered OAuth app (fallback when dynamic registration fails) |
| `MASTODON_CLIENT_ID`     | OAuth client ID for the instance above — only used together with `MASTODON_CLIENT_SECRET`   |
| `MASTODON_CLIENT_SECRET` | OAuth client secret for the instance above                                                  |

Normally Mastodon uses per-instance dynamic app registration; these vars are only a server-side fallback.

### Infrastructure (auto-set, not in env.example)

| Variable        | Purpose                                                                   |
| --------------- | ------------------------------------------------------------------------- |
| `K_REVISION`    | Cloud Run revision name — used for static asset cache-busting hash        |
| `SOPS_ENV_FILE` | Override sops secrets file path for `just env` (default `.env.sops.yaml`) |

## Bluesky connect

Bluesky uses [AT Protocol OAuth 2.0](https://docs.bsky.app/docs/advanced-guides/oauth-client) (PKCE, PAR, DPoP) via [`@atproto/oauth-client-browser`](https://npmx.dev/package/@atproto/oauth-client-browser) in the SPA. Users click **Connect Bluesky** on `/accounts`, approve access on their PDS, and return to `/auth/bluesky/callback`.

**Local development** — leave `SERVICE_HOST` unset; the loopback client handles OAuth with no extra config. Use `http://127.0.0.1:PORT` (not `localhost`) if the browser does not redirect automatically.

**Production** — set `SERVICE_HOST` (public HTTPS origin), `URL_SCHEME=https`, and `SECURE_COOKIES=true`.

OAuth tokens stay in the browser (`@atproto/oauth-client-browser` IndexedDB store). Timeline, notifications, and posting call Bluesky directly from the SPA.

## X connect

X uses OAuth 2.0 with PKCE. Register an app at [developer.x.com](https://developer.x.com) with callback `{URL_SCHEME}://{host}/auth/x/callback`. Set `X_OAUTH_CLIENT_ID` and `X_OAUTH_CLIENT_SECRET` in secrets.

## Mastodon connect

Users enter any Mastodon instance hostname on `/accounts`. The UI debounces peer search via `GET /ext-api/mastodon/peers?q=` (proxied to a public peers index) and always allows manual hostnames. OAuth uses dynamic app registration (`POST /api/v1/apps`) on the chosen instance; optional `MASTODON_*` env vars are only a server fallback if registration fails.

## Project Layout

```
proto-typer/
├── src/
│   ├── dashboard/          # Vue SPA
│   └── server/
│       ├── api/            # Platform handlers
│       ├── auth/           # Bluesky, Mastodon & X OAuth
│       └── lib/            # Platform cookie helpers
├── utils/crypto.js         # JWT sign/verify
├── lock.yaml               # Nub lockfile
└── package.json
```

See [design.md](./design.md) for UI conventions.
