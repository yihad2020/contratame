import type { AppIconName } from '@/components/ui/AppIcon';
import type { AppNotification, KnownNotificationType } from '@/modules/notification/types';

/**
 * RF-136..RF-140 (IMP-026). Selection of the single actionable notification
 * shown on Home. Copy is fixed per known event type: the banner never renders
 * the stored notification body, so untrusted text cannot reach it.
 */
export type AttentionAudience = 'customer' | 'worker' | 'any';
export type AttentionMode = 'customer' | 'worker';

export type AttentionCopy = {
  title: string;
  description: string;
  actionLabel: string;
  icon: AppIconName;
  /** Lower value = more urgent. */
  priority: number;
  audience: AttentionAudience;
};

export const ATTENTION_SCAN_SIZE = 50;

const attentionCopy: Partial<Record<KnownNotificationType, AttentionCopy>> = {
  booking_completion_requested: {
    title: 'Confirma si el trabajo fue completado',
    description: 'El trabajador marcó el trabajo como finalizado. Revisa y confirma el resultado.',
    actionLabel: 'Revisar trabajo',
    icon: 'time',
    priority: 10,
    audience: 'customer',
  },
  quote_sent: {
    title: 'Tienes una cotización pendiente',
    description: 'Un trabajador respondió tu solicitud. Revisa el monto antes de aceptarla.',
    actionLabel: 'Ver cotización',
    icon: 'requests',
    priority: 20,
    audience: 'customer',
  },
  service_request_created: {
    title: 'Una nueva solicitud necesita tu atención',
    description: 'Un cliente te envió una solicitud directa. Revisa los detalles y responde.',
    actionLabel: 'Ver solicitud',
    icon: 'requests',
    priority: 30,
    audience: 'worker',
  },
  worker_profile_rejected: {
    title: 'Tu perfil laboral necesita cambios',
    description: 'Revisa el motivo indicado, corrige tu perfil y vuelve a enviarlo.',
    actionLabel: 'Ver estado',
    icon: 'error',
    priority: 40,
    audience: 'any',
  },
  quote_accepted: {
    title: 'Aceptaron tu cotización',
    description: 'El cliente aceptó tu cotización. Revisa la fecha de la contratación.',
    actionLabel: 'Ver contratación',
    icon: 'check',
    priority: 50,
    audience: 'worker',
  },
  booking_created: {
    title: 'Tu contratación quedó programada',
    description: 'Revisa la fecha y los datos del trabajo acordado.',
    actionLabel: 'Ver contratación',
    icon: 'calendar',
    priority: 60,
    audience: 'customer',
  },
  booking_started: {
    title: 'El trabajador inició el trabajo',
    description: 'Puedes seguir el estado de tu contratación.',
    actionLabel: 'Ver contratación',
    icon: 'tools',
    priority: 70,
    audience: 'customer',
  },
  message_received: {
    title: 'Tienes un mensaje nuevo',
    description: 'Responde desde el chat de la solicitud.',
    actionLabel: 'Abrir chat',
    icon: 'chat',
    priority: 80,
    audience: 'any',
  },
  review_received: {
    title: 'Recibiste una reseña',
    description: 'Un cliente calificó un servicio completado.',
    actionLabel: 'Ver reseña',
    icon: 'star',
    priority: 90,
    audience: 'worker',
  },
  support_ticket_updated: {
    title: 'Tu consulta de soporte tiene novedades',
    description: 'Revisa el estado y la respuesta de tu consulta.',
    actionLabel: 'Ver consulta',
    icon: 'info',
    priority: 95,
    audience: 'any',
  },
  worker_profile_approved: {
    title: 'Tu perfil laboral fue aprobado',
    description: 'Ya apareces como trabajador verificado. La verificación es gratuita.',
    actionLabel: 'Ver estado',
    icon: 'certification',
    priority: 100,
    audience: 'any',
  },
};

export function attentionCopyFor(type: string): AttentionCopy | null {
  return attentionCopy[type as KnownNotificationType] ?? null;
}

export type HomeAttention = {
  primary: AppNotification;
  copy: AttentionCopy;
  pendingCount: number;
  /** True when the scanned page was full, so more pending items may exist. */
  countIsLowerBound: boolean;
};

function visibleInMode(audience: AttentionAudience, mode: AttentionMode | null) {
  if (!mode || audience === 'any') return true;
  return audience === mode;
}

export function selectHomeAttention(
  items: AppNotification[],
  options: { mode?: AttentionMode | null; scannedPageWasFull?: boolean } = {},
): HomeAttention | null {
  const mode = options.mode ?? null;
  const pending = items.flatMap((item) => {
    if (item.read_at) return [];
    const copy = attentionCopyFor(item.notification_type);
    return copy && visibleInMode(copy.audience, mode) ? [{ item, copy }] : [];
  });
  if (!pending.length) return null;
  pending.sort((left, right) =>
    left.copy.priority - right.copy.priority
      || right.item.created_at.localeCompare(left.item.created_at)
      || right.item.notification_id.localeCompare(left.item.notification_id));
  const [first] = pending;
  return {
    primary: first.item,
    copy: first.copy,
    pendingCount: pending.length,
    countIsLowerBound: Boolean(options.scannedPageWasFull),
  };
}

export function attentionCountLabel(count: number, lowerBound: boolean): string | null {
  if (count <= 1 && !lowerBound) return null;
  if (lowerBound) return `Tienes ${count} o más pendientes`;
  return `Tienes ${count} pendientes`;
}
