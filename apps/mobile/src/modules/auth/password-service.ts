import { createCredentialCheckClient, supabase } from '@/lib/supabase';
import { AuthUserError } from '@/modules/auth/auth-feedback';
import { PASSWORD_RESET_REDIRECT_URL } from '@/modules/auth/deep-link';

export async function requestPasswordRecovery(email: string): Promise<void> {
  const normalizedEmail = email.trim();
  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: PASSWORD_RESET_REDIRECT_URL,
  });
  if (error) throw error;
}

/** The current password typed in "Cambiar contraseña" does not match the account. */
export class CurrentPasswordError extends AuthUserError {
  constructor() { super('La contraseña actual no es correcta.'); }
}

/**
 * IMP-073: changes the password of the open session after confirming the current
 * one. The check uses a separate in-memory client, so the session on screen is
 * neither replaced nor refreshed. current_password also lets Supabase Auth enforce
 * the rule by itself if the project enables it.
 */
export async function changePassword(input: { email: string; currentPassword: string; newPassword: string }): Promise<void> {
  const check = createCredentialCheckClient();
  const { error: checkError } = await check.auth.signInWithPassword({ email: input.email, password: input.currentPassword });
  if (checkError) {
    if (checkError.code === 'invalid_credentials') throw new CurrentPasswordError();
    throw checkError;
  }
  await check.auth.signOut({ scope: 'local' }).catch(() => undefined);
  const { error } = await supabase.auth.updateUser({ password: input.newPassword, current_password: input.currentPassword });
  if (error) throw error;
}

/** Recovery flow only: the email link already proved who owns the account. */
export async function updateCurrentPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}
