import { useEffect, useState } from 'react';

import { getAvatarSignedUrl } from '@/modules/avatar/avatar-service';

export function useAvatarUrl(path: string | null | undefined) {
  const [resolved, setResolved] = useState<{ path: string; url: string | null } | null>(null);

  useEffect(() => {
    if (!path) return undefined;
    let active = true;
    void getAvatarSignedUrl(path)
      .then((url) => { if (active) setResolved({ path, url }); })
      .catch(() => { if (active) setResolved({ path, url: null }); });
    return () => { active = false; };
  }, [path]);

  return path && resolved?.path === path ? resolved.url : null;
}
