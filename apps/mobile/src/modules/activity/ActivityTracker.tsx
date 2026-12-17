import { usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';

import { classifyActivityRoute } from '@/modules/activity/activity-route';
import { recordFunctionalActivity } from '@/modules/activity/activity-service';

export function ActivityTracker() {
  const pathname = usePathname();
  const lastEventKey = useRef<string | null>(null);

  useEffect(() => {
    const event = classifyActivityRoute(pathname);
    if (!event) return;

    const key = `${event.module}:${event.action}:${event.screen}`;
    if (key === lastEventKey.current) return;
    lastEventKey.current = key;

    // Telemetry is best-effort: it must never delay or block navigation.
    void recordFunctionalActivity(event).catch(() => undefined);
  }, [pathname]);

  return null;
}
