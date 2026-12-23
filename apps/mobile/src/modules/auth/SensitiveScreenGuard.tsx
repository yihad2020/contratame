import * as ScreenCapture from 'expo-screen-capture';
import { usePathname } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { isSensitivePathname } from '@/modules/auth/screen-privacy';

const CAPTURE_KEY = 'contratame-sensitive-screen';

export function SensitiveScreenGuard() {
  const pathname = usePathname();
  const protectedScreen = Platform.OS !== 'web' && isSensitivePathname(pathname);

  useEffect(() => {
    if (!protectedScreen) return;
    void ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY).catch(() => undefined);
    return () => {
      void ScreenCapture.allowScreenCaptureAsync(CAPTURE_KEY).catch(() => undefined);
    };
  }, [protectedScreen]);

  return null;
}
