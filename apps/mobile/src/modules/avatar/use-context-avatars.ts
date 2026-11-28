import { useEffect, useMemo, useState } from 'react';

import { getContextAvatarPaths, type AvatarContextType } from '@/modules/avatar/avatar-service';

/** RF-158: paths scoped by a request, booking, conversation or report the caller may access. */
export function useContextAvatarPaths(contextType: AvatarContextType, contextIds: string[]) {
  const idsKey = useMemo(() => [...new Set(contextIds)].sort().join(','), [contextIds]);
  const key = `${contextType}:${idsKey}`;
  const [state, setState] = useState<{ key: string; paths: Record<string, string> }>({ key: '', paths: {} });

  useEffect(() => {
    if (!idsKey) return undefined;
    let active = true;
    void getContextAvatarPaths(contextType, idsKey.split(','))
      .then((paths) => { if (active) setState({ key, paths }); })
      .catch(() => { if (active) setState({ key, paths: {} }); });
    return () => { active = false; };
  }, [contextType, idsKey, key]);

  return state.key === key ? state.paths : {};
}
