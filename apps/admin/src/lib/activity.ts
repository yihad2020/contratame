import type {
  ActivityAction,
  ActivityModule,
  AdminActivityEvent,
} from '@/lib/activity-types';
import { createSupabaseServerClient } from '@/lib/supabase/server';

function asActivityEvents(value: unknown): AdminActivityEvent[] {
  return Array.isArray(value) ? value as AdminActivityEvent[] : [];
}

export async function listActivityEvents(filters: {
  profileId: string | null;
  module: ActivityModule | null;
  action: ActivityAction | null;
  beforeCreatedAt: string | null;
  beforeId: number | null;
}) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('admin_list_activity_events', {
    p_profile_id: filters.profileId,
    p_module: filters.module,
    p_action: filters.action,
    p_before_created_at: filters.beforeCreatedAt,
    p_before_id: filters.beforeId,
    p_limit: 51,
  });
  if (error) throw error;
  const rows = asActivityEvents(data);
  return { events: rows.slice(0, 50), hasMore: rows.length > 50 };
}
