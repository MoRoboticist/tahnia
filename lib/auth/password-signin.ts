/**
 * Optional email + password sign-in, for test accounts while email delivery is
 * limited (Supabase's built-in email only sends a few messages per hour).
 * Off unless ENABLE_PASSWORD_SIGNIN=1. Turn it off before launch: the brief's
 * sign-in methods are the magic link and Google. See docs/decisions.md.
 */
export function passwordSignInEnabled(): boolean {
  return process.env.ENABLE_PASSWORD_SIGNIN === "1";
}
