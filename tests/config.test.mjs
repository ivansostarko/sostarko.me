import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateConfig } from '../src/lib/validate.js';
import { buildCsp } from '../src/lib/http.js';
import { renderHome } from '../src/render/home.js';

const env = { SITE_URL: 'https://sostarko.me', SITE_NAME: 'Test' };
const base = { sections: [], social: [], updatedAt: null };

test('validateConfig accepts valid IDs and normalizes case', () => {
  const { errors, data } = validateConfig({ ga_measurement_id: ' g-abc123xyz9 ', clarity_project_id: 'ABCD1234EF', analytics_consent: false });
  assert.deepEqual(errors, {});
  assert.deepEqual(data, { ga_measurement_id: 'G-ABC123XYZ9', clarity_project_id: 'abcd1234ef', analytics_consent: false });
});

test('validateConfig allows empty (disabled) and rejects junk', () => {
  assert.deepEqual(validateConfig({}).errors, {});
  assert.equal(validateConfig({}).data.analytics_consent, true);
  const { errors } = validateConfig({ ga_measurement_id: 'UA-1234-1', clarity_project_id: '<script>' });
  assert.ok(errors.ga_measurement_id && errors.clarity_project_id);
});

test('CSP only opens analytics origins when configured', () => {
  assert.ok(!buildCsp({}).includes('googletagmanager'));
  assert.ok(!buildCsp({}).includes('clarity'));
  const both = buildCsp({ ga_measurement_id: 'G-X1234', clarity_project_id: 'abc123' });
  assert.match(both, /script-src 'self' https:\/\/\*\.googletagmanager\.com https:\/\/\*\.clarity\.ms/);
  assert.ok(both.includes('connect-src') && both.includes('https://c.bing.com'));
});

test('page includes analytics loader + consent banner only when configured', () => {
  const off = renderHome(env, { ...base, config: { ga_measurement_id: '', clarity_project_id: '', analytics_consent: true } });
  assert.ok(!off.includes('analytics.js') && !off.includes('id="consent"'));
  const on = renderHome(env, { ...base, config: { ga_measurement_id: 'G-ABC1234', clarity_project_id: 'abcd1234ef', analytics_consent: true } });
  assert.ok(on.includes('data-ga="G-ABC1234"') && on.includes('data-clarity="abcd1234ef"') && on.includes('data-consent="1"'));
  assert.ok(on.includes('id="consent"') && on.includes('Google Analytics and Microsoft Clarity'));
  const noConsent = renderHome(env, { ...base, config: { ga_measurement_id: 'G-ABC1234', clarity_project_id: '', analytics_consent: false } });
  assert.ok(noConsent.includes('data-consent="0"') && !noConsent.includes('id="consent"'));
});
