import { closeMySupportTicket, createSupportTicket, getMySupportTicket, listMySupportTickets, replyMySupportTicket } from '@/modules/support/support-service';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));

const ID = 'ea000000-0000-4000-8000-000000000001';
const row = { ticket_id: ID, category: 'other', subject: 'Consulta general', description: 'Una descripción suficientemente larga.', status: 'open', created_at: '2026-11-21T10:00:00Z', messages: [] };

beforeEach(() => jest.clearAllMocks());

describe('support service (owner-only RPCs, RNF-093)', () => {
  test('creates through the RPC with snake_case parameters', async () => {
    mockRpc.mockResolvedValue({ data: row, error: null });
    const ticket = await createSupportTicket({ category: 'other', subject: 'Consulta general', description: row.description, relatedType: null, relatedId: null });
    expect(mockRpc).toHaveBeenCalledWith('create_support_ticket', { p_category: 'other', p_subject: 'Consulta general', p_description: row.description, p_related_entity_type: null, p_related_entity_id: null });
    expect(ticket.ticket_id).toBe(ID);
  });

  test('propagates database errors so the UI can map them', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { code: '23505', message: 'similar open support ticket exists' } });
    await expect(createSupportTicket({ category: 'other', subject: 'Consulta general', description: row.description, relatedType: null, relatedId: null })).rejects.toMatchObject({ code: '23505' });
  });

  test('lists, reads, replies and closes; drops malformed rows', async () => {
    mockRpc.mockResolvedValueOnce({ data: [row, { ticket_id: 'bad' }], error: null });
    expect(await listMySupportTickets(0, 50)).toHaveLength(1);
    expect(mockRpc).toHaveBeenLastCalledWith('list_my_support_tickets', { p_offset: 0, p_limit: 50 });
    mockRpc.mockResolvedValueOnce({ data: null, error: null });
    expect(await getMySupportTicket(ID)).toBeNull();
    mockRpc.mockResolvedValueOnce({ data: { ...row, status: 'in_review' }, error: null });
    expect((await replyMySupportTicket(ID, 'Gracias')).status).toBe('in_review');
    expect(mockRpc).toHaveBeenLastCalledWith('reply_my_support_ticket', { p_ticket_id: ID, p_body: 'Gracias' });
    mockRpc.mockResolvedValueOnce({ data: { ...row, status: 'closed' }, error: null });
    expect((await closeMySupportTicket(ID)).status).toBe('closed');
  });

  test('rejects an invalid server payload instead of rendering it', async () => {
    mockRpc.mockResolvedValue({ data: { ticket_id: ID }, error: null });
    await expect(replyMySupportTicket(ID, 'Hola')).rejects.toThrow('Respuesta de soporte inválida.');
  });
});
