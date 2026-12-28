import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import type { PushPermissionState } from '@/modules/notification/push-notification-model';

const SAVED_PUSH_TOKEN_KEY = 'contratame.push-token.v1';

let handlerConfigured = false;

export function configurePushPresentation() {
  if (handlerConfigured || Platform.OS === 'web') return;
  handlerConfigured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      // Foreground changes are already shown by the canonical Realtime inbox.
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function ensureAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync('service_updates', {
      name: 'Servicios y contrataciones',
      description: 'Solicitudes, cotizaciones, reservas, estados de trabajo, reportes y reseñas.',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
      vibrationPattern: [0, 220, 140, 220],
      lightColor: '#1D60BC',
      showBadge: true,
    }),
    Notifications.setNotificationChannelAsync('messages', {
      name: 'Mensajes',
      description: 'Nuevos mensajes vinculados a solicitudes y trabajos reales.',
      importance: Notifications.AndroidImportance.HIGH,
      sound: 'default',
      vibrationPattern: [0, 180, 100, 180],
      lightColor: '#1A763F',
      showBadge: true,
    }),
    Notifications.setNotificationChannelAsync('news', {
      name: 'Novedades y anuncios',
      description: 'Novedades de Contrátame!, mejoras y avisos importantes de la plataforma.',
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: 'default',
      vibrationPattern: [0, 180, 120, 180],
      lightColor: '#1D60BC',
      showBadge: true,
    }),
  ]);
}

export async function getPushPermissionState(): Promise<PushPermissionState> {
  if (Platform.OS !== 'android') return 'unsupported';
  const permission = await Notifications.getPermissionsAsync();
  if (permission.granted) return 'granted';
  return permission.canAskAgain ? 'undetermined' : 'denied';
}

async function persistPushToken(token: string) {
  const { error } = await supabase.rpc('register_my_push_token', {
    p_token: token,
    p_platform: 'android',
    p_device_id: null,
  });
  if (error) throw error;
  await AsyncStorage.setItem(SAVED_PUSH_TOKEN_KEY, token);
}

export async function synchronizePushRegistration(requestPermission: boolean) {
  if (Platform.OS !== 'android') return 'unsupported' as const;
  await ensureAndroidNotificationChannels();

  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && requestPermission && permission.canAskAgain) {
    permission = await Notifications.requestPermissionsAsync();
  }
  if (!permission.granted) return permission.canAskAgain ? 'undetermined' as const : 'denied' as const;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (typeof projectId !== 'string' || !projectId) throw new Error('Expo projectId no está configurado.');
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await persistPushToken(token);
  return 'granted' as const;
}

export async function revokeSavedPushToken() {
  const token = await AsyncStorage.getItem(SAVED_PUSH_TOKEN_KEY);
  if (!token) return;
  const { error } = await supabase.rpc('revoke_my_push_token', { p_token: token });
  if (error) throw error;
  await AsyncStorage.removeItem(SAVED_PUSH_TOKEN_KEY);
}
