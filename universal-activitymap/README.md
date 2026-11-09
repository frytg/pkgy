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
- `weeks` — tail-slice the activity window to the last N weeks (integer 1–53); handy for shrinking the year-long `github`/`tangled` charts to a compact widget
- `style` — cell shape preset: `default` (rx=2), `square` (rx=0), `round` (rx=5)

```sh
curl 'http://localhost:3000/github/frytg?theme=bluesky-auto&weeks=14&style=round' > chart.svg
```

Unknown themes/styles or out-of-range `weeks` return `400` with the available options in the JSON body.

### JSON data API

The exact normalized dataset used to render each chart is also served as JSON, so other sites can fetch and render the data themselves:

```
GET /data/:provider/:username
```

`provider` and `username` match the chart routes above. Returns `application/json` — a bare `ActivityDay[]`, each entry `{ "date": "YYYY-MM-DD", "level": 0–4 }` sorted ascending — with the same 1h cache header.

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

Data sources: GitHub's public contributions page, tangled's [bobbin API](https://tangled.org/docs/api/bobbin/), Mastodon's public statuses API, and Bluesky's public AppView feed (the post-based providers cover the last 14 weeks, ending at the newest post, capped at 200 posts for Mastodon and 300 for Bluesky). Bobbin only reports monthly commit totals for the last 12 calendar months, so every day of a month on the tangled chart shows that month's level. Unknown handles yield `404`.

Returns `image/svg+xml` with a 1h cache header. Errors come back as JSON: `400` for unknown themes, styles, or out-of-range `weeks`, `404` when no activity data was found, `502` when the upstream provider request failed.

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

1. Create `src/providers/<name>.ts` implementing the `ActivityProvider` interface from [`src/providers/types.ts`](./src/providers/types.ts) — normalize data into `ActivityDay[]` (`date` as `YYYY-MM-DD`, `level` 0–4).
2. Register it in the `providers` map in [`src/providers/index.ts`](./src/providers/index.ts). A sub-router with `GET /<name>/:username/:theme?` is mounted automatically. Shared helpers (quartile bucketing) live in [`src/providers/levels.ts`](./src/providers/levels.ts).

## Tasks

See the [justfile](./justfile): `just dev`, `just start`, `just lint`, `just fmt`, `just test`.

## License

MIT — see [LICENSE](./LICENSE).
