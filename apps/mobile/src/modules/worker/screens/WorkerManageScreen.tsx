import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { colors, spacing, typography } from '@/constants/theme';
import { AvailabilityTodayCard } from '@/modules/worker/components/AvailabilityTodayCard';
import { PortfolioPhotosEditor } from '@/modules/worker/components/PortfolioPhotosEditor';
import { WeeklyScheduleEditor } from '@/modules/worker/components/WeeklyScheduleEditor';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';

/** IMP-071: the only laboral data an approved worker changes without a new review: photos and hours. */
export function WorkerManageScreen() {
  const { draft, reload } = useWorkerOnboarding();
  const [scheduleVersion, setScheduleVersion] = useState(0);
  if (!draft) return null;
  const header = <MarketplaceHeader back={() => router.back()} eyebrow="Perfil laboral" title="Mis fotos y horario" subtitle="Lo que ven los clientes antes de elegirte." />;
  // The saved change stands even if refreshing the screen fails; the provider keeps the last data.
  const refresh = () => reload().catch(() => undefined);

  if (draft.worker.approval_status !== 'approved') {
    return (
      <Screen contentStyle={styles.screen} header={header}>
        <Text style={styles.note}>Podrás cambiar tus fotos y horario desde aquí cuando tu perfil laboral esté aprobado.</Text>
        <AppButton label="Ver mi perfil laboral" onPress={() => router.replace('/(app)/worker-onboarding/status' as never)} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen} header={header}>
      <AvailabilityTodayCard refreshKey={scheduleVersion} showLoadFailure />
      <WeeklyScheduleEditor
        availability={draft.availability}
        onSaved={() => { setScheduleVersion((value) => value + 1); return refresh(); }}
      />
      <PortfolioPhotosEditor onSaved={refresh} photos={draft.portfolio} workerId={draft.worker.id} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  note: { color: colors.text, ...typography.body },
});
