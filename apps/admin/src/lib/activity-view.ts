import {
  activityActions,
  activityModules,
  type ActivityAction,
  type ActivityModule,
} from './activity-types';

export const activityModuleLabels: Record<ActivityModule, string> = {
  home: 'Inicio',
  marketplace: 'Explorar',
  service_requests: 'Solicitudes',
  bookings: 'Trabajos',
  chat: 'Chat',
  notifications: 'Notificaciones',
  account: 'Cuenta',
  worker_profile: 'Perfil laboral',
  reports: 'Reportes',
  help_support: 'Ayuda y soporte',
};

export const activityActionLabels: Record<ActivityAction, string> = {
  module_viewed: 'Visitó el módulo',
  detail_opened: 'Abrió un detalle',
  form_started: 'Inició un formulario',
};

export function parseActivityModule(value: string | undefined): ActivityModule | null {
  return activityModules.find((module) => module === value) ?? null;
}

export function parseActivityAction(value: string | undefined): ActivityAction | null {
  return activityActions.find((action) => action === value) ?? null;
}

export function parseProfileId(value: string | undefined): string | null {
  const clean = value?.trim() ?? '';
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clean)
    ? clean
    : null;
}

export function activityScreenLabel(value: string): string {
  const clean = value.replaceAll('_', ' ').trim();
  return clean ? clean.charAt(0).toLocaleUpperCase('es-BO') + clean.slice(1) : '—';
}
