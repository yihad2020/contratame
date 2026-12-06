import { useEffect, useRef, useState, type PropsWithChildren } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { STEP_TRANSITION_MS, useReducedMotion } from '@/components/ui/useReducedMotion';

/**
 * IMP-046: short fade + slide when `stepKey` changes. It never delays input:
 * the new content is mounted and interactive immediately, the animation is
 * purely visual and is skipped when the system asks for reduced motion.
 */
export function StepTransition({ stepKey, direction = 1, children }: PropsWithChildren<{ stepKey: string | number; direction?: 1 | -1 }>) {
  const reduced = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(1));
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced) { progress.setValue(1); return; }
    progress.setValue(0);
    const animation = Animated.timing(progress, { toValue: 1, duration: STEP_TRANSITION_MS, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [progress, reduced, stepKey]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [16 * direction, 0] });
  return (
    <Animated.View style={[styles.root, { opacity: progress, transform: [{ translateX }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
