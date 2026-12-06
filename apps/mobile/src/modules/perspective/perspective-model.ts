import type { AppPerspective, WorkerModeEligibility } from '@/modules/perspective/types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** RF-146: a stored preference never grants worker mode by itself. */
export function resolvePerspective(stored: unknown, eligibility: WorkerModeEligibility | null): AppPerspective {
  return stored === 'worker' && eligibility?.isEligible === true ? 'worker' : 'customer';
}

export function normalizeEligibility(value: unknown): WorkerModeEligibility {
  const row = Array.isArray(value) ? value[0] : value;
  if (!row || typeof row !== 'object') return { isEligible: false, workerId: null };
  const record = row as Record<string, unknown>;
  const isEligible = record.is_eligible === true;
  const workerId = isEligible && typeof record.worker_id === 'string' && UUID_PATTERN.test(record.worker_id)
    ? record.worker_id
    : null;
  return { isEligible: isEligible && workerId !== null, workerId };
}

export const perspectiveCopy: Record<AppPerspective, {
  label: string;
  requestsSubtitle: string;
  bookingsSubtitle: string;
  emptyRequestsTitle: string;
  emptyRequestsBody: string;
}> = {
  customer: {
    label: 'Modo cliente',
    requestsSubtitle: 'Solicitudes que enviaste como cliente.',
    bookingsSubtitle: 'Trabajos que contrataste como cliente.',
    emptyRequestsTitle: 'Aún no enviaste solicitudes',
    emptyRequestsBody: 'Explora trabajadores aprobados y solicita uno de sus servicios activos.',
  },
  worker: {
    label: 'Modo trabajador',
    requestsSubtitle: 'Solicitudes que recibiste en tu perfil laboral.',
    bookingsSubtitle: 'Trabajos que realizas como trabajador.',
    emptyRequestsTitle: 'Aún no recibiste solicitudes',
    emptyRequestsBody: 'Las solicitudes dirigidas a tu perfil laboral aparecerán aquí.',
  },
};
