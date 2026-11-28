#!/usr/bin/env node
/**
 * notify.mjs — send a notification to the bell in the app.
 *
 * Usage (from the repo root):
 *   node scripts/notify.mjs "Title" "Message" [/link] [--kind update|content|tip|account] [--user <uuid>] [--yes]
 *
 * Examples:
 *   node scripts/notify.mjs "New: Timed tests" "Sit a 20-question test with a timer." /test
 *   node scripts/notify.mjs "Cardio questions added" "50 new ECG MCQs are live." /practice --kind content
 *
 * Reads Supabase keys from frontend/.env.local (STAGING) unless --env <file> is given.
 * Without --user it goes to everyone. Asks before sending unless --yes.
 */
import fs from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const argv = process.argv.slice(2);
const flag = (name) => {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return undefined;
  const v = argv[i + 1];
  argv.splice(i, v && !v.startsWith('--') ? 2 : 1);
  return v && !v.startsWith('--') ? v : true;
};
const kind = flag('kind') || 'update';
const userId = flag('user');
const envFile = flag('env') || path.join(ROOT, 'frontend', '.env.local');
const yes = flag('yes') === true;
const [title, body, link] = argv;

if (!title) {
  console.error('Usage: node scripts/notify.mjs "Title" "Message" [/link] [--kind update|content|tip|account] [--user <uuid>] [--yes]');
  process.exit(1);
}
if (!['update', 'content', 'tip', 'account'].includes(kind)) {
  console.error(`--kind must be update, content, tip or account (got "${kind}")`);
  process.exit(1);
}

const env = Object.fromEntries(
  fs
    .readFileSync(envFile, 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    // Values may be wrapped in quotes (Vercel's env download does that).
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^(['"])(.*)\1$/, '$2')]),
);
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const key = env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(`Missing NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in ${envFile}`);
  process.exit(1);
}
const ref = url.replace(/^https:\/\//, '').split('.')[0];

console.log(`\nProject : ${ref}${ref === 'alkwdqwyggcfwbfixhcq' ? '  (staging)' : '  (NOT staging)'}`);
console.log(`To      : ${userId ? `user ${userId}` : 'everyone'}`);
console.log(`Kind    : ${kind}`);
console.log(`Title   : ${title}`);
if (body) console.log(`Message : ${body}`);
if (link) console.log(`Link    : ${link}`);

async function confirm() {
  if (yes) return true;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await new Promise((r) => rl.question('\nSend it? (y/N) ', r));
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

if (!(await confirm())) {
  console.log('Cancelled.');
  process.exit(0);
}

const res = await fetch(`${url}/rest/v1/notifications`, {
  method: 'POST',
  headers: {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
  },
  body: JSON.stringify({ title, body: body || null, link: link || null, kind, user_id: userId || null }),
});
if (!res.ok) {
  console.error('Failed:', res.status, await res.text());
  process.exit(1);
}
const [row] = await res.json();
console.log(`\nSent ✓  (id ${row.id})`);
