import { router } from 'expo-router';

import { AppButton } from '@/components/ui/AppButton';
import { LoadingState } from '@/components/ui/LoadingState';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage } from '@/components/ui/Typography';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';
import { WorkerManageScreen } from '@/modules/worker/screens/WorkerManageScreen';

export default function WorkerManageRoute() {
  const { draft, loading, error, reload } = useWorkerOnboarding();
  // Saving reloads the draft: keep the form on screen instead of flashing a loader.
  if (draft) return <WorkerManageScreen />;
  if (loading) return <LoadingState />;
  return (
    <Screen>
      <ErrorMessage>{error ?? 'No se pudo cargar tu perfil laboral.'}</ErrorMessage>
      <AppButton label="Reintentar" onPress={() => void reload().catch(() => undefined)} />
      <AppButton label="Volver al inicio" variant="ghost" onPress={() => router.replace('/(app)/home')} />
    </Screen>
  );
}
