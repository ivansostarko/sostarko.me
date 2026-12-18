// Data access for categories and links (Cloudflare D1).

const NOW = "strftime('%Y-%m-%dT%H:%M:%SZ','now')";

/** Group flat link rows under their categories. */
function group(categories, links) {
  const byId = new Map(categories.map((c) => [c.id, { ...c, links: [] }]));
  for (const link of links) byId.get(link.category_id)?.links.push(link);
  return [...byId.values()];
}

const splitTags = (link) => ({ ...link, tags: link.tags ? link.tags.split(',').filter(Boolean) : [] });

/** Visible categories with visible links, in display order. Empty categories are dropped. */
export async function getPublicData(env) {
  const [cats, links, meta, cfg] = await env.DB.batch([
    env.DB.prepare(
      'SELECT id, name, slug, description, kind FROM categories WHERE is_visible = 1 ORDER BY sort_order, id'
    ),
    env.DB.prepare(
      `SELECT l.id, l.category_id, l.title, l.url, l.description, l.github_url, l.icon, l.tags
       FROM links l JOIN categories c ON c.id = l.category_id
       WHERE l.is_visible = 1 AND c.is_visible = 1
       ORDER BY l.sort_order, l.id`
    ),
    env.DB.prepare(
      `SELECT MAX(ts) AS updated_at FROM (
         SELECT MAX(updated_at) AS ts FROM categories UNION ALL SELECT MAX(updated_at) FROM links)`
    ),
    configStatement(env),
  ]);
  const grouped = group(cats.results, links.results.map(splitTags)).filter((c) => c.links.length > 0);
  return {
    sections: grouped.filter((c) => c.kind === 'list'),
    social: grouped.filter((c) => c.kind === 'social').flatMap((c) => c.links.map((l) => ({ ...l, category: c.name }))),
    updatedAt: meta.results[0]?.updated_at || null,
    config: rowsToConfig(cfg.results),
  };
}

// ---------- Site config (Admin → Config) ----------

export const CONFIG_KEYS = ['ga_measurement_id', 'clarity_project_id', 'analytics_consent'];

function configStatement(env) {
  return env.DB.prepare(
    `SELECT key, value FROM settings WHERE key IN (${CONFIG_KEYS.map((_, i) => `?${i + 1}`).join(', ')})`
  ).bind(...CONFIG_KEYS);
}

function rowsToConfig(rows = []) {
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    ga_measurement_id: map.ga_measurement_id || '',
    clarity_project_id: map.clarity_project_id || '',
    // Consent banner defaults to ON when the key is missing.
    analytics_consent: map.analytics_consent === undefined ? true : map.analytics_consent === '1',
  };
}

export async function getConfig(env) {
  const { results } = await configStatement(env).all();
  return rowsToConfig(results);
}

export async function saveConfig(env, cfg) {
  const upsert = (key, value) =>
    env.DB.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?1, ?2, ${NOW})
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).bind(key, value);
  await env.DB.batch([
    upsert('ga_measurement_id', cfg.ga_measurement_id),
    upsert('clarity_project_id', cfg.clarity_project_id),
    upsert('analytics_consent', cfg.analytics_consent ? '1' : '0'),
  ]);
  return getConfig(env);
}

/** Everything (including hidden) for the admin panel. */
export async function getAdminData(env) {
  const [cats, links] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM categories ORDER BY sort_order, id'),
    env.DB.prepare('SELECT * FROM links ORDER BY sort_order, id'),
  ]);
  return { categories: cats.results, links: links.results };
}

// ---------- Categories ----------

export async function createCategory(env, c) {
  const max = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM categories').first();
  const sort = c.sort_order || (max?.m || 0) + 10;
  return env.DB.prepare(
    `INSERT INTO categories (name, slug, description, kind, sort_order, is_visible)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6) RETURNING *`
  )
    .bind(c.name, c.slug, c.description, c.kind, sort, c.is_visible)
    .first();
}

export async function updateCategory(env, id, c) {
  return env.DB.prepare(
    `UPDATE categories SET name = ?1, slug = ?2, description = ?3, kind = ?4, sort_order = ?5,
       is_visible = ?6, updated_at = ${NOW}
     WHERE id = ?7 RETURNING *`
  )
    .bind(c.name, c.slug, c.description, c.kind, c.sort_order, c.is_visible, id)
    .first();
}

export async function deleteCategory(env, id) {
  // Links are removed by ON DELETE CASCADE; delete explicitly too in case foreign keys are off.
  const [, res] = await env.DB.batch([
    env.DB.prepare('DELETE FROM links WHERE category_id = ?1').bind(id),
    env.DB.prepare('DELETE FROM categories WHERE id = ?1').bind(id),
  ]);
  return res.meta.changes > 0;
}

export async function slugTaken(env, slug, exceptId = 0) {
  const row = await env.DB.prepare('SELECT id FROM categories WHERE slug = ?1 AND id != ?2').bind(slug, exceptId).first();
  return Boolean(row);
}

// ---------- Links ----------

export async function categoryExists(env, id) {
  return Boolean(await env.DB.prepare('SELECT 1 AS ok FROM categories WHERE id = ?1').bind(id).first());
}

export async function createLink(env, l) {
  const max = await env.DB.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM links WHERE category_id = ?1')
    .bind(l.category_id)
    .first();
  const sort = l.sort_order || (max?.m || 0) + 10;
  return env.DB.prepare(
    `INSERT INTO links (category_id, title, url, description, github_url, icon, tags, sort_order, is_visible)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9) RETURNING *`
  )
    .bind(l.category_id, l.title, l.url, l.description, l.github_url, l.icon, l.tags, sort, l.is_visible)
    .first();
}

export async function updateLink(env, id, l) {
  return env.DB.prepare(
    `UPDATE links SET category_id = ?1, title = ?2, url = ?3, description = ?4, github_url = ?5, icon = ?6,
       tags = ?7, sort_order = ?8, is_visible = ?9, updated_at = ${NOW}
     WHERE id = ?10 RETURNING *`
  )
    .bind(l.category_id, l.title, l.url, l.description, l.github_url, l.icon, l.tags, l.sort_order, l.is_visible, id)
    .first();
}

export async function deleteLink(env, id) {
  const res = await env.DB.prepare('DELETE FROM links WHERE id = ?1').bind(id).run();
  return res.meta.changes > 0;
}

// ---------- Ordering ----------

/** Rewrite sort_order for the given ids (in order) in steps of 10. */
export async function reorder(env, table, ids) {
  if (!['categories', 'links'].includes(table)) throw new Error('bad table');
  const stmts = ids.map((id, i) =>
    env.DB.prepare(`UPDATE ${table} SET sort_order = ?1, updated_at = ${NOW} WHERE id = ?2`).bind((i + 1) * 10, id)
  );
  await env.DB.batch(stmts);
}
