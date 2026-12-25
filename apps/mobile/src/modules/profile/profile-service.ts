import { supabase } from '@/lib/supabase';
import type { ProfileInput } from '@/modules/auth/validation';
import { isProfile, type AccountStatus, type Profile } from '@/types/profile';

const PROFILE_COLUMNS = 'id,first_name,last_name,phone,avatar_path,account_status,created_at,updated_at';

export async function getOwnAccountStatus(): Promise<AccountStatus> {
  const { data, error } = await supabase.rpc('get_my_account_status');
  if (error) throw error;
  if (!['active', 'suspended', 'deactivated'].includes(String(data))) {
    throw new Error('No se pudo validar el estado de la cuenta.');
  }
  return data as AccountStatus;
}

export async function getOwnProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).maybeSingle();
  if (error) throw error;
  if (data === null) return null;
  if (!isProfile(data)) throw new Error('El perfil recibido no cumple el contrato de MOD-01.');
  return data;
}

/** IMP-073: known update_my_profile and connection failures, in Spanish. */
export function profileUpdateFailureMessage(cause: unknown): string {
  const error = cause && typeof cause === 'object' ? cause as { code?: unknown; message?: unknown } : {};
  const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
  if (error.code === '42501') return 'Tu sesión venció o tu cuenta no está activa. Vuelve a iniciar sesión.';
  if (error.code === '22023') {
    if (message.includes('phone')) return 'Revisa el teléfono: usa solo números y el código del país.';
    if (message.includes('last_name')) return 'Revisa tu apellido.';
    if (message.includes('first_name')) return 'Revisa tu nombre.';
  }
  if (/network|fetch|timeout/.test(message)) return 'No pudimos conectar. Revisa tu conexión a internet e inténtalo de nuevo.';
  return 'No pudimos guardar tus datos. Inténtalo de nuevo.';
}

export async function updateOwnProfile(input: ProfileInput): Promise<Profile> {
  const { data, error } = await supabase.rpc('update_my_profile', {
    p_first_name: input.firstName,
    p_last_name: input.lastName,
    p_phone: input.phone || null,
  });
  if (error) throw error;
  if (!isProfile(data)) throw new Error('No se pudo validar el perfil actualizado.');
  return data;
}
