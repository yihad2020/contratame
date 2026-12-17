import { supabase } from '@/lib/supabase';
import { PASSWORD_RESET_REDIRECT_URL } from '@/modules/auth/deep-link';

export async function requestPasswordRecovery(email: string): Promise<void> {
  const normalizedEmail = email.trim();
  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: PASSWORD_RESET_REDIRECT_URL,
  });
  if (error) throw error;
}

export async function updateCurrentPassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}
