import { supabase } from '@/lib/supabase';
import {
  indexPublicWorkerVerifications,
  normalizePublicWorkerVerifications,
} from '@/modules/verification/verification-model';

const MAX_IDS_PER_REQUEST = 50;

export async function loadPublicWorkerVerifications(workerIds: string[]): Promise<Map<string, boolean>> {
  const uniqueIds = [...new Set(workerIds)];
  const index = new Map<string, boolean>();
  for (let start = 0; start < uniqueIds.length; start += MAX_IDS_PER_REQUEST) {
    const { data, error } = await supabase.rpc('get_public_worker_verifications', {
      p_worker_ids: uniqueIds.slice(start, start + MAX_IDS_PER_REQUEST),
    });
    if (error) throw error;
    indexPublicWorkerVerifications(normalizePublicWorkerVerifications(data)).forEach((value, key) => index.set(key, value));
  }
  return index;
}
