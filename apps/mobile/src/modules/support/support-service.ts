import { supabase } from '@/lib/supabase';
import { normalizeSupportTicket } from '@/modules/support/support-model';
import type { SupportCategory, SupportRelatedType, SupportTicket } from '@/modules/support/types';

export const SUPPORT_TICKET_PAGE_SIZE = 20;

function requireTicket(value: unknown): SupportTicket {
  const ticket = normalizeSupportTicket(value);
  if (!ticket) throw new Error('Respuesta de soporte inválida.');
  return ticket;
}

export async function createSupportTicket(input: {
  category: SupportCategory;
  subject: string;
  description: string;
  relatedType: SupportRelatedType | null;
  relatedId: string | null;
}) {
  const { data, error } = await supabase.rpc('create_support_ticket', {
    p_category: input.category,
    p_subject: input.subject,
    p_description: input.description,
    p_related_entity_type: input.relatedType,
    p_related_entity_id: input.relatedId,
  });
  if (error) throw error;
  return requireTicket(data);
}

export async function listMySupportTickets(offset = 0, limit = SUPPORT_TICKET_PAGE_SIZE): Promise<SupportTicket[]> {
  const { data, error } = await supabase.rpc('list_my_support_tickets', { p_offset: offset, p_limit: limit });
  if (error) throw error;
  return (Array.isArray(data) ? data : []).flatMap((row) => {
    const ticket = normalizeSupportTicket(row);
    return ticket ? [ticket] : [];
  });
}

export async function getMySupportTicket(ticketId: string): Promise<SupportTicket | null> {
  const { data, error } = await supabase.rpc('get_my_support_ticket', { p_ticket_id: ticketId });
  if (error) throw error;
  return data ? normalizeSupportTicket(data) : null;
}

export async function replyMySupportTicket(ticketId: string, body: string) {
  const { data, error } = await supabase.rpc('reply_my_support_ticket', { p_ticket_id: ticketId, p_body: body });
  if (error) throw error;
  return requireTicket(data);
}

export async function closeMySupportTicket(ticketId: string) {
  const { data, error } = await supabase.rpc('close_my_support_ticket', { p_ticket_id: ticketId });
  if (error) throw error;
  return requireTicket(data);
}
