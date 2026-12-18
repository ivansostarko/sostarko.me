// Admin authentication: password login, D1-backed sessions, brute-force throttling, CSRF checks.

import { verifyPassword, hashPassword, sha256Hex, randomToken } from './password.js';

const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MINUTES = 15;
export const MIN_PASSWORD_LENGTH = 12;

const COOKIE_SECURE = '__Host-sm_session';
const COOKIE_PLAIN = 'sm_session'; // used on http://localhost during development

function cookieName(request) {
  return new URL(request.url).protocol === 'https:' ? COOKIE_SECURE : COOKIE_PLAIN;
}

function readCookie(request, name) {
  const header = request.headers.get('Cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export function clientIp(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For')?.split(',')[0].trim() || 'unknown';
}

export async function getPasswordHash(env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'admin_password_hash'").first();
  return row?.value || null;
}

export async function setPassword(env, password) {
  const hash = await hashPassword(password);
  await env.DB.prepare(
    `INSERT INTO settings (key, value, updated_at) VALUES ('admin_password_hash', ?1, strftime('%Y-%m-%dT%H:%M:%SZ','now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  )
    .bind(hash)
    .run();
}

async function tooManyAttempts(env, ip) {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM login_attempts
     WHERE ip = ?1 AND created_at > strftime('%Y-%m-%dT%H:%M:%SZ','now', ?2)`
  )
    .bind(ip, `-${ATTEMPT_WINDOW_MINUTES} minutes`)
    .first();
  return (row?.n || 0) >= MAX_FAILED_ATTEMPTS;
}

/**
 * Attempt a login. Returns { ok, status, error?, cookie? }.
 */
export async function login(request, env, password) {
  const ip = clientIp(request);
  if (await tooManyAttempts(env, ip)) {
    return { ok: false, status: 429, error: `Too many failed attempts. Try again in ${ATTEMPT_WINDOW_MINUTES} minutes.` };
  }
  const stored = await getPasswordHash(env);
  if (!stored) {
    return { ok: false, status: 503, error: 'Admin password is not set. Run `make password` first.' };
  }
  const valid = typeof password === 'string' && password.length <= 256 && (await verifyPassword(password, stored));
  if (!valid) {
    await env.DB.prepare('INSERT INTO login_attempts (ip) VALUES (?1)').bind(ip).run();
    return { ok: false, status: 401, error: 'Invalid password.' };
  }

  // Housekeeping: clear this IP's failures and any expired sessions.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM login_attempts WHERE ip = ?1').bind(ip),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < strftime('%Y-%m-%dT%H:%M:%SZ','now')"),
    env.DB.prepare(
      "DELETE FROM login_attempts WHERE created_at < strftime('%Y-%m-%dT%H:%M:%SZ','now','-1 day')"
    ),
  ]);

  const token = randomToken();
  const expires = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
  await env.DB.prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?1, ?2)')
    .bind(await sha256Hex(token), expires)
    .run();

  return { ok: true, status: 200, cookie: buildCookie(request, token, SESSION_TTL_SECONDS) };
}

function buildCookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:';
  return [
    `${cookieName(request)}=${value}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    `Max-Age=${maxAge}`,
    secure ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

export async function logout(request, env) {
  const token = readCookie(request, cookieName(request));
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await sha256Hex(token)).run();
  return buildCookie(request, '', 0);
}

/** Log out every session (used after a password change). */
export async function revokeAllSessions(env) {
  await env.DB.prepare('DELETE FROM sessions').run();
}

/** True when the request carries a valid, unexpired session cookie. */
export async function isAuthenticated(request, env) {
  const token = readCookie(request, cookieName(request));
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  const row = await env.DB.prepare(
    "SELECT 1 AS ok FROM sessions WHERE token_hash = ?1 AND expires_at > strftime('%Y-%m-%dT%H:%M:%SZ','now')"
  )
    .bind(await sha256Hex(token))
    .first();
  return Boolean(row?.ok);
}

/**
 * CSRF protection for state-changing admin requests:
 * same-origin Origin header (when present) + a custom header that cross-site
 * forms cannot send without a CORS preflight.
 */
export function passesCsrf(request) {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return false;
  return request.headers.get('X-Requested-With') === 'sostarko-admin';
}

export { cookieName as _cookieName, readCookie as _readCookie };
