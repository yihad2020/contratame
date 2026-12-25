import { supabase } from '@/lib/supabase';
import { normalizeWorkerSummary, type WorkerSummary } from '@/modules/worker-summary/worker-summary-model';

export const SUMMARY_BATCH_SIZE = 50;

export async function loadWorkerSummaries(workerIds: string[]): Promise<Map<string, WorkerSummary>> {
  const ids = [...new Set(workerIds)];
  const batches: string[][] = [];
  for (let index = 0; index < ids.length; index += SUMMARY_BATCH_SIZE) batches.push(ids.slice(index, index + SUMMARY_BATCH_SIZE));
  const pages = await Promise.all(batches.map(async (batch) => {
    const { data, error } = await supabase.rpc('get_public_worker_summaries', { p_worker_ids: batch });
    if (error) throw error;
    return (data ?? []) as unknown[];
  }));
  const summaries = new Map<string, WorkerSummary>();
  pages.flat().forEach((row) => {
    const summary = normalizeWorkerSummary(row);
    if (summary) summaries.set(summary.workerId, summary);
  });
  return summaries;
}
