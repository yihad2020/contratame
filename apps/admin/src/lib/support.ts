import { notFound } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { AdminSupportTicket, SupportCategory, SupportStatus } from '@/lib/support-types';

const PAGE = 30;

/** Uses the signed-in admin's session; authorization is enforced by PG (user_roles). */
export async function listSupportTickets(status: SupportStatus | null, category: SupportCategory | null, page: number) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('admin_list_support_tickets', {
    p_status: status,
    p_category: category,
    p_offset: page * PAGE,
    p_limit: PAGE + 1,
  });
  if (error) throw error;
  const rows = Array.isArray(data) ? data as AdminSupportTicket[] : [];
  return { tickets: rows.slice(0, PAGE), hasMore: rows.length > PAGE };
}

export async function getSupportTicket(ticketId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ticketId)) notFound();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('admin_get_support_ticket', { p_ticket_id: ticketId });
  if (error) throw error;
  if (!data) notFound();
  return data as AdminSupportTicket;
}
