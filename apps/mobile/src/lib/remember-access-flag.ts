/**
 * IMP-031. SecureStore key shared by the device-security preferences and the
 * session storage. When it is not 'true', the Supabase session lives only in
 * memory and is never written to disk.
 */
export const REMEMBER_ACCESS_KEY = 'contratame.auth.remember-access';
