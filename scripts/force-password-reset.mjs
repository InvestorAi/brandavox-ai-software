#!/usr/bin/env node
// Owner/operator tool: flag accounts so they must set a new password
// before signing in again (mock-account remediation, 2026-12-29).
//
// Dry run by default. Nothing changes without --apply.
// Secrets come from the environment only and are never printed.
//
// Supabase path:
//   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
//     node scripts/force-password-reset.mjs --emails-file accounts.txt [--apply]
//   accounts.txt: one email per line (# comments allowed).
//   Sets app_metadata.password_reset_required = true. The flag is
//   cleared server-side by /api/auth/complete-password-reset after
//   the owner sets a new password through the reset link.
//
// MySQL path (accounts stored in the MySQL users table):
//   MYSQL_HOST=... MYSQL_USER=... MYSQL_PASSWORD=... MYSQL_DATABASE=... \
//     node scripts/force-password-reset.mjs --mysql --emails-file accounts.txt [--apply]
//   --mysql-legacy instead flags every row whose stored password is
//   not a scrypt hash (pre-fix plaintext rows). Use only when mock
//   accounts cannot be told apart from real ones, and only after the
//   reset route is live, because flagged owners need a working way
//   back in.
//
// This script never deletes accounts and never sets a password.
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const useMysql = args.includes('--mysql') || args.includes('--mysql-legacy');
const legacy = args.includes('--mysql-legacy');
const fileIndex = args.indexOf('--emails-file');
const emailsFile = fileIndex >= 0 ? args[fileIndex + 1] : null;

function readEmails() {
  if (!emailsFile) return [];
  return readFileSync(emailsFile, 'utf8')
    .split(/\r?\n/)
    .map((line) => line.trim().toLowerCase())
    .filter((line) => line && !line.startsWith('#'));
}

async function runSupabase(emails) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.');
    process.exit(2);
  }
  const { createClient } = await import('@supabase/supabase-js');
  const admin = createClient(url, key, { auth: { persistSession: false } });
  const wanted = new Set(emails);
  let page = 1;
  let matched = 0;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    for (const user of data.users) {
      if (!user.email || !wanted.has(user.email.toLowerCase())) continue;
      matched += 1;
      const already = user.app_metadata?.password_reset_required === true;
      console.log(`${user.email}: ${already ? 'already flagged' : apply ? 'flagging' : 'would flag (dry run)'}`);
      if (apply && !already) {
        const { error: updateError } = await admin.auth.admin.updateUserById(user.id, {
          app_metadata: { ...user.app_metadata, password_reset_required: true },
        });
        if (updateError) throw updateError;
      }
    }
    if (data.users.length < 200) break;
    page += 1;
  }
  console.log(`Matched ${matched} of ${wanted.size} listed emails.${apply ? '' : ' Dry run: nothing changed.'}`);
}

async function runMysql(emails) {
  const { MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE, MYSQL_PORT } = process.env;
  if (!MYSQL_HOST || !MYSQL_USER || !MYSQL_PASSWORD) {
    console.error('Set MYSQL_HOST, MYSQL_USER and MYSQL_PASSWORD in the environment.');
    process.exit(2);
  }
  const mysql = (await import('mysql2/promise')).default;
  const connection = await mysql.createConnection({
    host: MYSQL_HOST,
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DATABASE || 'brandavox_db',
    port: MYSQL_PORT ? parseInt(MYSQL_PORT, 10) : 3306,
  });
  try {
    let rows;
    if (legacy) {
      [rows] = await connection.execute(
        "SELECT id, email, password_reset_required FROM `users` WHERE password NOT LIKE 'scrypt$%'"
      );
    } else {
      if (!emails.length) throw new Error('No emails listed.');
      const marks = emails.map(() => '?').join(',');
      [rows] = await connection.execute(
        `SELECT id, email, password_reset_required FROM \`users\` WHERE LOWER(email) IN (${marks})`,
        emails
      );
    }
    for (const row of rows) {
      const already = row.password_reset_required === 1;
      console.log(`${row.email}: ${already ? 'already flagged' : apply ? 'flagging' : 'would flag (dry run)'}`);
      if (apply && !already) {
        await connection.execute(
          'UPDATE `users` SET password_reset_required = 1 WHERE id = ?',
          [row.id]
        );
      }
    }
    console.log(`Matched ${rows.length} accounts.${apply ? '' : ' Dry run: nothing changed.'}`);
  } finally {
    await connection.end();
  }
}

// MySQL accounts have no self-service reset route yet (the forgot
// route is Supabase-only), so flagging them for real would lock the
// owners out. Refuse --mysql --apply unless the operator confirms a
// working reset route has been verified end to end.
if (useMysql && apply && !args.includes('--reset-route-verified')) {
  console.error(
    'Refusing: MySQL flagging needs a verified reset route first. ' +
      'Re-run with --reset-route-verified only after one flagged test ' +
      'account has set a new password and signed in again.'
  );
  process.exit(2);
}

const emails = readEmails();
if (!legacy && !emails.length) {
  console.error('Usage: node scripts/force-password-reset.mjs [--mysql|--mysql-legacy] --emails-file accounts.txt [--apply]');
  process.exit(2);
}
try {
  if (useMysql) await runMysql(emails);
  else await runSupabase(emails);
} catch (err) {
  console.error('Failed:', err.message);
  process.exit(1);
}
