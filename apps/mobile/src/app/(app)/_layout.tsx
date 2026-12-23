import { Redirect, Stack } from 'expo-router';

import { colors } from '@/constants/theme';
import { ActivityTracker } from '@/modules/activity/ActivityTracker';
import { useAuth } from '@/modules/auth/auth-context';
import { PendingAvatarUploader } from '@/modules/avatar/components/PendingAvatarUploader';
import { LegalAcceptanceGate } from '@/modules/legal/components/LegalAcceptanceGate';
import { PushNotificationManager } from '@/modules/notification/components/PushNotificationManager';
import { PerspectiveProvider } from '@/modules/perspective/perspective-context';

export default function ProtectedLayout() {
  const { state } = useAuth();

  if (state !== 'active') return <Redirect href="/" />;

  return (
    <LegalAcceptanceGate>
      <PerspectiveProvider>
        <PendingAvatarUploader />
        <ActivityTracker />
        <PushNotificationManager />
        <Stack screenOptions={{ animation: 'slide_from_right', contentStyle: { backgroundColor: colors.background }, headerShown: false }} />
      </PerspectiveProvider>
    </LegalAcceptanceGate>
  );
}
