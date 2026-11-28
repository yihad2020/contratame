import type { PublicWorkerVerification } from '@/modules/verification/types';

export const WORKER_VERIFIED_LABEL = 'Trabajador verificado';

export function normalizePublicWorkerVerifications(rows: unknown): PublicWorkerVerification[] {
  if (!Array.isArray(rows)) return [];
  return rows
    .filter((row): row is { worker_id: unknown; is_verified: unknown } => typeof row === 'object' && row !== null)
    .filter((row) => typeof row.worker_id === 'string')
    .map((row) => ({ worker_id: row.worker_id as string, is_verified: row.is_verified === true }));
}

export function indexPublicWorkerVerifications(rows: PublicWorkerVerification[]) {
  return new Map(rows.map((row) => [row.worker_id, row.is_verified]));
}

export function isWorkerVerified(index: Map<string, boolean>, workerId: string) {
  return index.get(workerId) === true;
}
