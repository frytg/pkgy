# proto-typer

Multi-platform social client. Vue 3 SPA + Hono API on Node.js 26+.

## Layout

| Path             | Role                                        |
| ---------------- | ------------------------------------------- |
| `src/dashboard/` | Vue app — `pages/`, `components/`, `utils/` |
| `src/server/`    | Hono server — `api/`, `auth/`, `lib/`       |
| `utils/`         | Shared server helpers (JWT crypto)          |

## Commands

```bash
nub install   # deps from lock.yaml
nvm use       # Node 26 (.nvmrc); nub also auto-provisions from .nvmrc
just dev      # build fonts + assets, Vite dev + API (needs sops env)
just build    # production frontend build
just lint     # biome via nubx
just env CMD  # run CMD with secrets from .env.sops.yaml
```

Requires [Node.js 26+](https://nodejs.org), [Nub](https://github.com/nubjs/nub), [sops](https://github.com/getsops/sops), and `just`. Secrets: copy `env.example` → `.env.sops.yaml`; required vars are `JWT_SECRET`, `X_OAUTH_CLIENT_ID`, `X_OAUTH_CLIENT_SECRET` (Bluesky production adds `SERVICE_HOST`). See [README.md](./README.md#environment-variables).

## Nub toolkit

[Nub](https://github.com/nubjs/nub) is the project package manager and Node toolkit. No separate config file — `package.json` pins `packageManager: "nub@…"` and `lock.yaml` is the lockfile.

| Command        | Role in this project                          |
| -------------- | --------------------------------------------- |
| `nub install`  | Install dependencies                          |
| `nubx <bin>`   | Run local bins (vite, biome, concurrently)    |
| `nub watch`    | API dev server with restart-on-change         |
| `nub <file>`   | Run TypeScript (replaces tsx for server)      |
| `nub run`      | Run `package.json` scripts                    |

Install Nub: `curl -fsSL https://nubjs.com/install.sh | bash` or `brew install nubjs/tap/nub`.

## Conventions

Node.js runtime (`nub` / `nub watch` for dev, `@hono/node-server` for HTTP), explicit `.ts` imports, Tailwind v4, Biome lint, Options API + `defineComponent`, `axios` for API calls, `undici.fetch` on server.

Platform credentials: Bluesky OAuth sessions in browser IndexedDB; Mastodon and X in signed httpOnly cookies (`x-proto-typer-mastodon`, `x-proto-typer-x`).

### Arrow style

Use `const` arrow functions for helpers and exports in `utils/`, `src/**/utils/`, and `src/server/lib/`. Reserve `function` for cases that need it (e.g. class constructors, Vue component methods).

```ts
/** Fetch the signed-in user's Bluesky home timeline. */
export const fetchBlueskyTimeline = async (limit = 40) => {
	// ...
}

const normalizeStringArray = (items: string[], normalize: (value: string) => string | null): string[] => {
	// ...
}
```

### JSDoc

Add a one-line `/** … */` comment above every exported helper. Keep it short — describe what the function does, not how. Match the tone in `src/constants.ts`.

```ts
/** Trim whitespace and leading `@` from a Bluesky handle or DID string. */
export const normalizeBlueskyHandle = (raw: string | undefined | null): string | null => { /* … */ }

/** Signed httpOnly cookie for Mastodon credentials. */
export const COOKIE_MASTODON = 'x-proto-typer-mastodon'
```

Private module helpers do not need JSDoc unless the logic is non-obvious.

See [design.md](./design.md) for feed page UI patterns.
