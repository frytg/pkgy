# proto-typer design system

Visual and structural conventions for the Vue app. Implementation lives in `src/dashboard/style/index.css` and shared components under `src/dashboard/components/`.

## Foundations

### Palette

Dark green base with yellow/orange interaction accents. Tokens are defined in `@theme` inside `index.css`.

| Token                       | Role                                                 |
| --------------------------- | ---------------------------------------------------- |
| `dark-greeny`               | Page background                                      |
| `mid-dark-greeny`, `greeny` | Borders, selection text                              |
| `yellow`, `orange`          | Hover, active, focus                                 |
| `gray`, `white`             | Body and muted text (`text-gray/70`, `text-gray/80`) |

Use opacity modifiers (`border-greeny/20`, `bg-white/5`, `hover:bg-white/5`) instead of ad-hoc hex values.

### Typography

- **Sans**: Geist Sans — default UI text
- **Mono**: Geist Mono — handles, counts, timestamps
- **Base scale**: `@layer base` sets `p`, `ul`, `li` to `text-lg`. Compact UI overrides locally with `text-sm`, `text-xs`, and `m-0`.

### Global controls

| Class             | Use                                                |
| ----------------- | -------------------------------------------------- |
| `.tag`, `.button` | Bordered inline controls (`text-sm`)               |
| `.my-link`        | Interactive state — transparent, hover → yellow bg |
| `.my-active`      | Selected toggle — yellow bg, greeny text           |

Always pair `.my-link` / `.my-active` with `.tag` or `.button`.

## Feed page pattern

Used by Bluesky, Mastodon, and X feeds. Goal: a narrow, scannable list with a consistent header and row-based items.

Reference implementations:

- Layout shell: `src/dashboard/components/social-feed-layout.vue`
- Row item: `src/dashboard/components/social-feed-post.vue`
- Page setup: `src/dashboard/pages/bluesky.vue`, `mastodon.vue`, `x.vue`

### Page structure

```text
┌─ social-feed-layout (max-w-2xl, px-4, pt-8, pb-12) ─────────────┐
│  [section]          ← uppercase eyebrow (Social, …)               │
│  [title]            ← h1, text-2xl                                │
│  [subtitle]         ← optional mono summary                       │
│  [#filters slot]    ← toggle buttons + reload + actions           │
├───────────────────────────────────────────────────────────────────┤
│  [feed rows]        ← border-b list, opacity-55 while refreshing  │
└───────────────────────────────────────────────────────────────────┘
```

### Loading states

**Initial load** — full-page centered placeholder outside the layout.

**Reload** — pass `refreshing` to `social-feed-layout`; content dims with `opacity-55`.

### Filters

Toggle buttons use `button.button.my-link` with `my-active` for selected state. Lowercase labels, no emoji in toolbars.

Avoid `.info-card` wrappers on feed pages.

## Deck

Full-width multi-column layout (`meta.isWideLayout`). Uses `social-deck-column` for scrollable columns.
