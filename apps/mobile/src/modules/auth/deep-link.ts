import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
export const EMAIL_REDIRECT_URL = 'contratame://verify-email';
export const PASSWORD_RESET_REDIRECT_URL = 'contratame://reset-password';

const AUTH_CALLBACK_PROTOCOL = 'contratame:';
const AUTH_CALLBACK_ROUTES = new Set(['verify-email', 'reset-password']);

function parseAuthCallbackUrl(url: string): URL | null {
  try {
    const parsed = new URL(url.replace('#', '?'));
    const route = parsed.hostname || parsed.pathname.replace(/^\/+/, '');
    if (
      parsed.protocol !== AUTH_CALLBACK_PROTOCOL
      || parsed.username
      || parsed.password
      || parsed.port
      || !AUTH_CALLBACK_ROUTES.has(route)
    ) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Only the two callbacks registered for Supabase Auth may establish a session. */
export function isSupportedAuthCallbackUrl(url: string): boolean {
  return parseAuthCallbackUrl(url) !== null;
}

export function isPasswordRecoveryUrl(url: string): boolean {
  const parsed = parseAuthCallbackUrl(url);
  if (!parsed) return false;
  return parsed.hostname === 'reset-password'
    || parsed.pathname.replace(/^\//, '') === 'reset-password'
    || parsed.searchParams.get('type') === 'recovery';
}
export async function establishSessionFromUrl(url: string): Promise<Session | null> {
  const parsed = parseAuthCallbackUrl(url);
  if (!parsed) throw new Error('El enlace de autenticación no es válido.');
  const code = parsed.searchParams.get('code');
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.session;
  }
  const accessToken = parsed.searchParams.get('access_token');
  const refreshToken = parsed.searchParams.get('refresh_token');
  if (!accessToken || !refreshToken) return null;
  const { data, error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) throw error;
  return data.session;
}
