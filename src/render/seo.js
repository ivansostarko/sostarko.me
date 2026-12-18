// Machine-readable outputs: sitemap.xml, robots.txt, llms.txt, llms-full.txt.

import { escapeXml } from '../lib/http.js';
import { siteConfig } from './layout.js';

export function sitemapXml(env, data) {
  const site = siteConfig(env);
  const lastmod = (data.updatedAt || new Date().toISOString()).slice(0, 10);
  const urls = [
    { loc: `${site.url}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${site.url}/sitemap`, priority: '0.5', changefreq: 'monthly' },
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
}

export function robotsTxt(env) {
  const site = siteConfig(env);
  return `# ${site.host}
User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/admin/

Sitemap: ${site.url}/sitemap.xml
`;
}

const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();
// Markdown-safe link text
const md = (s) => oneLine(s).replace(/([\[\]])/g, '\\$1');

/** llms.txt — https://llmstxt.org/ */
export function llmsTxt(env, data) {
  const site = siteConfig(env);
  const lines = [
    `# ${site.host}`,
    '',
    `> ${oneLine(site.description)}`,
    '',
    `${site.host} is the link hub of ${site.name}. It lists the official website and portfolio, open-source projects and open-source games, each with a live URL and, where available, its GitHub repository.`,
    '',
  ];
  for (const s of data.sections) {
    lines.push(`## ${s.name}`, '');
    for (const l of s.links) {
      const src = l.github_url ? ` Source: ${l.github_url}` : '';
      lines.push(`- [${md(l.title)}](${l.url}): ${oneLine(l.description)}${src}`);
    }
    lines.push('');
  }
  if (data.social.length) {
    lines.push('## Profiles', '');
    for (const p of data.social) lines.push(`- [${md(p.title)}](${p.url}): ${oneLine(p.description)}`);
    lines.push('');
  }
  lines.push('## Optional', '');
  lines.push(`- [Full details](${site.url}/llms-full.txt): Every link with category, tags and repository.`);
  lines.push(`- [Sitemap](${site.url}/sitemap.xml): XML sitemap of this site.`);
  lines.push(`- [Source code of this site](${site.repo}): Cloudflare Workers + D1, MIT licensed.`);
  lines.push('');
  return lines.join('\n');
}

export function llmsFullTxt(env, data) {
  const site = siteConfig(env);
  const lines = [
    `# ${site.host} — full index`,
    '',
    `> ${oneLine(site.description)}`,
    '',
    `Owner: ${site.name}`,
    `Website: ${site.url}/`,
    `Last updated: ${(data.updatedAt || '').slice(0, 10) || 'unknown'}`,
    '',
  ];
  for (const s of data.sections) {
    lines.push(`## ${s.name}`, '');
    if (s.description) lines.push(oneLine(s.description), '');
    for (const l of s.links) {
      lines.push(`### ${oneLine(l.title)}`, '');
      lines.push(`- URL: ${l.url}`);
      if (l.github_url) lines.push(`- Source code: ${l.github_url}`);
      if (l.tags?.length) lines.push(`- Tags: ${l.tags.join(', ')}`);
      lines.push('', oneLine(l.description), '');
    }
  }
  if (data.social.length) {
    lines.push('## Profiles', '');
    for (const p of data.social) lines.push(`- ${p.title}: ${p.url}`);
    lines.push('');
  }
  return lines.join('\n');
}
