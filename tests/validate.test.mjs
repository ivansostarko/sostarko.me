import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slugify, isHttpUrl, validateCategory, validateLink, validateIdList } from '../src/lib/validate.js';

test('slugify handles diacritics', () => {
  assert.equal(slugify('Open Source projects'), 'open-source-projects');
  assert.equal(slugify('Šoštarko & Đurđa'), 'sostarko-durda');
});

test('isHttpUrl', () => {
  assert.ok(isHttpUrl('https://sostarko.me'));
  assert.ok(!isHttpUrl('javascript:alert(1)'));
  assert.ok(!isHttpUrl('ftp://x.y'));
});

test('validateCategory', () => {
  const ok = validateCategory({ name: 'Games' });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.data.slug, 'games');
  assert.equal(ok.data.kind, 'list');
  assert.ok(validateCategory({ name: '' }).errors.name);
  assert.ok(validateCategory({ name: 'x', kind: 'weird' }).errors.kind);
});

test('validateLink', () => {
  const ok = validateLink({ category_id: 1, title: 'A', url: 'https://a.b', tags: ' x, y ,,z ' });
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.data.tags, 'x,y,z');
  const bad = validateLink({ category_id: 0, title: '', url: 'javascript:alert(1)', github_url: 'nope', icon: 'zzz' });
  assert.ok(bad.errors.category_id && bad.errors.title && bad.errors.url && bad.errors.github_url && bad.errors.icon);
});

test('validateIdList', () => {
  assert.deepEqual(validateIdList([3, 1, 2]), [3, 1, 2]);
  assert.equal(validateIdList([1, 1]), null);
  assert.equal(validateIdList([]), null);
  assert.equal(validateIdList('x'), null);
});
