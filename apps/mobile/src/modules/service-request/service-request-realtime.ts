import { supabase } from '@/lib/supabase';

let requestChannelSequence = 0;

type ChangedRow = { related_entity_type?: unknown; related_entity_id?: unknown };

/** Booking events carry the booking id, so they are treated as relevant to the open request. */
export function isRequestChange(row: unknown, requestId: string) {
  if (!row || typeof row !== 'object') return false;
  const { related_entity_type: type, related_entity_id: id } = row as ChangedRow;
  return type === 'booking' || (type === 'service_request' && id === requestId);
}

/**
 * IMP-073: live changes of the open request. Every quote, acceptance and
 * cancellation made by the other participant writes a notification for this
 * account, already published to Realtime under owner-only RLS. Listening there
 * avoids exposing quotes or service_requests as readable tables; the event only
 * triggers a reload through the authorized RPCs.
 */
export function subscribeToRequestChanges(profileId: string, requestId: string, onChange: () => void) {
  requestChannelSequence += 1;
  const channel = supabase
    .channel(`service-request:${requestId}:${requestChannelSequence}`)
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'notifications',
      filter: `profile_id=eq.${profileId}`,
    }, (payload) => { if (isRequestChange(payload.new, requestId)) onChange(); })
    // Also after a reconnection, to recover anything sent while disconnected.
    .subscribe((status) => { if (status === 'SUBSCRIBED') onChange(); });

  return () => { void supabase.removeChannel(channel); };
}
