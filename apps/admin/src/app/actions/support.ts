'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth';
import { isSupportStatus, validateSupportUpdate } from '@/lib/support-model';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function safeId(value: FormDataEntryValue | null) {
  const id = String(value ?? '').trim();
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ? id : '';
}

function errorMessage(error: { message?: string } | null) {
  const message = error?.message ?? '';
  if (/transition|terminal|closed/i.test(message)) return 'La consulta cambió de estado o está cerrada. Actualiza la página.';
  if (/administrator/i.test(message)) return 'No tienes autorización para gestionar soporte.';
  if (/message/i.test(message)) return 'Revisa el mensaje para el usuario.';
  return 'No pudimos actualizar la consulta. Actualiza la página e inténtalo nuevamente.';
}

export async function updateSupportTicket(formData: FormData) {
  await requireAdmin();
  const ticketId = safeId(formData.get('ticketId'));
  if (!ticketId) redirect('/support?error=Consulta+inválida.');
  const current = formData.get('currentStatus');
  if (!isSupportStatus(current)) redirect(`/support/${ticketId}?error=${encodeURIComponent('Estado actual inválido.')}`);
  const checked = validateSupportUpdate(current, formData.get('status'), formData.get('message'));
  if (!checked.ok) redirect(`/support/${ticketId}?error=${encodeURIComponent(checked.error)}`);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.rpc('admin_update_support_ticket', { p_ticket_id: ticketId, p_status: checked.status, p_message: checked.message });
  if (error) redirect(`/support/${ticketId}?error=${encodeURIComponent(errorMessage(error))}`);
  revalidatePath('/support');
  revalidatePath(`/support/${ticketId}`);
  redirect(`/support/${ticketId}?success=${encodeURIComponent('Consulta actualizada y usuario notificado.')}`);
}
