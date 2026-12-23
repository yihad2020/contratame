import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { LoadingState } from '@/components/ui/LoadingState';
import { colors } from '@/constants/theme';
import { BiometricUnlockScreen } from '@/modules/auth/BiometricUnlockScreen';
import { AuthProvider, useAuth } from '@/modules/auth/auth-context';
import { SensitiveScreenGuard } from '@/modules/auth/SensitiveScreenGuard';

void SplashScreen.preventAutoHideAsync();

function Routes() {
  const { biometricLocked, passwordRecovery, securityReady, state } = useAuth();

  useEffect(() => {
    if (state !== 'loading' && securityReady) void SplashScreen.hideAsync();
  }, [securityReady, state]);

  if (state === 'loading' || !securityReady) return <LoadingState />;
  if (state === 'active' && biometricLocked && !passwordRecovery) return <BiometricUnlockScreen />;

  return (
    <>
      <SensitiveScreenGuard />
      <StatusBar style="dark" />
      <Stack screenOptions={{ animation: 'fade', contentStyle: { backgroundColor: colors.background }, headerShown: false }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <Routes />
    </AuthProvider>
  );
}
