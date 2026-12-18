// Shared HTML shell: <head> (SEO, PWA, theme), header and footer.

import { escapeHtml as e, safeJsonForScript } from '../lib/http.js';
import { icon } from './icons.js';

export const ASSET_VERSION = '1.1.0';

export function siteConfig(env) {
  const url = (env.SITE_URL || 'https://sostarko.me').replace(/\/+$/, '');
  return {
    url,
    name: env.SITE_NAME || 'Ivan Šoštarko',
    title: env.SITE_TITLE || 'sostarko.me',
    description: env.SITE_DESCRIPTION || '',
    tagline: env.SITE_TAGLINE || '',
    repo: env.GITHUB_REPO || 'https://github.com/ivansostarko/sostarko.me',
    host: new URL(url).host,
  };
}

/** The logo mark as inline SVG (same artwork as /assets/logo.svg). */
export function logoMark(size = 36, extraClass = '') {
  return `<svg class="logo-mark ${extraClass}" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="lg-${size}" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#6366f1"/>
    </linearGradient>
  </defs>
  <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#lg-${size})"/>
  <path d="M42 19.5c-2.6-2.4-6-3.5-10-3.5-6.6 0-11 3.5-11 8.6 0 11.4 22 6.6 22 15.6 0 4.2-4 7.3-10.4 7.3-4.6 0-8.3-1.6-11.1-4.4" fill="none" stroke="#fff" stroke-width="5.2" stroke-linecap="round"/>
  <circle cx="44.5" cy="19" r="3.6" fill="#fff"/>
  <circle cx="19.5" cy="45" r="3.6" fill="#fff"/>
</svg>`;
}

/**
 * Render a full HTML document.
 * @param {object} opts
 */
/** True when at least one analytics integration is configured. */
export function analyticsEnabled(config) {
  return Boolean(config && (config.ga_measurement_id || config.clarity_project_id));
}

/** <script> tag that loads /assets/analytics.js with the configured IDs (no inline JS — CSP safe). */
function analyticsScript(config) {
  if (!analyticsEnabled(config)) return '';
  return `<script src="/assets/analytics.js?v=${ASSET_VERSION}" data-ga="${e(config.ga_measurement_id)}" data-clarity="${e(config.clarity_project_id)}" data-consent="${config.analytics_consent ? '1' : '0'}" defer></script>`;
}

/** Cookie consent banner, shown by analytics.js until the visitor chooses. */
function consentBanner(config) {
  if (!analyticsEnabled(config) || !config.analytics_consent) return '';
  const tools = [config.ga_measurement_id && 'Google Analytics', config.clarity_project_id && 'Microsoft Clarity'].filter(Boolean).join(' and ');
  return `<div class="consent" id="consent" role="region" aria-label="Cookie consent" hidden>
  <p><strong>Cookies &amp; analytics.</strong> With your permission this site uses ${e(tools)} to understand how pages are used. No data is collected unless you accept.</p>
  <div class="consent-actions">
    <button class="btn btn-ghost" type="button" data-consent-choice="denied">Decline</button>
    <button class="btn btn-primary" type="button" data-consent-choice="granted">Accept</button>
  </div>
</div>`;
}

export function page(env, { title, description, path = '/', body, jsonLd, noindex = false, bodyClass = '', analytics = null }) {
  const site = siteConfig(env);
  const canonical = site.url + path;
  const fullTitle = title ? `${title}` : site.title;
  const desc = description || site.description;
  const og = `${site.url}/og-image.png`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(fullTitle)}</title>
<meta name="description" content="${e(desc)}">
<meta name="author" content="${e(site.name)}">
<meta name="robots" content="${noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}">
<link rel="canonical" href="${e(canonical)}">
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#f7f8fb" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0b0f17" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${e(site.host)}">
<meta property="og:title" content="${e(fullTitle)}">
<meta property="og:description" content="${e(desc)}">
<meta property="og:url" content="${e(canonical)}">
<meta property="og:image" content="${e(og)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${e(site.host)} — ${e(site.name)}">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${e(fullTitle)}">
<meta name="twitter:description" content="${e(desc)}">
<meta name="twitter:image" content="${e(og)}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="sitemap" type="application/xml" href="/sitemap.xml">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="${e(site.host)}">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<script src="/assets/theme-init.js?v=${ASSET_VERSION}"></script>
<link rel="stylesheet" href="/assets/styles.css?v=${ASSET_VERSION}">
${analyticsScript(analytics)}
${jsonLd ? `<script type="application/ld+json">${safeJsonForScript(jsonLd)}</script>` : ''}
</head>
<body class="${e(bodyClass)}">
<a class="skip-link" href="#main">Skip to content</a>
${body}
${consentBanner(analytics)}
<script src="/assets/app.js?v=${ASSET_VERSION}" defer></script>
</body>
</html>`;
}

export function header(env, sections = []) {
  const site = siteConfig(env);
  const nav = sections
    .map((s) => `<a href="/#${e(s.slug)}">${e(s.name)}</a>`)
    .join('');
  return `<header class="site-header" role="banner">
  <div class="container header-inner">
    <a class="brand" href="/" aria-label="${e(site.host)} — home">${logoMark(32)}<span class="brand-text">${e(site.host)}</span></a>
    ${nav ? `<nav class="header-nav" aria-label="Sections">${nav}</nav>` : ''}
  </div>
</header>`;
}

export function socialButtons(social, cls = 'social') {
  if (!social?.length) return '';
  return `<ul class="${cls}" role="list">${social
    .map(
      (s) =>
        `<li><a class="social-btn" href="${e(s.url)}" target="_blank" rel="me noopener" aria-label="${e(s.title)}" title="${e(s.title)}">${icon(s.icon || 'link')}<span class="social-label">${e(s.title)}</span></a></li>`
    )
    .join('')}</ul>`;
}

export function footer(env, social = []) {
  const site = siteConfig(env);
  const year = new Date().getUTCFullYear();
  return `<footer class="site-footer" role="contentinfo">
  <div class="container footer-inner">
    <div class="footer-brand">
      <a class="brand" href="/" aria-label="${e(site.host)} — home">${logoMark(28)}<span class="brand-text">${e(site.host)}</span></a>
      <p class="muted small">© ${year} ${e(site.name)}. Open source under the MIT License.</p>
    </div>
    ${socialButtons(social, 'social social-footer')}
    <nav class="footer-links" aria-label="Footer">
      <a href="/sitemap">Sitemap</a>
      <a href="/sitemap.xml">sitemap.xml</a>
      <a href="/llms.txt">llms.txt</a>
      <a href="${e(site.repo)}" target="_blank" rel="noopener">Source code</a>
      <button class="link-btn" type="button" data-consent-open hidden>Cookie settings</button>
    </nav>
    <fieldset class="theme-switch" aria-label="Color theme">
      <legend class="sr-only">Color theme</legend>
      <label title="Light theme"><input type="radio" name="theme" value="light">${icon('sun')}<span>Light</span></label>
      <label title="Match system"><input type="radio" name="theme" value="system">${icon('monitor')}<span>Auto</span></label>
      <label title="Dark theme"><input type="radio" name="theme" value="dark">${icon('moon')}<span>Dark</span></label>
    </fieldset>
  </div>
</footer>
<a class="to-top" href="#top" aria-label="Back to top">${icon('arrowUp')}</a>`;
}
