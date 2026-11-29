import type {
  SupportCategory,
  SupportMessage,
  SupportRelatedType,
  SupportStatus,
  SupportTicket,
  SupportTicketDraft,
} from '@/modules/support/types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const supportCategoryOptions: { value: SupportCategory; label: string; hint: string }[] = [
  { value: 'account_access', label: 'Cuenta y acceso', hint: 'Registro, correo, contraseña o acceso recordado.' },
  { value: 'security_scam', label: 'Seguridad o posible estafa', hint: 'Pedidos de dinero, suplantación o conducta sospechosa.' },
  { value: 'worker_service', label: 'Trabajador o servicio', hint: 'Un perfil laboral o la calidad de un servicio.' },
  { value: 'request_booking', label: 'Solicitud o reserva', hint: 'Cotizaciones, fechas, inicio o cierre de un trabajo.' },
  { value: 'review', label: 'Reseña', hint: 'Una reseña publicada o recibida.' },
  { value: 'technical', label: 'Problema técnico', hint: 'Errores, cierres inesperados o pantallas que no cargan.' },
  { value: 'privacy', label: 'Privacidad', hint: 'Acceso, corrección o eliminación de tus datos.' },
  { value: 'other', label: 'Otro', hint: 'Cualquier otra consulta.' },
];

export const supportCategoryLabels = Object.fromEntries(
  supportCategoryOptions.map((option) => [option.value, option.label]),
) as Record<SupportCategory, string>;

export const supportStatusLabels: Record<SupportStatus, string> = {
  open: 'Recibida',
  in_review: 'En revisión',
  waiting_user: 'Necesitamos tu respuesta',
  resolved: 'Resuelta',
  closed: 'Cerrada',
};

export function supportStatusTone(status: SupportStatus): 'info' | 'warning' | 'success' | 'neutral' {
  if (status === 'waiting_user') return 'warning';
  if (status === 'resolved') return 'success';
  if (status === 'closed') return 'neutral';
  return 'info';
}

const RELATED_TYPES: SupportRelatedType[] = ['service_request', 'booking', 'conversation', 'worker_profile', 'review'];
const CATEGORIES = supportCategoryOptions.map((option) => option.value);
const STATUSES = Object.keys(supportStatusLabels) as SupportStatus[];

export function textLength(value: string) {
  return Array.from(value.trim()).length;
}

export function validateSupportDraft(draft: SupportTicketDraft):
  | { ok: true; value: { category: SupportCategory; subject: string; description: string; relatedType: SupportRelatedType | null; relatedId: string | null } }
  | { ok: false; errors: Partial<Record<'category' | 'subject' | 'description', string>> } {
  const errors: Partial<Record<'category' | 'subject' | 'description', string>> = {};
  const subject = draft.subject.trim().replace(/\s+/gu, ' ');
  const description = draft.description.trim();
  if (!draft.category || !CATEGORIES.includes(draft.category)) errors.category = 'Elige una categoría.';
  if (textLength(subject) < 5 || textLength(subject) > 120) errors.subject = 'El asunto debe tener entre 5 y 120 caracteres.';
  if (textLength(description) < 20 || textLength(description) > 2000) errors.description = 'Describe la situación con 20 a 2.000 caracteres.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const related = normalizeRelated(draft.relatedType, draft.relatedId);
  return { ok: true, value: { category: draft.category as SupportCategory, subject, description, ...related } };
}

export function normalizeRelated(type: unknown, id: unknown): { relatedType: SupportRelatedType | null; relatedId: string | null } {
  if (typeof type === 'string' && RELATED_TYPES.includes(type as SupportRelatedType) && typeof id === 'string' && UUID.test(id)) {
    return { relatedType: type as SupportRelatedType, relatedId: id };
  }
  return { relatedType: null, relatedId: null };
}

export function normalizeCategoryParam(value: unknown): SupportCategory | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === 'string' && CATEGORIES.includes(candidate as SupportCategory) ? candidate as SupportCategory : null;
}

export function normalizeTicketId(value: unknown): string | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === 'string' && UUID.test(candidate) ? candidate : null;
}

function normalizeMessages(value: unknown): SupportMessage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((candidate) => {
    if (!candidate || typeof candidate !== 'object') return [];
    const row = candidate as Record<string, unknown>;
    if (typeof row.message_id !== 'string' || typeof row.body !== 'string' || typeof row.created_at !== 'string') return [];
    return [{ message_id: row.message_id, is_staff: row.is_staff === true, body: row.body, created_at: row.created_at }];
  });
}

export function normalizeSupportTicket(value: unknown): SupportTicket | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.ticket_id !== 'string' || !UUID.test(row.ticket_id)) return null;
  if (!CATEGORIES.includes(row.category as SupportCategory) || !STATUSES.includes(row.status as SupportStatus)) return null;
  if (typeof row.subject !== 'string' || typeof row.description !== 'string' || typeof row.created_at !== 'string') return null;
  const related = normalizeRelated(row.related_entity_type, row.related_entity_id);
  const optionalDate = (input: unknown) => (typeof input === 'string' ? input : null);
  return {
    ticket_id: row.ticket_id,
    category: row.category as SupportCategory,
    subject: row.subject,
    description: row.description,
    related_entity_type: related.relatedType,
    related_entity_id: related.relatedId,
    status: row.status as SupportStatus,
    last_staff_reply_at: optionalDate(row.last_staff_reply_at),
    resolved_at: optionalDate(row.resolved_at),
    closed_at: optionalDate(row.closed_at),
    created_at: row.created_at,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : row.created_at,
    messages: normalizeMessages(row.messages),
  };
}

export function mergeSupportTicketPages(current: SupportTicket[], incoming: SupportTicket[]) {
  const byId = new Map(current.map((ticket) => [ticket.ticket_id, ticket]));
  for (const ticket of incoming) byId.set(ticket.ticket_id, ticket);
  return [...byId.values()].sort((left, right) => {
    const byDate = right.created_at.localeCompare(left.created_at);
    return byDate || right.ticket_id.localeCompare(left.ticket_id);
  });
}

export function supportFailureMessage(cause: unknown) {
  const detail = cause && typeof cause === 'object' ? cause as { code?: unknown; message?: unknown } : null;
  const code = typeof detail?.code === 'string' ? detail.code : null;
  const message = typeof detail?.message === 'string' ? detail.message : '';
  if (__DEV__) console.warn('[MOD-14] support', { code, message });
  if (/failed to fetch|network request failed|networkerror|timeout/i.test(message)) return 'No pudimos conectar. Revisa tu conexión e inténtalo nuevamente.';
  if (code === '23505') return 'Ya tienes una consulta abierta de esta categoría sobre el mismo tema. Revisa Mis consultas.';
  if (code === '54000') return 'Alcanzaste el límite de consultas nuevas por hoy. Puedes responder en una consulta existente.';
  if (code === '42501') return 'No puedes realizar esta acción con tu cuenta o el elemento ya no está disponible.';
  if (code === '22023' && /closed/i.test(message)) return 'Esta consulta está cerrada. Crea una nueva si lo necesitas.';
  if (code === '22023') return 'Revisa los datos de tu consulta.';
  return 'No pudimos completar la operación. Inténtalo nuevamente.';
}

export function formatSupportDate(value: string | null) {
  if (!value) return '';
  return new Intl.DateTimeFormat('es-BO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/La_Paz' }).format(new Date(value));
}
