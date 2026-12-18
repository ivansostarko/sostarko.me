// Input validation for admin API payloads.

import { ICON_KEYS } from '../render/icons.js';

export function slugify(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isHttpUrl(value) {
  try {
    const u = new URL(value);
    return (u.protocol === 'https:' || u.protocol === 'http:') && Boolean(u.hostname);
  } catch {
    return false;
  }
}

const str = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());
const bool01 = (v, fallback = 1) => (v === undefined ? fallback : v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);
const int = (v, fallback = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
};

function normalizeTags(value) {
  const list = Array.isArray(value) ? value : String(value || '').split(',');
  return list
    .map((t) => String(t).trim())
    .filter(Boolean)
    .slice(0, 6)
    .map((t) => t.slice(0, 32))
    .join(',');
}

export function validateCategory(input = {}) {
  const errors = {};
  const name = str(input.name);
  const slug = slugify(str(input.slug) || name);
  const description = str(input.description);
  const kind = str(input.kind) || 'list';

  if (!name) errors.name = 'Name is required.';
  else if (name.length > 80) errors.name = 'Name must be 80 characters or fewer.';
  if (!slug) errors.slug = 'Slug could not be generated — use letters or numbers.';
  if (description.length > 300) errors.description = 'Description must be 300 characters or fewer.';
  if (!['list', 'social'].includes(kind)) errors.kind = "Kind must be 'list' or 'social'.";

  return {
    errors,
    data: {
      name,
      slug,
      description,
      kind,
      sort_order: int(input.sort_order, 0),
      is_visible: bool01(input.is_visible, 1),
    },
  };
}

export function validateLink(input = {}) {
  const errors = {};
  const title = str(input.title);
  const url = str(input.url);
  const description = str(input.description);
  const github_url = str(input.github_url);
  const icon = str(input.icon);
  const category_id = int(input.category_id, 0);

  if (!category_id || category_id < 1) errors.category_id = 'Category is required.';
  if (!title) errors.title = 'Title is required.';
  else if (title.length > 120) errors.title = 'Title must be 120 characters or fewer.';
  if (!url) errors.url = 'URL is required.';
  else if (!isHttpUrl(url) || url.length > 500) errors.url = 'URL must be a valid http(s) address.';
  if (github_url && (!isHttpUrl(github_url) || github_url.length > 500)) errors.github_url = 'GitHub URL must be a valid http(s) address.';
  if (description.length > 600) errors.description = 'Description must be 600 characters or fewer.';
  if (icon && !ICON_KEYS.includes(icon)) errors.icon = `Unknown icon. Use one of: ${ICON_KEYS.join(', ')}.`;

  return {
    errors,
    data: {
      category_id,
      title,
      url,
      description,
      github_url,
      icon,
      tags: normalizeTags(input.tags),
      sort_order: int(input.sort_order, 0),
      is_visible: bool01(input.is_visible, 1),
    },
  };
}

export function validateIdList(value) {
  if (!Array.isArray(value) || value.length === 0 || value.length > 500) return null;
  const ids = value.map((v) => int(v, 0));
  if (ids.some((id) => id < 1)) return null;
  if (new Set(ids).size !== ids.length) return null;
  return ids;
}

/** Admin → Config payload. Empty IDs disable the integration. */
export function validateConfig(input = {}) {
  const errors = {};
  const ga = str(input.ga_measurement_id).toUpperCase();
  const clarity = str(input.clarity_project_id).toLowerCase();
  if (ga && !/^G-[A-Z0-9]{4,20}$/.test(ga)) {
    errors.ga_measurement_id = 'Google Analytics ID must look like G-XXXXXXXXXX (GA4 measurement ID).';
  }
  if (clarity && !/^[a-z0-9]{6,20}$/.test(clarity)) {
    errors.clarity_project_id = 'Clarity project ID must be 6–20 letters or digits (e.g. abcd1234ef).';
  }
  return {
    errors,
    data: { ga_measurement_id: ga, clarity_project_id: clarity, analytics_consent: Boolean(bool01(input.analytics_consent, 1)) },
  };
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;
