import { supportCategories, supportStatuses, type SupportCategory, type SupportStatus } from './support-types';

export const supportStatusLabels: Record<SupportStatus, string> = {
  open: 'Recibida',
  in_review: 'En revisión',
  waiting_user: 'Esperando al usuario',
  resolved: 'Resuelta',
  closed: 'Cerrada',
};

export const supportCategoryLabels: Record<SupportCategory, string> = {
  account_access: 'Cuenta y acceso',
  security_scam: 'Seguridad o posible estafa',
  worker_service: 'Trabajador o servicio',
  request_booking: 'Solicitud o reserva',
  review: 'Reseña',
  technical: 'Problema técnico',
  privacy: 'Privacidad',
  other: 'Otro',
};

/** Mirrors private.support_ticket_transition_allowed (PG is the authority). */
const transitions: Record<SupportStatus, readonly SupportStatus[]> = {
  open: ['in_review', 'waiting_user', 'resolved', 'closed'],
  in_review: ['waiting_user', 'resolved', 'closed'],
  waiting_user: ['in_review', 'resolved', 'closed'],
  resolved: ['in_review', 'closed'],
  closed: [],
};

export function allowedSupportTransitions(from: SupportStatus): readonly SupportStatus[] {
  return transitions[from] ?? [];
}

export function isSupportStatus(value: unknown): value is SupportStatus {
  return typeof value === 'string' && (supportStatuses as readonly string[]).includes(value);
}

export function isSupportCategory(value: unknown): value is SupportCategory {
  return typeof value === 'string' && (supportCategories as readonly string[]).includes(value);
}

export function requiresUserMessage(status: SupportStatus) {
  return status === 'waiting_user' || status === 'resolved';
}

export function validateSupportUpdate(current: SupportStatus, next: unknown, rawMessage: unknown):
  | { ok: true; status: SupportStatus; message: string | null }
  | { ok: false; error: string } {
  if (!isSupportStatus(next)) return { ok: false, error: 'Estado inválido.' };
  const message = typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage.trim() : null;
  if (message && (message.length < 2 || message.length > 2000)) return { ok: false, error: 'El mensaje debe tener entre 2 y 2.000 caracteres.' };
  if (next !== current && !allowedSupportTransitions(current).includes(next)) return { ok: false, error: 'Esa transición de estado no está permitida.' };
  if (next === current && !message) return { ok: false, error: 'No hay cambios para guardar.' };
  if (requiresUserMessage(next) && !message) return { ok: false, error: 'Escribe un mensaje para el usuario.' };
  return { ok: true, status: next, message };
}
