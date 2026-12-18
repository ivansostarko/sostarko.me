// sostarko.me — Cloudflare Worker entry point.
// Renders the one-pager from D1, serves SEO/LLM files, the admin API, and static assets.

import { html, text, xml, json, jsonError, readJson, withSecurityHeaders, buildCsp } from './lib/http.js';
import { getPublicData, getAdminData, createCategory, updateCategory, deleteCategory, slugTaken, categoryExists, createLink, updateLink, deleteLink, reorder, getConfig, saveConfig } from './lib/db.js';
import { login, logout, isAuthenticated, passesCsrf, getPasswordHash, setPassword, revokeAllSessions, MIN_PASSWORD_LENGTH } from './lib/auth.js';
import { verifyPassword } from './lib/password.js';
import { validateCategory, validateLink, validateIdList, validateConfig, hasErrors } from './lib/validate.js';
import { renderHome, renderSitemapPage, renderNotFound } from './render/home.js';
import { sitemapXml, robotsTxt, llmsTxt, llmsFullTxt } from './render/seo.js';
import { ICON_KEYS } from './render/icons.js';

const PAGE_CACHE = 'public, max-age=60, stale-while-revalidate=600';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const isAdmin = url.pathname === '/admin' || url.pathname.startsWith('/admin/') || url.pathname.startsWith('/api/admin');
    try {
      const res = await route(request, env, ctx, url);
      return withSecurityHeaders(res, { admin: isAdmin, secure: url.protocol === 'https:' });
    } catch (err) {
      console.error('Unhandled error', err?.stack || err);
      const missingSchema = /no such table/i.test(String(err?.message));
      const message = missingSchema ? 'Database is not migrated. Run `make migrate-local` or `make migrate-remote`.' : 'Internal server error';
      const res = url.pathname.startsWith('/api/')
        ? jsonError(500, message)
        : html(`<!doctype html><meta charset="utf-8"><title>Error</title><p>${message}</p>`, { status: 500 });
      return withSecurityHeaders(res, { admin: isAdmin, secure: url.protocol === 'https:' });
    }
  },
};

async function route(request, env, ctx, url) {
  const { pathname } = url;
  const method = request.method.toUpperCase();

  // Normalize trailing slashes (except root and /admin/).
  if (pathname.length > 1 && pathname.endsWith('/') && !pathname.startsWith('/admin') && (method === 'GET' || method === 'HEAD')) {
    return Response.redirect(url.origin + pathname.replace(/\/+$/, '') + url.search, 301);
  }

  if (pathname.startsWith('/api/admin')) return adminApi(request, env, url, method);

  if (method === 'GET' || method === 'HEAD') {
    switch (pathname) {
      case '/': {
        const data = await getPublicData(env);
        return html(renderHome(env, data), { headers: pageHeaders(data.config) });
      }
      case '/sitemap': {
        const data = await getPublicData(env);
        return html(renderSitemapPage(env, data), { headers: pageHeaders(data.config) });
      }
      case '/sitemap.xml':
        return xml(sitemapXml(env, await getPublicData(env)), { headers: { 'Cache-Control': 'public, max-age=3600' } });
      case '/robots.txt':
        return text(robotsTxt(env), { headers: { 'Cache-Control': 'public, max-age=86400' } });
      case '/llms.txt':
        return text(llmsTxt(env, await getPublicData(env)), { headers: { 'Cache-Control': 'public, max-age=3600' } });
      case '/llms-full.txt':
        return text(llmsFullTxt(env, await getPublicData(env)), { headers: { 'Cache-Control': 'public, max-age=3600' } });
      case '/api/links': {
        const data = await getPublicData(env);
        return json(data, { headers: { 'Cache-Control': 'public, max-age=60', 'Access-Control-Allow-Origin': '*' } });
      }
      case '/admin':
      case '/admin/':
        return env.ASSETS.fetch(new Request(new URL('/admin/index.html', url), request));
      case '/index.html':
        return Response.redirect(url.origin + '/', 301);
    }
  }

  // Static assets from ./public
  const asset = await env.ASSETS.fetch(request);
  if (asset.status === 404) {
    const config = await getConfig(env).catch(() => null);
    return html(renderNotFound(env, config), { status: 404, headers: { 'Content-Security-Policy': buildCsp(config || {}) } });
  }
  return withAssetCaching(asset, pathname);
}

/** Headers for server-rendered pages; CSP allows only the analytics that are configured. */
function pageHeaders(config) {
  return { 'Cache-Control': PAGE_CACHE, 'Content-Security-Policy': buildCsp(config) };
}

function withAssetCaching(asset, pathname) {
  const res = new Response(asset.body, asset);
  if (pathname === '/sw.js' || pathname === '/manifest.webmanifest') {
    res.headers.set('Cache-Control', 'no-cache');
  } else if (pathname.startsWith('/assets/') || pathname.startsWith('/icons/') || pathname.startsWith('/admin/')) {
    // Versioned via ?v= query string; admin assets kept short.
    res.headers.set('Cache-Control', pathname.startsWith('/admin/') ? 'no-cache' : 'public, max-age=604800');
  }
  if (pathname === '/manifest.webmanifest') res.headers.set('Content-Type', 'application/manifest+json');
  return res;
}

