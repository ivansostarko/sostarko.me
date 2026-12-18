import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderHome } from '../src/render/home.js';
import { llmsTxt, sitemapXml } from '../src/render/seo.js';
import { escapeHtml } from '../src/lib/http.js';

const env = { SITE_URL: 'https://sostarko.me', SITE_NAME: 'Test', SITE_TITLE: 'T', SITE_DESCRIPTION: 'D' };
const data = {
  sections: [{ id: 1, name: 'Projects', slug: 'projects', description: '', kind: 'list', links: [
    { id: 1, category_id: 1, title: '<script>x</script>', url: 'https://a.b/', description: 'desc', github_url: 'https://github.com/a/b', icon: 'code', tags: ['A'] },
  ] }],
  social: [{ id: 2, title: 'GitHub', url: 'https://github.com/x', icon: 'github', description: '' }],
  updatedAt: '2026-12-18T10:00:00Z',
};

test('escapeHtml', () => {
  assert.equal(escapeHtml(`<a href="x">'&`), '&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
});

test('home escapes content and includes SEO', () => {
  const html = renderHome(env, data);
  assert.ok(!html.includes('<script>x</script>'));
  assert.ok(html.includes('&lt;script&gt;x&lt;/script&gt;'));
  assert.ok(html.includes('rel="canonical" href="https://sostarko.me/"'));
  assert.ok(html.includes('application/ld+json'));
  assert.ok(html.includes('class="theme-switch"'));
});

test('llms.txt format', () => {
  const txt = llmsTxt(env, data);
  assert.match(txt, /^# sostarko\.me\n\n> D/);
  assert.ok(txt.includes('## Projects'));
  assert.ok(txt.includes('Source: https://github.com/a/b'));
});

test('sitemap.xml', () => {
  const x = sitemapXml(env, data);
  assert.ok(x.includes('<loc>https://sostarko.me/</loc>'));
  assert.ok(x.includes('<lastmod>2026-12-18</lastmod>'));
});
