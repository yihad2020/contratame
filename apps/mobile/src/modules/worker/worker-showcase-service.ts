import { supabase } from '@/lib/supabase';

export type AvailabilityToday = {
  /** Null while the worker has neither hours nor an answer for today. */
  isAvailableToday: boolean | null;
  /** True when the worker answered for today instead of following the weekly hours. */
  isManual: boolean;
};

function normalizeAvailabilityToday(value: unknown): AvailabilityToday | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  return {
    isAvailableToday: typeof row.is_available_today === 'boolean' ? row.is_available_today : null,
    isManual: row.is_manual === true,
  };
}

export async function getMyAvailabilityToday(): Promise<AvailabilityToday | null> {
  const { data, error } = await supabase.rpc('get_my_worker_availability_today').maybeSingle();
  if (error) throw error;
  return normalizeAvailabilityToday(data);
}

/** The answer expires at the end of the day in Bolivia. Null goes back to the weekly hours. */
export async function setMyAvailabilityToday(available: boolean | null): Promise<AvailabilityToday> {
  const { data, error } = await supabase.rpc('set_my_worker_availability_today', { p_available: available }).maybeSingle();
  if (error) throw error;
  const state = normalizeAvailabilityToday(data);
  if (!state) throw new Error('invalid availability response');
  return state;
}

/** Replaces the hours of these days only. Without hours the days are cleared. */
export async function setMySchedule(days: number[], hours: { start: string; end: string } | null) {
  const { error } = await supabase.rpc('set_my_worker_schedule', {
    p_days: days,
    p_start_time: hours?.start ?? null,
    p_end_time: hours?.end ?? null,
  });
  if (error) throw error;
}
