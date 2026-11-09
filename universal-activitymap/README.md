# universal-activitymap

Hono server that renders activity charts as SVGs — like [githubchart-rust](../githubchart-rust/), but in TypeScript and extensible to multiple activity providers.

- site: [www.frytg.digital](https://www.frytg.digital)
- live: [universal-activitymap.frytg.workers.dev](https://universal-activitymap.frytg.workers.dev)
- repo: [tangled.org/frytg.digital/pkgy](https://tangled.org/frytg.digital/pkgy) (mirror: [github.com/frytg/pkgy](https://github.com/frytg/pkgy/tree/main/universal-activitymap))

## Usage

Toolchain is pinned in [`mise.toml`](./mise.toml) (node + [aube](https://aube.jdx.dev)); `just install` provisions both via mise and installs dependencies into `aube-lock.yaml`. Lint/format is [Oxc](https://oxc.rs): `tsc` + [oxlint](https://oxc.rs/docs/guide/usage/linter.html) + [oxfmt](https://oxc.rs/docs/guide/usage/formatter.html). Config: [`.oxlintrc.json`](./.oxlintrc.json), [`.oxfmtrc.json`](./.oxfmtrc.json).

```sh
just install
just dev
just lint
just fmt
```

Then request a chart:

```
GET /:provider/:username/:theme?
```

- `:provider` — one of `github`, `tangled`, `mastodon`, `bluesky`
- `:username` — provider-specific identifier:
    - `github`: login, e.g. `frytg`
    - `tangled`: handle or DID, e.g. `frytg.digital`
    - `mastodon`: full handle in `user@host` form, e.g. `frytg@beoriginal.social`
    - `bluesky`: handle, e.g. `frytg.digital`
- `:theme` — optional path segment, one of `default` (fallback), `default-auto`, `dark`, `bluesky`, `bluesky-auto`, `mastodon`, `mastodon-auto`. The `-auto` variants flip to a dark palette via a `prefers-color-scheme` media query, so a single URL follows the viewer's system setting.

```sh
curl http://localhost:3000/github/frytg/dark > chart.svg
curl http://localhost:3000/tangled/frytg.digital > chart.svg
curl http://localhost:3000/mastodon/frytg@beoriginal.social > chart.svg
```

### Query params

Presentation is also configurable via query params, which override the path segment and compose freely:

- `theme` — same set as the `:theme` path segment; wins when both are present
- `weeks` — tail-slice daily activity to the last N weeks (integer 1–53), for `github`, `mastodon`, and `bluesky`
- `months` — tail-slice the `tangled` chart to the last N calendar months (integer 1–12)
- `style` — cell shape preset: `default` (rx=2), `square` (rx=0), `round` (rx=5)

```sh
curl 'http://localhost:3000/github/frytg?theme=bluesky-auto&weeks=14&style=round' > chart.svg
curl 'http://localhost:3000/tangled/frytg.digital?months=6&theme=default-auto' > chart.svg
```

Unknown themes/styles or invalid windows return `400`. Tangled rejects `weeks`; daily providers reject `months`.

### JSON data API

The exact normalized dataset used to render each chart is also served as JSON, so other sites can fetch and render the data themselves:

```
GET /data/:provider/:username
```

`provider` and `username` match the chart routes above. Returns `application/json` with the same 1h cache header. Arrays are sorted ascending:

- Daily providers: `ActivityDay[]`, each entry `{ "date": "YYYY-MM-DD", "level": 0–4 }`.
- Tangled: `ActivityMonth[]`, each entry `{ "month": "YYYY-MM", "commits": 2, "level": 1 }`. `commits` is the measured monthly total, not a daily estimate. The current month's total is month-to-date.

Tangled's JSON shape replaces the old synthetic daily entries. Consumers must read `month` and `commits` instead of `date`. Presentation filters (`weeks`/`months`) do not affect this endpoint.

```sh
curl http://localhost:3000/data/github/frytg
curl http://localhost:3000/data/tangled/frytg.digital
curl http://localhost:3000/data/mastodon/frytg@beoriginal.social
curl http://localhost:3000/data/bluesky/frytg.digital
```

Errors match the SVG endpoints: `404` when no activity data was found, `502` when the upstream provider request failed. Both the chart and data routes sit behind the allow-all CORS middleware, so they can be fetched cross-origin from any site.

## Live examples

Deployed at <https://universal-activitymap.frytg.workers.dev>. Each route returns an SVG you can drop straight into an `<img>` or markdown:

### GitHub — `GET /github/:user/:theme?`

[default-auto](https://universal-activitymap.frytg.workers.dev/github/frytg/default-auto)

![github default-auto](https://universal-activitymap.frytg.workers.dev/github/frytg/default-auto)

### tangled — `GET /tangled/:handle/:theme?`

[default-auto](https://universal-activitymap.frytg.workers.dev/tangled/frytg.digital/default-auto)

![tangled default-auto](https://universal-activitymap.frytg.workers.dev/tangled/frytg.digital/default-auto)

### Mastodon — `GET /mastodon/:user@:host/:theme?`

[default-auto](https://universal-activitymap.frytg.workers.dev/mastodon/frytg@beoriginal.social/default-auto)

![mastodon default-auto](https://universal-activitymap.frytg.workers.dev/mastodon/frytg@beoriginal.social/default-auto)

### Bluesky — `GET /bluesky/:handle/:theme?`

[default-auto](https://universal-activitymap.frytg.workers.dev/bluesky/frytg.digital/default-auto)

![bluesky default-auto](https://universal-activitymap.frytg.workers.dev/bluesky/frytg.digital/default-auto)

Data sources: GitHub's public contributions page, tangled's [bobbin API](https://tangled.org/docs/api/bobbin/), Mastodon's public statuses API, and Bluesky's public AppView feed (the post-based providers cover the last 14 weeks, ending at the newest post, capped at 200 posts for Mastodon and 300 for Bluesky). Unknown handles yield `404`.

### Tangled's monthly data

Bobbin reports commit totals for the last 12 UTC calendar months. The chart shows one cell per month, its actual count, and the year. Missing months have zero commits. Colors compare monthly totals, not daily intensity. Themes and cell styles work as on the daily charts.

Daily commit history cannot be reconstructed from these totals. Tangled's own profile is monthly, and its [upstream commit-stat implementation](https://tangled.org/tangled.org/core/blob/master/bobbin/crates/xrpc/src/commit_stats.rs) fetches monthly aggregates too. Git commit timestamps alone would not reproduce actor-wide push activity: authors and pushers differ, and repositories can be imported or forked. A truthful daily chart needs an upstream daily endpoint or a separate historical activity collector; this app does not fabricate that history.

Returns `image/svg+xml` with a 1h cache header. Errors come back as JSON: `400` for unknown themes, styles, or invalid windows, `404` when no activity data was found, `502` when the upstream provider request failed.

On node, the `PORT` env var overrides the default port `3000`.

## Runtimes

The app is runtime-agnostic ([`src/app.ts`](./src/app.ts)); only the entry differs:

- node: [`src/index.ts`](./src/index.ts) via `@hono/node-server`, outbound HTTP via `undici`
- cloudflare workers: [`src/worker.ts`](./src/worker.ts) as the module's default export, outbound HTTP via native fetch

[`src/http.ts`](./src/http.ts) defaults to native fetch; only the node entry injects undici, so the Workers bundle never includes it.

## Cloudflare Workers

Config lives in [`wrangler.jsonc`](./wrangler.jsonc). Wrangler is a pinned dev dependency.

```sh
just cf-dev     # local workerd on http://localhost:8787
just cf-check   # bundle only, no deploy
just cf-deploy  # needs `aubx wrangler login` or CLOUDFLARE_API_TOKEN
```

On the free plan, cold `github` requests can go over the 10 ms CPU limit because parsing the contributions HTML takes about that long. The paid plan does not have this problem. The `cache-control` header does not cache responses at the edge on Workers.

## Adding a provider

1. Create `src/providers/<name>.ts` implementing the `DailyActivityProvider` or `MonthlyActivityProvider` interface from [`src/providers/types.ts`](./src/providers/types.ts). Daily providers return `ActivityDay[]`; monthly providers set `granularity: 'month'` and return `ActivityMonth[]`. Both use intensity levels 0–4.
2. Register it in the `providers` map in [`src/providers/index.ts`](./src/providers/index.ts). A sub-router with `GET /<name>/:username/:theme?` is mounted automatically. Shared helpers (quartile bucketing) live in [`src/providers/levels.ts`](./src/providers/levels.ts).

## Tasks

See the [justfile](./justfile): `just dev`, `just start`, `just lint`, `just fmt`, `just test`.

## License

MIT — see [LICENSE](./LICENSE).
