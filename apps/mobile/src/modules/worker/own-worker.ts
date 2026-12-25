import { useEffect, useState } from 'react';

import { getOwnWorkerProfile } from '@/modules/worker/worker-service';

/**
 * Worker profile id of the signed-in account, or null when it has none. A failed lookup
 * also returns null: the database still rejects hiring oneself.
 */
export async function loadOwnWorkerId(): Promise<string | null> {
  try {
    return (await getOwnWorkerProfile())?.id ?? null;
  } catch (cause) {
    if (__DEV__) console.warn('[IMP-072] own worker profile unavailable', cause);
    return null;
  }
}

export function useOwnWorkerId() {
  const [workerId, setWorkerId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    void loadOwnWorkerId().then((id) => { if (active) setWorkerId(id); });
    return () => { active = false; };
  }, []);
  return workerId;
}
