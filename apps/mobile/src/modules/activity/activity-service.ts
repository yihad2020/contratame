import 'react-native-get-random-values';

import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import type { ActivityRoute } from '@/modules/activity/activity-route';

function createSessionId() {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const activitySessionId = createSessionId();

export async function recordFunctionalActivity(event: ActivityRoute): Promise<boolean> {
  const { data, error } = await supabase.rpc('record_activity_event', {
    p_module: event.module,
    p_action: event.action,
    p_screen: event.screen,
    p_client_session_id: activitySessionId,
    p_platform: Platform.OS === 'android' || Platform.OS === 'ios' || Platform.OS === 'web'
      ? Platform.OS
      : 'unknown',
    p_app_version: Constants.expoConfig?.version ?? null,
  });

  if (error) throw error;
  return data === true;
}
