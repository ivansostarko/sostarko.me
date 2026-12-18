<p align="center">
  <img src="public/assets/logo.svg" width="88" height="88" alt="sostarko.me logo">
</p>

<h1 align="center">sostarko.me</h1>

<p align="center">
  A fast, responsive one-page link hub — official website, open-source projects and games —<br>
  running on <strong>Cloudflare Workers</strong> with a <strong>Cloudflare D1</strong> database and a built-in admin panel.
</p>

<p align="center">
  <a href="https://sostarko.me">Live site</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#deploy-to-cloudflare">Deploy</a> ·
  <a href="#admin-panel">Admin</a> ·
  <a href="LICENSE">MIT License</a>
</p>

---

## Features

- **One-pager** with categories, cards, tags, live links and GitHub source links
- **Light / dark / auto theme** — switch in the footer, remembered per browser, no flash on load
- **Fully responsive** — mobile-first layout, sticky header with section navigation
- **Admin panel** at `/admin` — create, edit, hide, reorder and delete categories and links; change password with a built-in strong-password generator
- **Analytics config** — add Google Analytics 4 and Microsoft Clarity IDs in *Admin → Config*, with an optional GDPR cookie-consent banner
- **Server-side rendered** from D1 for instant first paint and great SEO
- **SEO** — canonical URLs, Open Graph + Twitter cards, JSON-LD (`WebSite`, `Person`, `ItemList` / `SoftwareSourceCode`), `robots.txt`
- **Sitemaps** — human-readable `/sitemap` page and `/sitemap.xml` for Google
- **[llms.txt](https://llmstxt.org/)** — `/llms.txt` and `/llms-full.txt` for AI assistants
- **PWA** — web manifest, maskable icons, service worker with offline fallback
- **Vector logo** (SVG) plus generated PNG icons and an Open Graph image
- **Secure by default** — PBKDF2 password hashing, HttpOnly/SameSite session cookies, CSRF protection, login throttling, strict CSP
- **Zero runtime dependencies**, no build step — plain ES modules
- **Free tier friendly** — Workers + D1 free plans are plenty

## Tech stack

| Layer      | Choice |
|------------|--------|
| Runtime    | Cloudflare Workers (with Static Assets) |
| Database   | Cloudflare D1 (SQLite) |
| Frontend   | Server-rendered HTML, vanilla CSS & JS |
| Admin      | Vanilla JS single page at `/admin` |
| Tooling    | Wrangler, Make, `node:test` |

## Project structure

```
.
├── src/
│   ├── index.js            # Worker entry: router, admin API, asset fallback
│   ├── lib/
│   │   ├── auth.js         # login, sessions, throttling, CSRF
│   │   ├── db.js           # D1 queries
│   │   ├── http.js         # responses, escaping, security headers
│   │   ├── password.js     # PBKDF2 hashing + password generator (Workers & Node)
│   │   └── validate.js     # input validation
│   └── render/
│       ├── home.js         # one-pager, /sitemap page, 404, JSON-LD
│       ├── layout.js       # <head>, header, footer, logo
│       ├── icons.js        # inline SVG icon set
│       └── seo.js          # sitemap.xml, robots.txt, llms.txt
├── public/                 # static assets (served by Workers Static Assets)
│   ├── admin/              # admin UI (index.html, admin.js, admin.css)
│   ├── assets/             # styles.css, app.js, theme-init.js, analytics.js, logo.svg
│   ├── icons/              # PWA icons
│   ├── manifest.webmanifest, sw.js, offline.html, favicon.svg, og-image.png
├── migrations/            # 0001_init.sql, 0002_config_defaults.sql
├── seed/seed.sql
├── scripts/                # generate-password.mjs, build-icons.sh
├── design/                 # SVG sources for OG image and maskable icon
├── tests/                  # unit tests (node:test)
├── Makefile
├── wrangler.jsonc
└── CLAUDE.md               # instructions for AI coding assistants
```

## Quick start

**Requirements:** Node.js 20+, npm, make. A Cloudflare account is only needed to deploy.

```bash
git clone https://github.com/ivansostarko/sostarko.me.git
cd sostarko.me
make setup      # npm install + local migrations + seed data + generates an admin password
make dev        # http://localhost:8787  (admin: http://localhost:8787/admin)
```

`make setup` prints a generated admin password **once** — copy it. Lost it? Run `make password` again.

Run `make` (or `make help`) to see every available command.

## Deploy to Cloudflare

```bash
make login                 # authenticate Wrangler with your Cloudflare account
make db-create             # creates the D1 database and prints its database_id
```

Paste the printed `database_id` into `wrangler.jsonc` (`d1_databases[0].database_id`), then:

```bash
make migrate-remote        # create tables in production
make seed ENV=remote       # load the initial content (once)
make password ENV=remote   # generate the production admin password
make deploy                # test + migrate + deploy the Worker
```

**Custom domain:** uncomment the `routes` block in `wrangler.jsonc` (your zone must be on Cloudflare), or add the domain in the dashboard under *Workers & Pages → sostarko-me → Settings → Domains & Routes*. Update `SITE_URL` in `vars` if you use a different domain.

### GitHub Actions

`.github/workflows/ci.yml` runs the tests on every push and pull request. On pushes to `main` it also deploys, if these repository secrets are set:

| Secret | Value |
|--------|-------|
| `CLOUDFLARE_API_TOKEN` | API token with *Workers Scripts: Edit* and *D1: Edit* |
| `CLOUDFLARE_ACCOUNT_ID` | Your Cloudflare account ID |

## Configuration

Public site settings live in `wrangler.jsonc` → `vars`:

| Variable | Purpose |
|----------|---------|
| `SITE_URL` | Canonical origin, used in canonical tags, sitemap, llms.txt |
| `SITE_NAME` | Owner name shown in the hero, footer and JSON-LD |
| `SITE_TITLE` | `<title>` of the home page |
| `SITE_DESCRIPTION` | Meta description, OG description, llms.txt summary |
| `SITE_TAGLINE` | Hero subtitle |
| `GITHUB_REPO` | "Source code" link in the footer |

No secrets are required. The admin password hash is stored in D1 (`settings` table).

## Admin panel

Open `/admin` and sign in with the admin password.

- **Categories** — name, slug (used as the `#anchor`), description, visibility and *display as*:
  - *Section of cards* — a regular section on the page
  - *Social icons* — links rendered as icon buttons in the hero and footer (GitHub, LinkedIn, …)
- **Links** — title, URL, optional GitHub URL, description, icon, tags (comma separated, up to 6), visibility
- **Ordering** — ▲ / ▼ buttons for categories and links
- **Password** — change it any time; *Generate strong password* creates a 24-character random password

### Config (analytics)

*Admin → Config* (`/admin#config`) holds site-wide settings:

| Field | Example | Where to find it |
|-------|---------|------------------|
| GA4 measurement ID | `G-ABC123XYZ9` | Google Analytics → Admin → Data streams → web stream |
| Clarity project ID | `abcd1234ef` | Clarity → Settings → Overview |
| Ask visitors for consent | on (default) | — |

- Leave a field empty to disable that integration — nothing is loaded and the CSP stays locked to `'self'`.
- When an ID is set, the Content-Security-Policy automatically allows only that provider's domains.
- With consent on, visitors see an **Accept / Decline** banner and a **Cookie settings** link in the footer; no analytics script loads until they accept. Recommended for EU visitors (GDPR / ePrivacy).
- Values are stored in the D1 `settings` table (`ga_measurement_id`, `clarity_project_id`, `analytics_consent`); defaults come from `migrations/0002_config_defaults.sql`.

Password management from the terminal:

```bash
make password                         # random password, local DB
make password ENV=remote              # random password, production DB
make password-set PASSWORD='my-long-passphrase' ENV=remote
```

Changing the password signs out every session.

### Available icons

`github`, `linkedin`, `globe`, `user`, `music`, `code`, `lock`, `layout`, `plane`, `map`, `drone`, `link`, `mail` — defined in `src/render/icons.js`.

## Endpoints

| Path | Description |
|------|-------------|
| `/` | One-pager |
| `/sitemap` | Human-readable sitemap |
| `/sitemap.xml` | XML sitemap for search engines |
| `/robots.txt` | Crawler rules |
| `/llms.txt`, `/llms-full.txt` | Site index for LLMs |
| `/api/links` | Public JSON of visible categories and links |
| `/manifest.webmanifest`, `/sw.js` | PWA |
| `/admin` | Admin UI (noindex) |
| `/api/admin/*` | Admin API (session + CSRF protected) |

## Database

Schema: `migrations/0001_init.sql` (+ `0002_config_defaults.sql`) — tables `categories`, `links`, `settings`, `sessions`, `login_attempts`.

```bash
make migration-new NAME=add_featured_flag   # create a new migration
make migrate                                 # apply locally (ENV=remote for production)
make db-query SQL="SELECT title, url FROM links"
make reset-local                             # wipe and rebuild the local DB
```

`seed/seed.sql` replaces all categories and links — it never touches the admin password.

## Development

```bash
make test       # unit tests
make check      # syntax check + wrangler dry-run build
make icons      # re-render PNG icons / OG image from SVG (needs rsvg-convert)
```

After changing CSS/JS, bump `ASSET_VERSION` in `src/render/layout.js` and `VERSION` in `public/sw.js` so browsers and the service worker pick up the new files.

## Security

- Passwords are hashed with PBKDF2-SHA256 (100,000 iterations, random salt); plain passwords are never stored
- Sessions are random 256-bit tokens; only their SHA-256 is stored in D1; cookies are `HttpOnly`, `SameSite=Strict`, `Secure` (`__Host-` prefix) on HTTPS
- State-changing admin requests require a custom header and same-origin `Origin` (CSRF)
- 5 failed logins per IP per 15 minutes, then throttled
- Strict Content-Security-Policy, `X-Frame-Options: DENY`, HSTS on HTTPS, `noindex` on admin
- All user content is HTML-escaped on render; URLs must be `http(s)`

Found a vulnerability? Please open a private security advisory on GitHub instead of a public issue.

## Contributing

Issues and pull requests are welcome. Please run `make test` before submitting, and keep the project dependency-free at runtime.

## License

[MIT](LICENSE) © Ivan Šoštarko
