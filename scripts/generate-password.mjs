#!/usr/bin/env node
// Generate (or set) the admin password and store its PBKDF2 hash in D1.
//
// Usage:
//   node scripts/generate-password.mjs                 # random password, local D1
//   node scripts/generate-password.mjs --remote        # random password, production D1
//   node scripts/generate-password.mjs --password '…'  # use your own password (min 12 chars)
//   node scripts/generate-password.mjs --print-only    # only print the password + SQL, touch nothing
//
// The plain password is printed ONCE. Only the hash is stored.

import { execFileSync } from 'node:child_process';
import { hashPassword, generatePassword } from '../src/lib/password.js';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const remote = flag('--remote');
const printOnly = flag('--print-only');
const database = value('--database') || 'DB';
const custom = value('--password') || process.env.ADMIN_PASSWORD;

if (custom !== undefined && custom.length < 12) {
  console.error('✖ Password must be at least 12 characters.');
  process.exit(1);
}

const password = custom || generatePassword(24);
const hash = await hashPassword(password);
const sql =
  "INSERT INTO settings (key, value, updated_at) VALUES ('admin_password_hash', '" +
  hash +
  "', strftime('%Y-%m-%dT%H:%M:%SZ','now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at; DELETE FROM sessions;";

if (printOnly) {
  console.log(`\nPassword: ${password}\n\nSQL:\n${sql}\n`);
  process.exit(0);
}

console.log(`→ Storing admin password hash in ${remote ? 'REMOTE (production)' : 'local'} D1 …`);
try {
  execFileSync('npx', ['wrangler', 'd1', 'execute', database, remote ? '--remote' : '--local', '--command', sql], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
} catch {
  console.error('\n✖ Failed to write to D1. Did you run the migrations first? (make migrate-local / make migrate-remote)');
  process.exit(1);
}

const line = '─'.repeat(52);
console.log(`\n${line}\n  Admin password ${custom ? 'set' : 'generated'} (${remote ? 'remote' : 'local'})\n\n  ${password}\n\n  Save it in your password manager — it is not stored\n  anywhere in plain text. All sessions were signed out.\n${line}\n`);
