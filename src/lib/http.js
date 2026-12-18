// HTTP helpers: escaping, responses and security headers.

/** Escape a value for safe use in HTML text and attribute values. */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Escape a value for XML (sitemap). */
export const escapeXml = escapeHtml;

/** Serialize JSON for embedding inside <script type="application/ld+json">. */
export function safeJsonForScript(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Content-Security-Policy for public pages. Third-party analytics origins are
 * only allowed when the matching integration is configured in Admin → Config.
 */
export function buildCsp(config = {}) {
  const script = ["'self'"];
  const connect = ["'self'"];
  const img = ["'self'", 'data:'];
  if (config.ga_measurement_id) {
    script.push('https://*.googletagmanager.com');
    connect.push('https://*.google-analytics.com', 'https://*.analytics.google.com', 'https://*.googletagmanager.com');
    img.push('https://*.google-analytics.com', 'https://*.googletagmanager.com');
  }
  if (config.clarity_project_id) {
    script.push('https://*.clarity.ms');
    connect.push('https://*.clarity.ms', 'https://c.bing.com');
    img.push('https://*.clarity.ms', 'https://c.bing.com');
  }
  return [
    "default-src 'self'",
    `script-src ${script.join(' ')}`,
    "style-src 'self'",
    `img-src ${img.join(' ')}`,
    "font-src 'self'",
    `connect-src ${connect.join(' ')}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

const PUBLIC_CSP = buildCsp();

/** Apply baseline security headers to any response. */
export function withSecurityHeaders(response, { admin = false, secure = false } = {}) {
  const res = new Response(response.body, response);
  const h = res.headers;
  h.set('X-Content-Type-Options', 'nosniff');
  h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  h.set('X-Frame-Options', 'DENY');
  h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), interest-cohort=()');
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (secure) h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  const type = h.get('Content-Type') || '';
  if (type.includes('text/html') && !h.has('Content-Security-Policy')) h.set('Content-Security-Policy', PUBLIC_CSP);
  if (admin) {
    h.set('X-Robots-Tag', 'noindex, nofollow');
    h.set('Cache-Control', 'no-store');
  }
  return res;
}

export function html(body, init = {}) {
  return new Response(body, {
    ...init,
    headers: { 'Content-Type': 'text/html; charset=utf-8', ...(init.headers || {}) },
  });
}

export function text(body, init = {}) {
  return new Response(body, {
    ...init,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', ...(init.headers || {}) },
  });
}

export function xml(body, init = {}) {
  return new Response(body, {
    ...init,
    headers: { 'Content-Type': 'application/xml; charset=utf-8', ...(init.headers || {}) },
  });
}

export function json(data, init = {}) {
  return new Response(JSON.stringify(data), {
    ...init,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(init.headers || {}),
    },
  });
}

export function jsonError(status, message, details) {
  return json({ error: message, ...(details ? { details } : {}) }, { status });
}

/** Read a JSON body with a size cap. Returns null on invalid JSON. */
export async function readJson(request, maxBytes = 32 * 1024) {
  const raw = await request.text();
  if (raw.length > maxBytes) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
