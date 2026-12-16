import { parsePlatformStatistics } from '@/lib/analytics-model';
import type { PlatformStatistics } from '@/lib/analytics-types';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function getPlatformStatistics(): Promise<PlatformStatistics> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('get_admin_platform_statistics');
  if (error) throw error;
  return parsePlatformStatistics(data);
}
