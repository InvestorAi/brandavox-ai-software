// Force-password-reset policy (2026-12-29 mock-account remediation).
// Location: src/lib/security/password-reset.ts
//
// Accounts created through the retired mock sign-in flow may hold a
// password that was never chosen by the account owner, so those
// accounts must set a new password before they can sign in again.
// The flag lives only where the account owner cannot edit it:
//   - Supabase path: app_metadata.password_reset_required (service
//     role only; user_metadata is owner-editable and never trusted)
//   - MySQL path: users.password_reset_required column
// Guidance is neutral: it is shown only after the presented password
// has been verified, and it never says why the reset is required or
// whether any other account exists.

export const PASSWORD_RESET_REQUIRED_CODE = 'password_reset_required';

export const PASSWORD_RESET_GUIDANCE =
  'For your security, please set a new password before signing in. ' +
  'Use "Forgot password?" and follow the link sent to your email.';

export const FORGOT_PASSWORD_NEUTRAL_MESSAGE =
  'If an account exists for that email, a password reset link is on its way.';

/** True only for the server-controlled app_metadata flag. */
export function isPasswordResetRequired(
  appMetadata: Record<string, unknown> | null | undefined
): boolean {
  return Boolean(appMetadata) && appMetadata?.password_reset_required === true;
}

/** MySQL stores the flag as TINYINT(1); accept 1/'1'/true only. */
export function isMysqlResetRequired(value: unknown): boolean {
  return value === 1 || value === '1' || value === true;
}
