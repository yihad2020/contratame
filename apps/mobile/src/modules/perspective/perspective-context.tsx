import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/modules/auth/auth-context';
import { resolvePerspective } from '@/modules/perspective/perspective-model';
import {
  getMyWorkerModeEligibility,
  readStoredPerspective,
  writeStoredPerspective,
} from '@/modules/perspective/perspective-service';
import type { AppPerspective, WorkerModeEligibility } from '@/modules/perspective/types';

type PerspectiveContextValue = {
  perspective: AppPerspective;
  canUseWorkerMode: boolean;
  checking: boolean;
  setPerspective(next: AppPerspective): Promise<boolean>;
  refreshEligibility(): Promise<void>;
};

const PerspectiveContext = createContext<PerspectiveContextValue | null>(null);

/**
 * RF-146..RF-150 (IMP-028). Customer mode is the default. Worker mode is only
 * available when PostgreSQL reports an approved worker profile; it is checked
 * when the session loads and whenever the app returns to the foreground.
 */
export function PerspectiveProvider({ children }: PropsWithChildren) {
  const { user, state } = useAuth();
  const profileId = state === 'active' ? user?.id ?? null : null;
  const [eligibility, setEligibility] = useState<WorkerModeEligibility | null>(null);
  const [preferred, setPreferred] = useState<AppPerspective>('customer');
  const [checking, setChecking] = useState(false);
  const profileRef = useRef(profileId);

  const refreshEligibility = useCallback(async () => {
    const requested = profileRef.current;
    if (!requested) return;
    setChecking(true);
    try {
      const [stored, next] = await Promise.all([
        readStoredPerspective(requested).catch(() => null),
        getMyWorkerModeEligibility(),
      ]);
      if (profileRef.current !== requested) return;
      setEligibility(next);
      const resolved = resolvePerspective(stored, next);
      setPreferred(resolved);
      if (stored === 'worker' && resolved === 'customer') {
        await writeStoredPerspective(requested, 'customer').catch(() => undefined);
      }
    } catch {
      // Unknown eligibility never grants worker mode.
      if (profileRef.current === requested) {
        setEligibility(null);
        setPreferred('customer');
      }
    } finally {
      if (profileRef.current === requested) setChecking(false);
    }
  }, []);

  useEffect(() => {
    profileRef.current = profileId;
    const timer = setTimeout(() => {
      setEligibility(null);
      setPreferred('customer');
      if (profileId) void refreshEligibility();
    }, 0);
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && profileRef.current) void refreshEligibility();
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, [profileId, refreshEligibility]);

  const canUseWorkerMode = eligibility?.isEligible === true;
  const perspective = resolvePerspective(preferred, eligibility);

  const setPerspective = useCallback(async (next: AppPerspective) => {
    const owner = profileRef.current;
    if (!owner) return false;
    if (next === 'worker' && !canUseWorkerMode) return false;
    setPreferred(next);
    await writeStoredPerspective(owner, next).catch(() => undefined);
    return true;
  }, [canUseWorkerMode]);

  const value = useMemo<PerspectiveContextValue>(() => ({
    perspective, canUseWorkerMode, checking, setPerspective, refreshEligibility,
  }), [canUseWorkerMode, checking, perspective, refreshEligibility, setPerspective]);

  return <PerspectiveContext.Provider value={value}>{children}</PerspectiveContext.Provider>;
}

export function usePerspective() {
  const context = useContext(PerspectiveContext);
  if (!context) throw new Error('usePerspective debe usarse dentro de PerspectiveProvider.');
  return context;
}
