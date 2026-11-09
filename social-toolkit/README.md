# FRYTG socials

Dark-mode tools for social image overlays. Geist type, forest-green field, electric yellow interaction.

- site: [www.frytg.digital](https://www.frytg.digital)
- live: [social-toolkit.frytg.workers.dev](https://social-toolkit.frytg.workers.dev)
- repo: [tangled.org/frytg.digital/pkgy](https://tangled.org/frytg.digital/pkgy) (mirror: [github.com/frytg/pkgy](https://github.com/frytg/pkgy/tree/main/social-toolkit))

## Tools

- **Halftone** — upload an image, tune motif density/shape, export PNG/SVG
- **GPX Overlay** — drop a `.gpx`, toggle GPS track / elevation / heart rate, export transparent PNG or SVG
- **GPX Viewer** — drop a `.gpx`, explore an interactive map (pan/zoom, color by elevation/speed/HR), elevation + heart-rate profiles with hover sync, HR zones, and per-km splits
- **Elevation Lines** — generative abstract topo contours; closed rings nest and wind like real elevation maps

## Run

Toolchain is pinned in [`mise.toml`](./mise.toml) (node + [aube](https://aube.jdx.dev)); `just install` provisions both via mise and installs deps. Lint/format is [Oxc](https://oxc.rs): `vue-tsc` + [oxlint](https://oxc.rs/docs/guide/usage/linter.html) (Vue + [oxlint-tailwindcss](https://oxlint-tailwindcss.pages.dev)) + [oxfmt](https://oxc.rs/docs/guide/usage/formatter.html) (incl. Tailwind class sort). Config: [`.oxlintrc.json`](./.oxlintrc.json), [`.oxfmtrc.json`](./.oxfmtrc.json).

```bash
just install
just fonts   # once — downloads Geist woff2 into src/style/
just dev
just lint
just fmt     # write formatting + class order
```

## Cloudflare Workers

Static SPA served as [Workers static assets](https://developers.cloudflare.com/workers/static-assets/). Config lives in [`wrangler.jsonc`](./wrangler.jsonc): it serves `dist/` and falls back to `index.html` for unknown paths. Wrangler is a pinned dev dependency.

```bash
just cf-dev     # build, then serve dist/ locally on http://localhost:8787
just cf-check   # build, then dry-run the deploy
just cf-deploy  # build and deploy; needs `aubx wrangler login` or CLOUDFLARE_API_TOKEN
```

Every `cf-*` recipe runs `just build` first. That downloads the gitignored fonts and runs `vue-tsc -b && vite build`, so a deploy is always typechecked.
