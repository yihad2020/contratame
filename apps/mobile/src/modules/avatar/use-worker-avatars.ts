import { useEffect, useMemo, useState } from 'react';

import { getWorkerAvatarPaths } from '@/modules/avatar/avatar-service';

/** RF-155: avatar paths for publicly eligible workers; failures fall back to initials. */
export function useWorkerAvatarPaths(workerIds: string[]) {
  const key = useMemo(() => [...new Set(workerIds)].sort().join(','), [workerIds]);
  const [state, setState] = useState<{ key: string; paths: Record<string, string> }>({ key: '', paths: {} });

  useEffect(() => {
    if (!key) return undefined;
    let active = true;
    void getWorkerAvatarPaths(key.split(','))
      .then((paths) => { if (active) setState({ key, paths }); })
      .catch(() => { if (active) setState({ key, paths: {} }); });
    return () => { active = false; };
  }, [key]);

  return state.key === key ? state.paths : {};
}