// ---------------------------------------------------------------------------
// Admin API
// ---------------------------------------------------------------------------

async function adminApi(request, env, url, method) {
  const path = url.pathname.replace(/^\/api\/admin/, '') || '/';

  // State-changing requests need CSRF protection, including login.
  if (method !== 'GET' && method !== 'HEAD' && !passesCsrf(request)) {
    return jsonError(403, 'CSRF check failed.');
  }

  if (path === '/login' && method === 'POST') {
    const body = await readJson(request);
    const result = await login(request, env, body?.password);
    if (!result.ok) return jsonError(result.status, result.error);
    return json({ ok: true }, { headers: { 'Set-Cookie': result.cookie } });
  }

  if (path === '/session' && method === 'GET') {
    const [authenticated, hash] = await Promise.all([isAuthenticated(request, env), getPasswordHash(env)]);
    return json({ authenticated, passwordSet: Boolean(hash) });
  }

  if (path === '/logout' && method === 'POST') {
    return json({ ok: true }, { headers: { 'Set-Cookie': await logout(request, env) } });
  }

  // Everything below requires a session.
  if (!(await isAuthenticated(request, env))) return jsonError(401, 'Not authenticated.');

  if (path === '/data' && method === 'GET') {
    return json({ ...(await getAdminData(env)), icons: ICON_KEYS });
  }

  // ----- Categories -----
  if (path === '/categories' && method === 'POST') {
    const { data, errors } = validateCategory(await readJson(request));
    if (!hasErrors(errors) && (await slugTaken(env, data.slug))) errors.slug = 'Slug is already in use.';
    if (hasErrors(errors)) return jsonError(422, 'Validation failed.', errors);
    return json({ category: await createCategory(env, data) }, { status: 201 });
  }

  let m = path.match(/^\/categories\/(\d+)$/);
  if (m) {
    const id = Number(m[1]);
    if (method === 'PUT') {
      const { data, errors } = validateCategory(await readJson(request));
      if (!hasErrors(errors) && (await slugTaken(env, data.slug, id))) errors.slug = 'Slug is already in use.';
      if (hasErrors(errors)) return jsonError(422, 'Validation failed.', errors);
      const category = await updateCategory(env, id, data);
      return category ? json({ category }) : jsonError(404, 'Category not found.');
    }
    if (method === 'DELETE') {
      return (await deleteCategory(env, id)) ? json({ ok: true }) : jsonError(404, 'Category not found.');
    }
  }

  // ----- Links -----
  if (path === '/links' && method === 'POST') {
    const { data, errors } = validateLink(await readJson(request));
    if (!hasErrors(errors) && !(await categoryExists(env, data.category_id))) errors.category_id = 'Category does not exist.';
    if (hasErrors(errors)) return jsonError(422, 'Validation failed.', errors);
    return json({ link: await createLink(env, data) }, { status: 201 });
  }

  m = path.match(/^\/links\/(\d+)$/);
  if (m) {
    const id = Number(m[1]);
    if (method === 'PUT') {
      const { data, errors } = validateLink(await readJson(request));
      if (!hasErrors(errors) && !(await categoryExists(env, data.category_id))) errors.category_id = 'Category does not exist.';
      if (hasErrors(errors)) return jsonError(422, 'Validation failed.', errors);
      const link = await updateLink(env, id, data);
      return link ? json({ link }) : jsonError(404, 'Link not found.');
    }
    if (method === 'DELETE') {
      return (await deleteLink(env, id)) ? json({ ok: true }) : jsonError(404, 'Link not found.');
    }
  }

  // ----- Config (analytics) -----
  if (path === '/config' && method === 'GET') {
    return json({ config: await getConfig(env) });
  }
  if (path === '/config' && method === 'PUT') {
    const { data, errors } = validateConfig(await readJson(request));
    if (hasErrors(errors)) return jsonError(422, 'Validation failed.', errors);
    return json({ config: await saveConfig(env, data) });
  }

  // ----- Ordering -----
  if (path === '/reorder' && method === 'PUT') {
    const body = await readJson(request);
    const table = body?.table;
    const ids = validateIdList(body?.ids);
    if (!['categories', 'links'].includes(table) || !ids) return jsonError(422, 'Provide table (categories|links) and a list of ids.');
    await reorder(env, table, ids);
    return json({ ok: true });
  }

  // ----- Password -----
  if (path === '/password' && method === 'POST') {
    const body = await readJson(request);
    const current = body?.current;
    const next = body?.password;
    const stored = await getPasswordHash(env);
    if (!stored || !(await verifyPassword(String(current || ''), stored))) return jsonError(403, 'Current password is incorrect.');
    if (typeof next !== 'string' || next.length < MIN_PASSWORD_LENGTH || next.length > 256) {
      return jsonError(422, `New password must be ${MIN_PASSWORD_LENGTH}–256 characters.`);
    }
    await setPassword(env, next);
    await revokeAllSessions(env);
    const cookie = await logout(request, env);
    return json({ ok: true, message: 'Password changed. Please sign in again.' }, { headers: { 'Set-Cookie': cookie } });
  }

  return jsonError(404, 'Not found.');
}
