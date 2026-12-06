#!/usr/bin/env node
/**
 * One-off audit of stored client portal passwords (Logins.password).
 *
 *   node --env-file=.env scripts/audit-login-encryption.mjs          # report only
 *   node --env-file=.env scripts/audit-login-encryption.mjs --fix    # encrypt plaintext rows
 *
 * Every row must be "<32 hex iv>:<hex ciphertext>" (src/lib/encrypt.ts) and
 * decrypt with CREDENTIAL_ENCRYPTION_KEY. Rows that are not in that format
 * are treated as plaintext and, with --fix, encrypted in place. Rows in the
 * right format that fail to decrypt are only reported (wrong key?), never
 * changed. Passwords are never printed; only row ids and counts.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const FIX = process.argv.includes('--fix');
const FORMAT = /^[0-9a-f]{32}:[0-9a-f]+$/;

const keyHex = process.env.CREDENTIAL_ENCRYPTION_KEY ?? '';
const key = Buffer.from(keyHex, 'hex');
if (key.length !== 32) {
  console.error('CREDENTIAL_ENCRYPTION_KEY must be 64 hex characters.');
  process.exit(1);
}

function encrypt(plaintext) {
  const iv = randomBytes(16);
  const c = createCipheriv('aes-256-cbc', key, iv);
  return `${iv.toString('hex')}:${Buffer.concat([c.update(plaintext, 'utf8'), c.final()]).toString('hex')}`;
}

function decrypts(value) {
  try {
    const [iv, data] = value.split(':');
    const d = createDecipheriv('aes-256-cbc', key, Buffer.from(iv, 'hex'));
    Buffer.concat([d.update(Buffer.from(data, 'hex')), d.final()]);
    return true;
  } catch {
    return false;
  }
}

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});
// Read every row in pages (a single select is capped by the API's row limit).
const data = [];
const PAGE = 500;
for (let from = 0; ; from += PAGE) {
  const { data: page, error } = await sb
    .from('Logins')
    .select('id, password')
    .order('id')
    .range(from, from + PAGE - 1);
  if (error) {
    console.error('Could not read Logins:', error.message);
    process.exit(1);
  }
  data.push(...page);
  if (page.length < PAGE) break;
}

const plaintext = [];
const undecryptable = [];
let ok = 0;
for (const row of data) {
  const value = row.password ?? '';
  if (!FORMAT.test(value)) plaintext.push(row);
  else if (!decrypts(value)) undecryptable.push(row.id);
  else ok += 1;
}

console.log(`Rows: ${data.length}`);
console.log(`Encrypted and readable: ${ok}`);
console.log(`Not encrypted (plaintext): ${plaintext.length}${plaintext.length ? ` (ids ${plaintext.map((r) => r.id).join(', ')})` : ''}`);
console.log(`Encrypted but not readable with this key: ${undecryptable.length}${undecryptable.length ? ` (ids ${undecryptable.join(', ')})` : ''}`);

if (FIX && plaintext.length) {
  for (const row of plaintext) {
    // Only overwrite the exact value we read, so an edit made in the app
    // since then is never clobbered.
    const { data: updated, error: upErr } = await sb
      .from('Logins')
      .update({ password: encrypt(row.password ?? '') })
      .eq('id', row.id)
      .eq('password', row.password ?? '')
      .select('id');
    if (upErr) {
      console.error(`Row ${row.id}: ${upErr.message}`);
      process.exitCode = 1;
    } else if (!updated?.length) {
      console.log(`Row ${row.id}: changed since it was read; skipped (run again).`);
    }
  }
  console.log(`Processed ${plaintext.length} plaintext row(s).`);
} else if (plaintext.length) {
  console.log('Run again with --fix to encrypt the plaintext rows.');
}
