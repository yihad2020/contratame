import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { authStorage } from '@/lib/auth-storage';
import { getPublicEnvironment } from '@/lib/env';


const { supabaseUrl, supabasePublishableKey } = getPublicEnvironment();
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  // IMP-073: PKCE makes email links carry a one-time code that only this device can
  // exchange, instead of ready-to-use session tokens.
  auth: { storage: authStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false, flowType: 'pkce' },
});

/** In-memory client to check a password without replacing or refreshing the open session. */
export function createCredentialCheckClient() {
  return createClient(supabaseUrl, supabasePublishableKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false, storageKey: 'contratame-credential-check' },
  });
}

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
