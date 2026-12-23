import { notFound } from 'next/navigation';
import type { AdminBookingCase, BookingCaseStatus, BookingCaseType } from '@/lib/booking-case-types';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function listBookingCases(type: BookingCaseType | null, status: BookingCaseStatus | null, beforeCreatedAt: string | null, beforeCaseId: string | null) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('list_admin_booking_cases', { p_case_type: type, p_status: status, p_before_created_at: beforeCreatedAt, p_before_case_id: beforeCaseId, p_limit: 31 });
  if (error) throw error;
  const rows = Array.isArray(data) ? data as AdminBookingCase[] : [];
  return { cases: rows.slice(0, 30), hasMore: rows.length > 30 };
}

export async function getBookingCase(caseId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('get_admin_booking_case', { p_case_id: caseId }).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  return data as AdminBookingCase;
}
