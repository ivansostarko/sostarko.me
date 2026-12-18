import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, generatePassword, sha256Hex } from '../src/lib/password.js';

test('hash + verify round trip', async () => {
  const hash = await hashPassword('correct horse battery staple');
  assert.match(hash, /^pbkdf2\$sha256\$100000\$/);
  assert.equal(await verifyPassword('correct horse battery staple', hash), true);
  assert.equal(await verifyPassword('wrong password', hash), false);
});

test('verify rejects malformed hashes', async () => {
  assert.equal(await verifyPassword('x', 'nope'), false);
  assert.equal(await verifyPassword('x', 'pbkdf2$sha256$999999999$a$b'), false);
  assert.equal(await verifyPassword('x', null), false);
});

test('generatePassword length and charset', () => {
  const pw = generatePassword(24);
  assert.equal(pw.length, 24);
  assert.match(pw, /^[A-Za-z0-9\-_!@#%]+$/);
  assert.notEqual(generatePassword(), generatePassword());
});

test('sha256Hex', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});
