export type PushPermissionState = 'unsupported' | 'undetermined' | 'denied' | 'granted';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function pushNotificationId(data: unknown) {
  if (!data || typeof data !== 'object') return null;
  const value = (data as Record<string, unknown>).notificationId;
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value : null;
}

export function pushPermissionMessage(state: PushPermissionState) {
  if (state === 'granted') return 'Los avisos del dispositivo están activos.';
  if (state === 'denied') return 'Android bloqueó los avisos. Puedes habilitarlos desde los ajustes del dispositivo.';
  return 'Recibe avisos sobre solicitudes, cotizaciones, mensajes, trabajos y novedades aunque la aplicación esté cerrada.';
}
