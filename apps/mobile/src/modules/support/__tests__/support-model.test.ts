import {
  mergeSupportTicketPages,
  normalizeCategoryParam,
  normalizeRelated,
  normalizeSupportTicket,
  normalizeTicketId,
  supportCategoryOptions,
  supportFailureMessage,
  supportStatusLabels,
  supportStatusTone,
  validateSupportDraft,
} from '@/modules/support/support-model';

const ID = 'ea000000-0000-4000-8000-000000000001';
const ticket = {
  ticket_id: ID,
  category: 'security_scam',
  subject: 'Me pidieron un adelanto',
  description: 'El trabajador me pidió pagar por adelantado fuera de la app.',
  related_entity_type: 'booking',
  related_entity_id: 'ea000000-0000-4000-8000-000000000002',
  status: 'waiting_user',
  last_staff_reply_at: '2026-11-21T12:00:00Z',
  resolved_at: null,
  closed_at: null,
  created_at: '2026-11-21T10:00:00Z',
  updated_at: '2026-11-21T12:00:00Z',
  messages: [
    { message_id: 'ea000000-0000-4000-8000-000000000003', is_staff: true, body: '¿Puedes contarnos más?', created_at: '2026-11-21T12:00:00Z' },
    { bogus: true },
  ],
};

beforeAll(() => { jest.spyOn(console, 'warn').mockImplementation(() => undefined); });

describe('support model (RF-160..RF-163)', () => {
  test('exposes exactly the eight approved categories, in order', () => {
    expect(supportCategoryOptions.map((option) => option.label)).toEqual([
      'Cuenta y acceso', 'Seguridad o posible estafa', 'Trabajador o servicio', 'Solicitud o reserva',
      'Reseña', 'Problema técnico', 'Privacidad', 'Otro',
    ]);
  });

  test('labels every lifecycle status and maps tones', () => {
    expect(Object.keys(supportStatusLabels)).toEqual(['open', 'in_review', 'waiting_user', 'resolved', 'closed']);
    expect(supportStatusTone('waiting_user')).toBe('warning');
    expect(supportStatusTone('resolved')).toBe('success');
    expect(supportStatusTone('closed')).toBe('neutral');
    expect(supportStatusTone('open')).toBe('info');
  });

  test('validates category, subject and description lengths (negative cases)', () => {
    const result = validateSupportDraft({ category: null, subject: 'abc', description: 'corto', relatedType: null, relatedId: null });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(['category', 'description', 'subject']);
    const tooLong = validateSupportDraft({ category: 'other', subject: 'x'.repeat(121), description: 'd'.repeat(2001), relatedType: null, relatedId: null });
    expect(tooLong.ok).toBe(false);
  });

  test('normalizes a valid draft and drops an invalid related reference', () => {
    const result = validateSupportDraft({ category: 'technical', subject: '  La app   se cierra ', description: 'Se cierra al abrir mis reservas desde Inicio.', relatedType: 'booking', relatedId: 'not-a-uuid' });
    expect(result).toEqual({ ok: true, value: { category: 'technical', subject: 'La app se cierra', description: 'Se cierra al abrir mis reservas desde Inicio.', relatedType: null, relatedId: null } });
  });

  test('accepts only allowlisted related types, categories and UUID ticket ids', () => {
    expect(normalizeRelated('booking', ID)).toEqual({ relatedType: 'booking', relatedId: ID });
    expect(normalizeRelated('profiles', ID)).toEqual({ relatedType: null, relatedId: null });
    expect(normalizeCategoryParam(['privacy'])).toBe('privacy');
    expect(normalizeCategoryParam('admin')).toBeNull();
    expect(normalizeTicketId(ID)).toBe(ID);
    expect(normalizeTicketId('../x')).toBeNull();
  });

  test('normalizes RPC rows and rejects malformed ones', () => {
    const normalized = normalizeSupportTicket(ticket);
    expect(normalized?.status).toBe('waiting_user');
    expect(normalized?.messages).toHaveLength(1);
    expect(normalized?.messages[0].is_staff).toBe(true);
    expect(normalizeSupportTicket({ ...ticket, status: 'deleted' })).toBeNull();
    expect(normalizeSupportTicket({ ...ticket, category: 'billing' })).toBeNull();
    expect(normalizeSupportTicket(null)).toBeNull();
  });

  test('merges paginated tickets without duplicates and keeps newest first', () => {
    const first = normalizeSupportTicket(ticket)!;
    const older = normalizeSupportTicket({
      ...ticket,
      ticket_id: 'ea000000-0000-4000-8000-000000000004',
      created_at: '2026-11-20T10:00:00Z',
    })!;
    const refreshed = { ...first, status: 'resolved' as const };

    expect(mergeSupportTicketPages([first], [older, refreshed])).toEqual([refreshed, older]);
  });

  test('maps database errors to safe Spanish messages', () => {
    expect(supportFailureMessage({ code: '23505', message: 'similar open support ticket exists' })).toMatch(/consulta abierta/);
    expect(supportFailureMessage({ code: '54000', message: 'support ticket daily limit reached' })).toMatch(/límite/);
    expect(supportFailureMessage({ code: '42501', message: 'x' })).toMatch(/No puedes/);
    expect(supportFailureMessage({ code: '22023', message: 'support ticket is closed' })).toMatch(/cerrada/);
    expect(supportFailureMessage(new Error('Network request failed'))).toMatch(/conexión/);
    expect(supportFailureMessage({ code: 'XX000', message: 'internal detail with sql' })).not.toMatch(/sql/);
  });
});
