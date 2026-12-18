# CLAUDE.md

Instructions for AI coding assistants (Claude Code and others) working in this repository.

## What this is

`sostarko.me` — a one-page link hub (official website, open-source projects, open-source games, social profiles) on **Cloudflare Workers + Static Assets + D1**. Server-rendered HTML, vanilla CSS/JS, an admin panel at `/admin`. No framework, no bundler, **no runtime dependencies**. Only dev dependency: `wrangler`.

Repo: https://github.com/ivansostarko/sostarko.me · Live: https://sostarko.me

## Commands

```bash
make setup            # install + local migrate + seed + generate admin password
make dev              # wrangler dev on http://localhost:8787
make test             # node:test unit tests (tests/*.test.mjs)
make check            # node --check + wrangler deploy --dry-run
make migrate          # apply migrations (ENV=local default, ENV=remote for prod)
make seed             # load seed/seed.sql (replaces categories + links)
make password         # random admin password → hash stored in D1 (ENV=remote for prod)
make deploy           # test + migrate-remote + wrangler deploy
make help             # everything else
```

Always run `make test` after changes. For UI changes, run `make dev` and check `/`, `/sitemap`, `/admin` in both themes and at mobile width (~390px).

## Architecture

- `src/index.js` — single `fetch` handler. Routes: `/`, `/sitemap`, `/sitemap.xml`, `/robots.txt`, `/llms.txt`, `/llms-full.txt`, `/api/links`, `/admin`, `/api/admin/*`; everything else falls through to `env.ASSETS` (files in `public/`), and a 404 is rendered by the Worker. Every response passes through `withSecurityHeaders()`.
- `wrangler.jsonc` uses `run_worker_first: true` and `html_handling: "none"` — the Worker owns routing; asset paths are literal.
- `src/lib/db.js` — all SQL. `getPublicData()` returns `{ sections, social, updatedAt }`: categories with `kind = 'list'` become sections; `kind = 'social'` categories are flattened into icon buttons.
- `src/lib/auth.js` — password login, D1 sessions (`sessions.token_hash` = SHA-256 of cookie token), per-IP throttling (`login_attempts`), CSRF (`X-Requested-With: sostarko-admin` + same-origin `Origin`).
- `src/lib/password.js` — PBKDF2-SHA256, format `pbkdf2$sha256$<iter>$<salt>$<hash>`. Shared by the Worker and `scripts/generate-password.mjs` (Node). **Workers caps PBKDF2 at 100,000 iterations — do not raise it.**
- `src/render/*` — pure functions returning strings. `layout.js` has `<head>`, header, footer, the inline logo; `home.js` the page body and JSON-LD; `seo.js` text/XML outputs; `icons.js` the SVG icon set (`ICON_KEYS` are the allowed `links.icon` values).
- `public/admin/` — admin SPA; talks to `/api/admin/*` via `fetch` with the CSRF header.
- **Config / analytics** — `settings` keys `ga_measurement_id`, `clarity_project_id`, `analytics_consent` (read by `getConfig()`/`getPublicData().config`, written via `PUT /api/admin/config`, validated by `validateConfig()`). `page()` in `layout.js` adds `<script src="/assets/analytics.js" data-ga data-clarity data-consent>` and the consent banner only when an ID is set. Page CSP comes from `buildCsp(config)` in `http.js` — **add new third-party origins there, never loosen the default.** New config fields: add the key to `CONFIG_KEYS` + `rowsToConfig()` + `saveConfig()` in `db.js`, `validateConfig()`, the form in `public/admin/index.html`, and a seed row in a new migration.
- `public/sw.js` — network-first for HTML, stale-while-revalidate for assets, never touches `/admin` or `/api/`.

## Database

D1 binding: `DB`. Schema in `migrations/`. Tables: `categories`, `links`, `settings` (holds `admin_password_hash` and config keys), `sessions`, `login_attempts`.

- **Never edit an applied migration.** Add a new one: `make migration-new NAME=...` → `migrations/000N_name.sql`.
- Keep `seed/seed.sql` idempotent and never let it touch `settings` or `sessions`.
- Use bound parameters (`?1`, `?2`) — never interpolate values into SQL. The only dynamic identifier is the whitelisted table in `reorder()`.
- Timestamps are ISO-8601 UTC text: `strftime('%Y-%m-%dT%H:%M:%SZ','now')`.

## Rules

1. **No runtime dependencies and no build step.** Plain ES modules in `src/`, plain files in `public/`.
2. **Escape everything** rendered into HTML with `escapeHtml()` (`e()` in render files). JSON-LD goes through `safeJsonForScript()`. The admin UI builds DOM with the `h()` helper — never `innerHTML` with data.
3. **CSP is strict** (`script-src 'self'; style-src 'self'`): no inline `<script>` (except `application/ld+json`), no inline event handlers, no `style=""` attributes. Put JS in files and use classes.
4. Validate all admin input in `src/lib/validate.js`. URLs must be `http(s)`. New link fields need: migration → validate → db.js insert/update → admin form → render.
5. Admin API: every state-changing route requires a session **and** passes `passesCsrf()` (already enforced at the top of `adminApi()`).
6. Theming uses CSS custom properties. Dark values exist **twice** in `styles.css` (the `prefers-color-scheme` block and `[data-theme="dark"]`) — keep them in sync. Same in `admin.css`.
7. When changing CSS/JS in `public/assets`, bump `ASSET_VERSION` in `src/render/layout.js`, the `?v=` in `public/offline.html`, `public/admin/index.html`, and `VERSION` + `PRECACHE` in `public/sw.js`.
8. Accessibility: semantic landmarks, visible focus, `aria-label` on icon-only controls, respect `prefers-reduced-motion`, color contrast ≥ 4.5:1.
9. SEO outputs (`sitemap.xml`, `llms.txt`, JSON-LD) are generated from D1 — if you add pages, add them to `sitemapXml()` and the `/sitemap` page.
10. Don't commit secrets, `.wrangler/`, `.dev.vars` or `node_modules/`.

## Adding things — recipes

- **New icon:** add an entry to `ICONS` in `src/render/icons.js` (24×24, `currentColor`). It becomes selectable in the admin automatically via `ICON_KEYS`.
- **New page:** add a case in `route()` in `src/index.js`, a renderer using `page()` from `layout.js`, and list it in `seo.js` → `sitemapXml()` and in `renderSitemapPage()`.
- **New site setting:** add to `vars` in `wrangler.jsonc` and read it in `siteConfig()` (`layout.js`).
- **Change logo:** edit `public/assets/logo.svg`, the inline copy in `logoMark()` (`layout.js`), `design/*.svg`, then `make icons`.

## Testing checklist before a PR

- [ ] `make test` passes
- [ ] `make check` passes
- [ ] `/`, `/sitemap`, `/admin` render with no console errors (light + dark, desktop + mobile)
- [ ] `/sitemap.xml` is valid XML, `/llms.txt` follows llmstxt.org format
- [ ] Admin: login, create/edit/delete/reorder category & link, password change, Config save
- [ ] With analytics IDs set: banner shows, no third-party requests before Accept, no CSP errors after
