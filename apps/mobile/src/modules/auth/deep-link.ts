import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { AuthUserError } from '@/modules/auth/auth-feedback';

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

/**
 * IMP-073: only a PKCE code is accepted. Session tokens in the link are ignored,
 * because anyone could send a link that opens the app inside another account.
 */
export async function establishSessionFromUrl(url: string): Promise<Session> {
  const parsed = parseAuthCallbackUrl(url);
  if (!parsed) throw new AuthUserError('El enlace de autenticación no es válido.');
  const code = parsed.searchParams.get('code');
  if (!code) throw new AuthUserError('El enlace de autenticación venció o no es válido.');
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw error;
  return data.session;
}
