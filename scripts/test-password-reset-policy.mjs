#!/usr/bin/env node
// Static policy checks for the force-reset change. No network, no
// secrets, no database. Run: node scripts/test-password-reset-policy.mjs
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const policy = read('src/lib/security/password-reset.ts');
assert.ok(policy.includes("password_reset_required === true"), 'flag check is strict true');
assert.ok(policy.includes('If an account exists for that email'), 'neutral forgot message');
assert.ok(!/mock/i.test(policy.split('Guidance is neutral')[1] || ''), 'guidance never mentions mock');

const login = read('src/app/api/auth/login/route.ts');
assert.ok(login.includes('isPasswordResetRequired(data.user.app_metadata)'), 'supabase flag checked');
assert.ok(login.includes('isMysqlResetRequired(user.password_reset_required)'), 'mysql flag checked');
assert.ok(login.includes('await supabase.auth.signOut()'), 'flagged session signed out');
assert.ok(
  login.indexOf('if (!user || !matches)') < login.indexOf('isMysqlResetRequired(user'),
  'mysql flag revealed only after password verified'
);
assert.ok(
  login.indexOf('return invalidCredentials();\n    }\n\n    if (isPasswordResetRequired') > 0,
  'supabase flag revealed only after credential success'
);

const forgot = read('src/app/api/auth/forgot-password/route.ts');
assert.ok(forgot.includes('FORGOT_PASSWORD_NEUTRAL_MESSAGE'), 'forgot route neutral');
assert.ok(forgot.includes('brandavox-ai-software.vercel.app'), 'reset origin allowlisted');

const callback = read('src/app/api/auth/callback/route.ts');
assert.ok(callback.includes('ALLOWED_NEXT'), 'callback next allowlist');
assert.ok(!callback.includes('Google authentication failed'), 'no provider detail in redirect');

const proxy = read('src/proxy.ts');
assert.ok(proxy.includes("'/forgot-password'"), 'forgot page public');
assert.ok(proxy.includes("'/api/auth/forgot-password'"), 'forgot api reachable fail-closed');

const mysql = read('src/lib/db/mysql.ts');
assert.ok(mysql.includes('password_reset_required'), 'mysql flag column');
assert.ok(mysql.includes('ER_BAD_FIELD_ERROR'), 'unmigrated database fallback');

for (const page of ['src/app/(auth)/forgot-password/page.tsx', 'src/app/(auth)/reset-password/page.tsx']) {
  assert.ok(existsSync(new URL(`../${page}`, import.meta.url)), `${page} exists`);
}
const loginPage = read('src/app/(auth)/login/page.tsx');
assert.ok(loginPage.includes('href="/forgot-password"'), 'login links to real reset page');
assert.ok(!loginPage.includes('/login/reset'), 'dead reset link gone');

const script = read('scripts/force-password-reset.mjs');
assert.ok(script.includes("args.includes('--apply')"), 'owner script dry-run default');
assert.ok(!/deleteUser|DELETE FROM/i.test(script), 'owner script never deletes');

assert.ok(proxy.includes('isPasswordResetRequired(user.app_metadata)'), 'proxy enforces flag for existing/OAuth sessions');
const complete = read('src/app/api/auth/complete-password-reset/route.ts');
assert.ok(complete.includes('password: result.data.password'), 'flag clears only with server-set new password');
const resetPage = read('src/app/(auth)/reset-password/page.tsx');
assert.ok(resetPage.includes("body: JSON.stringify({ password })"), 'reset page posts password to server');
assert.ok(!resetPage.includes('auth.updateUser'), 'reset page does not clear flag separately');
assert.ok(script.includes('--reset-route-verified'), 'mysql flagging gated on verified reset route');

console.log('ALL PASSWORD-RESET POLICY TESTS PASSED');
