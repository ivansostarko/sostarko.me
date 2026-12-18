// The one-pager: hero + category sections + footer.

import { escapeHtml as e } from '../lib/http.js';
import { icon } from './icons.js';
import { page, header, footer, logoMark, socialButtons, siteConfig } from './layout.js';

function hostOf(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/+$/, '');
    return u.host.replace(/^www\./, '') + (path && path !== '' ? path : '');
  } catch {
    return url;
  }
}

function card(link, headingLevel = 3) {
  const h = `h${headingLevel}`;
  const tags = link.tags?.length
    ? `<ul class="tags" role="list">${link.tags.map((t) => `<li>${e(t)}</li>`).join('')}</ul>`
    : '';
  const source = link.github_url
    ? `<a class="btn btn-ghost" href="${e(link.github_url)}" target="_blank" rel="noopener" aria-label="Source code of ${e(link.title)} on GitHub">${icon('github')}<span>Source</span></a>`
    : '';
  return `<article class="card" id="link-${link.id}">
  <div class="card-top">
    <span class="card-icon">${icon(link.icon || 'globe')}</span>
    <div class="card-heading">
      <${h} class="card-title"><a class="card-link" href="${e(link.url)}" target="_blank" rel="noopener">${e(link.title)}</a></${h}>
      <p class="card-host">${e(hostOf(link.url))}</p>
    </div>
  </div>
  ${link.description ? `<p class="card-desc">${e(link.description)}</p>` : ''}
  ${tags}
  <div class="card-actions">
    <a class="btn btn-primary" href="${e(link.url)}" target="_blank" rel="noopener" aria-label="Open ${e(link.title)}"><span>Open</span>${icon('external')}</a>
    ${source}
  </div>
</article>`;
}

function section(cat, index) {
  const count = cat.links.length;
  return `<section class="section" id="${e(cat.slug)}" aria-labelledby="h-${e(cat.slug)}">
  <div class="section-head">
    <span class="section-index" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
    <div>
      <h2 id="h-${e(cat.slug)}">${e(cat.name)} <span class="count" aria-label="${count} items">${count}</span></h2>
      ${cat.description ? `<p class="section-desc">${e(cat.description)}</p>` : ''}
    </div>
  </div>
  <div class="grid${count === 1 ? ' grid-single' : ''}">
    ${cat.links.map((l) => card(l)).join('\n')}
  </div>
</section>`;
}

export function buildJsonLd(env, data) {
  const site = siteConfig(env);
  const all = data.sections.flatMap((s) => s.links.map((l) => ({ ...l, section: s.name })));
  const portfolio = all.find((l) => /portfolio|official/i.test(l.section));
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${site.url}/#website`,
        url: `${site.url}/`,
        name: site.host,
        description: site.description,
        inLanguage: 'en',
        author: { '@id': `${site.url}/#person` },
      },
      {
        '@type': 'Person',
        '@id': `${site.url}/#person`,
        name: site.name,
        url: portfolio?.url || `${site.url}/`,
        sameAs: [...new Set([...(data.social || []).map((s) => s.url), ...(portfolio ? [portfolio.url] : [])])],
      },
      {
        '@type': 'ItemList',
        '@id': `${site.url}/#links`,
        name: `${site.name} — projects and links`,
        numberOfItems: all.length,
        itemListElement: all.map((l, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: l.github_url
            ? {
                '@type': 'SoftwareSourceCode',
                name: l.title,
                url: l.url,
                description: l.description,
                codeRepository: l.github_url,
                author: { '@id': `${site.url}/#person` },
              }
            : { '@type': 'WebSite', name: l.title, url: l.url, description: l.description },
        })),
      },
    ],
  };
}

