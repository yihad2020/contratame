import { supabase } from '@/lib/supabase';
import {
  buildBookingTransitionParams,
  normalizeBookingDetail,
  normalizeBookingListItem,
  normalizeBookingOperations,
} from '@/modules/booking/booking-model';
import type {
  BookingAction,
  BookingDetail,
  BookingDetailRpcRow,
  BookingListItem,
  BookingListRpcRow,
  BookingOperations,
  BookingDisputeCategory,
  BookingTransitionResult,
} from '@/modules/booking/types';
import type { ServiceRequestPerspective } from '@/modules/service-request/types';

export const BOOKING_PAGE_SIZE = 12;

export async function listMyBookings(
  perspective: ServiceRequestPerspective,
  offset: number,
  limit = BOOKING_PAGE_SIZE,
): Promise<BookingListItem[]> {
  const { data, error } = await supabase.rpc('list_my_bookings', {
    p_perspective: perspective,
    p_offset: offset,
    p_limit: limit,
  });
  if (error) throw error;
  return ((data ?? []) as BookingListRpcRow[]).map(normalizeBookingListItem);
}

export async function getMyBookingOperations(bookingId: string): Promise<BookingOperations | null> {
  const { data, error } = await supabase.rpc('get_my_booking_operations', { p_booking_id: bookingId }).maybeSingle();
  if (error) throw error;
  return data ? normalizeBookingOperations(data) : null;
}

export async function cancelBooking(bookingId: string, reason: string) {
  const { error } = await supabase.rpc('cancel_booking', { p_booking_id: bookingId, p_reason: reason });
  if (error) throw error;
}

export async function proposeBookingReschedule(bookingId: string, scheduledAt: Date) {
  const { error } = await supabase.rpc('propose_booking_reschedule', { p_booking_id: bookingId, p_scheduled_at: scheduledAt.toISOString() });
  if (error) throw error;
}

export async function respondBookingReschedule(bookingId: string, decision: 'accepted' | 'rejected') {
  const { error } = await supabase.rpc('respond_booking_reschedule', { p_booking_id: bookingId, p_decision: decision });
  if (error) throw error;
}

export async function withdrawBookingReschedule(bookingId: string) {
  const { error } = await supabase.rpc('withdraw_booking_reschedule', { p_booking_id: bookingId });
  if (error) throw error;
}

export async function reportBookingNoShow(bookingId: string) {
  const { error } = await supabase.rpc('report_booking_no_show', { p_booking_id: bookingId });
  if (error) throw error;
}

export async function createBookingDispute(bookingId: string, category: BookingDisputeCategory, description: string) {
  const { error } = await supabase.rpc('create_booking_dispute', { p_booking_id: bookingId, p_category: category, p_description: description });
  if (error) throw error;
}

export async function getMyBooking(bookingId: string): Promise<BookingDetail | null> {
  const { data, error } = await supabase
    .rpc('get_my_booking', { p_booking_id: bookingId })
    .maybeSingle();
  if (error) throw error;
  return data ? normalizeBookingDetail(data as BookingDetailRpcRow) : null;
}

export async function transitionBooking(
  bookingId: string,
  action: BookingAction,
): Promise<BookingTransitionResult> {
  const rpc = action === 'start'
    ? 'start_booking'
    : action === 'request_completion'
      ? 'request_booking_completion'
      : 'confirm_booking_completion';
  const { data, error } = await supabase
    .rpc(rpc, buildBookingTransitionParams(bookingId))
    .single();
  if (error) throw error;
  return data as BookingTransitionResult;
}
