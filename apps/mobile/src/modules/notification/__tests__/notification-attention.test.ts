import {
  attentionCopyFor,
  attentionCountLabel,
  selectHomeAttention,
} from '@/modules/notification/notification-attention';
import type { AppNotification } from '@/modules/notification/types';

let sequence = 0;
function item(overrides: Partial<AppNotification> = {}): AppNotification {
  sequence += 1;
  const suffix = String(sequence).padStart(12, '0');
  return {
    notification_id: `a0000000-0000-4000-8000-${suffix}`,
    notification_type: 'message_received',
    title: 'Nuevo mensaje',
    body: 'Recibiste un mensaje sobre una solicitud de servicio.',
    related_entity_type: 'conversation',
    related_entity_id: `b0000000-0000-4000-8000-${suffix}`,
    navigation_target_type: 'conversation',
    navigation_target_id: `b0000000-0000-4000-8000-${suffix}`,
    read_at: null,
    created_at: `2026-11-20T1${sequence % 10}:00:00Z`,
    ...overrides,
  };
}

describe('IMP-026 Home attention selection', () => {
  test('returns null when nothing unread is actionable', () => {
    expect(selectHomeAttention([])).toBeNull();
    expect(selectHomeAttention([item({ read_at: '2026-11-20T12:00:00Z' })])).toBeNull();
    expect(selectHomeAttention([item({ notification_type: 'booking_completed' })])).toBeNull();
    expect(selectHomeAttention([item({ notification_type: 'future_unknown_event' })])).toBeNull();
  });

  test('prioritizes the most urgent action over the newest item and counts truthfully', () => {
    const message = item({ created_at: '2026-11-20T18:00:00Z' });
    const completion = item({ notification_type: 'booking_completion_requested', created_at: '2026-11-20T09:00:00Z' });
    const read = item({ notification_type: 'quote_sent', read_at: '2026-11-20T10:00:00Z' });
    const result = selectHomeAttention([message, completion, read]);
    expect(result?.primary).toBe(completion);
    expect(result?.copy.title).toBe('Confirma si el trabajo fue completado');
    expect(result?.pendingCount).toBe(2);
    expect(result?.countIsLowerBound).toBe(false);
  });

  test('uses the newest item when priorities tie', () => {
    const older = item({ notification_type: 'quote_sent', created_at: '2026-11-20T08:00:00Z' });
    const newer = item({ notification_type: 'quote_sent', created_at: '2026-11-20T09:00:00Z' });
    expect(selectHomeAttention([older, newer])?.primary).toBe(newer);
  });

  test('never renders the stored body; copy is fixed per event type', () => {
    const hostile = item({ notification_type: 'quote_sent', body: '<script>alert(1)</script>', title: 'x' });
    const result = selectHomeAttention([hostile]);
    expect(result?.copy.description).not.toContain('script');
    expect(result?.copy.title).toBe('Tienes una cotización pendiente');
  });

  test('filters by the active perspective while keeping shared events', () => {
    const request = item({ notification_type: 'service_request_created' });
    const quote = item({ notification_type: 'quote_sent' });
    const chat = item({ notification_type: 'message_received' });
    expect(selectHomeAttention([request, quote, chat], { mode: 'customer' })?.primary).toBe(quote);
    expect(selectHomeAttention([request, quote, chat], { mode: 'worker' })?.primary).toBe(request);
    expect(selectHomeAttention([request], { mode: 'customer' })).toBeNull();
    expect(selectHomeAttention([chat], { mode: 'worker' })?.pendingCount).toBe(1);
  });

  test('labels counts honestly', () => {
    expect(attentionCountLabel(1, false)).toBeNull();
    expect(attentionCountLabel(3, false)).toBe('Tienes 3 pendientes');
    expect(attentionCountLabel(50, true)).toBe('Tienes 50 o más pendientes');
  });

  test('user-facing copy avoids forbidden wording', () => {
    const types = ['booking_completion_requested', 'quote_sent', 'service_request_created', 'worker_profile_rejected',
      'quote_accepted', 'booking_created', 'booking_started', 'message_received', 'review_received',
      'support_ticket_updated', 'worker_profile_approved'];
    types.forEach((type) => {
      const copy = attentionCopyFor(type);
      expect(copy).not.toBeNull();
      const text = `${copy?.title} ${copy?.description} ${copy?.actionLabel}`.toLowerCase();
      expect(text).not.toMatch(/profesional|empleado|premium|pago/);
    });
  });
});
