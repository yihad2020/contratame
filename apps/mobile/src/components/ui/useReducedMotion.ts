import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * IMP-046: follows the system "remove animations" / reduce motion setting.
 * Components skip their transitions while it is on.
 */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => { if (mounted) setReduced(enabled); })
      .catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  return reduced;
}

/** Step-to-step transition length (ms). The brief asks for roughly 180–240 ms. */
export const STEP_TRANSITION_MS = 200;