export function renderHome(env, data) {
  const site = siteConfig(env);
  const total = data.sections.reduce((n, s) => n + s.links.length, 0);
  const openSource = data.sections.flatMap((s) => s.links).filter((l) => l.github_url).length;

  const hero = `<section class="hero" id="top" aria-labelledby="hero-title">
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="container hero-inner">
    ${logoMark(88, 'hero-logo')}
    <p class="eyebrow">${e(site.host)}</p>
    <h1 id="hero-title">${e(site.name)}</h1>
    ${site.tagline ? `<p class="lead">${e(site.tagline)}</p>` : ''}
    ${socialButtons(data.social, 'social social-hero')}
    <ul class="stats" role="list">
      <li><strong>${total}</strong> links</li>
      <li><strong>${openSource}</strong> open source</li>
      <li><strong>${data.sections.length}</strong> categories</li>
    </ul>
  </div>
</section>`;

  const body = `${header(env, data.sections)}
<main id="main">
${hero}
<div class="container sections">
${data.sections.length ? data.sections.map(section).join('\n') : '<p class="empty">Nothing here yet — add categories and links in the admin panel.</p>'}
</div>
</main>
${footer(env, data.social)}`;

  return page(env, { title: site.title, description: site.description, path: '/', body, jsonLd: buildJsonLd(env, data), analytics: data.config });
}

export function renderSitemapPage(env, data) {
  const site = siteConfig(env);
  const list = data.sections
    .map(
      (s) => `<section class="sitemap-group" aria-labelledby="sm-${e(s.slug)}">
  <h2 id="sm-${e(s.slug)}"><a href="/#${e(s.slug)}">${e(s.name)}</a></h2>
  <ul role="list">${s.links
    .map(
      (l) =>
        `<li><a href="${e(l.url)}" target="_blank" rel="noopener">${e(l.title)}</a>${
          l.github_url ? ` <span class="muted">·</span> <a class="muted" href="${e(l.github_url)}" target="_blank" rel="noopener">source</a>` : ''
        }${l.description ? `<p class="muted small">${e(l.description)}</p>` : ''}</li>`
    )
    .join('')}</ul>
</section>`
    )
    .join('\n');

  const social = data.social.length
    ? `<section class="sitemap-group" aria-labelledby="sm-social"><h2 id="sm-social">Profiles</h2><ul role="list">${data.social
        .map((s) => `<li><a href="${e(s.url)}" target="_blank" rel="me noopener">${e(s.title)}</a></li>`)
        .join('')}</ul></section>`
    : '';

  const pages = `<section class="sitemap-group" aria-labelledby="sm-pages"><h2 id="sm-pages">This site</h2><ul role="list">
  <li><a href="/">Home</a></li>
  <li><a href="/sitemap">Sitemap</a></li>
  <li><a href="/sitemap.xml">sitemap.xml</a> <span class="muted small">— for search engines</span></li>
  <li><a href="/llms.txt">llms.txt</a> <span class="muted small">— for AI assistants</span></li>
  <li><a href="/llms-full.txt">llms-full.txt</a></li>
</ul></section>`;

  const body = `${header(env, [])}
<main id="main" class="container page">
  <nav class="breadcrumbs" aria-label="Breadcrumb"><a href="/">Home</a><span aria-hidden="true">/</span><span aria-current="page">Sitemap</span></nav>
  <h1>Sitemap</h1>
  <p class="lead">Every page and link on ${e(site.host)}.</p>
  <div class="sitemap-grid">${pages}${list}${social}</div>
</main>
${footer(env, data.social)}`;

  return page(env, {
    title: `Sitemap — ${site.host}`,
    description: `All pages and links on ${site.host}.`,
    path: '/sitemap',
    body,
    analytics: data.config,
  });
}

export function renderNotFound(env, config = null) {
  const body = `${header(env, [])}
<main id="main" class="container page page-center">
  ${logoMark(72)}
  <h1>Page not found</h1>
  <p class="lead">The page you are looking for doesn’t exist or has moved.</p>
  <p><a class="btn btn-primary" href="/">Back to home</a></p>
</main>
${footer(env, [])}`;
  return page(env, { title: 'Page not found', path: '/404', body, noindex: true, analytics: config });
}
