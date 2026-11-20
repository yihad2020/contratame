import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/AppIcon';
import { HomeActionBanner } from '@/components/ui/HomeActionBanner';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { HomeAttentionBanner } from '@/modules/notification/components/HomeAttentionBanner';
import { useHomeAttention } from '@/modules/notification/use-home-attention';
import { PerspectiveSwitch } from '@/modules/perspective/components/PerspectiveSwitch';
import { usePerspective } from '@/modules/perspective/perspective-context';
import type { WorkerProfile } from '@/modules/worker/types';
import { workerFailureMessage } from '@/modules/worker/worker-errors';
import { getWorkerCardCopy } from '@/modules/worker/validation';
import { getOwnWorkerProfile, startOrResumeWorkerOnboarding } from '@/modules/worker/worker-service';

export default function HomeScreen() {
  const { profile, user } = useAuth();
  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [workerLoading, setWorkerLoading] = useState(true);
  const [workerLoadError, setWorkerLoadError] = useState<string | null>(null);
  const [startingWorker, setStartingWorker] = useState(false);
  const startingWorkerRef = useRef(false);
  const { perspective, refreshEligibility } = usePerspective();
  const attention = useHomeAttention(user?.id ?? null, perspective);

  useFocusEffect(useCallback(() => {
    let active = true;
    setWorkerLoading(true);
    setWorkerLoadError(null);
    void getOwnWorkerProfile()
      .then((result) => { if (active) setWorker(result); })
      .catch((cause) => { if (active) setWorkerLoadError(workerFailureMessage(cause, 'No se pudo consultar tu perfil laboral. Toca la tarjeta para reintentar.', 'load worker status')); })
      .finally(() => { if (active) setWorkerLoading(false); });
    void refreshEligibility();
    return () => { active = false; };
  }, [refreshEligibility]));

  const workerCopy = getWorkerCardCopy(worker?.approval_status ?? null);

  async function openWorkerProfile() {
    if (startingWorkerRef.current || workerLoading) return;
    startingWorkerRef.current = true;
    setStartingWorker(true);
    try {
      const current = await startOrResumeWorkerOnboarding();
      setWorker(current);
      setWorkerLoadError(null);
      router.push('/(app)/worker-onboarding' as never);
    } catch (cause) {
      const message = workerFailureMessage(cause, 'Inténtalo nuevamente.', 'start or resume worker');
      setWorkerLoadError(message);
      Alert.alert('No pudimos abrir tu perfil', message);
    } finally { startingWorkerRef.current = false; setStartingWorker(false); }
  }

  return (
    <Screen contentStyle={styles.screen} footer={<MarketplaceNav active="home" />} header={<MarketplaceHeader
        action={{
          label: 'Abrir notificaciones',
          icon: 'notifications',
          badgeCount: attention.unreadCount,
          onPress: () => router.push('/(app)/notifications' as never),
        }}
        brand
        title={`Hola, ${profile?.first_name ?? 'bienvenido'}.`}
        subtitle="¿Qué arreglamos hoy?"
      />}>
      <PerspectiveSwitch />
      <HomeAttentionBanner
        attention={attention.attention}
        failure={attention.failure}
        loading={attention.loading}
        onOpen={() => void attention.open()}
        onRetry={() => void attention.reload()}
        opening={attention.opening}
      />
      <HomeActionBanner
        onExplore={() => router.push('/(app)/explore' as never)}
        onWorkerPress={() => void openWorkerProfile()}
        startingWorker={startingWorker}
        workerDescription={startingWorker ? 'Preparando tu perfil…' : workerLoading ? 'Cargando tu estado laboral…' : workerCopy.description}
        workerError={workerLoadError}
        workerLoading={workerLoading}
        workerTitle={workerLoadError ? 'Reintentar perfil laboral' : workerCopy.title}
      />
      <View style={styles.profileSection}>
        <SectionHeader
          actionLabel="Editar"
          onAction={() => router.push('/(app)/profile')}
          title="Tu perfil"
        />
        <Pressable accessibilityRole="button" onPress={() => router.push('/(app)/profile')} style={({ pressed }) => [styles.profileSurface, pressed && styles.profilePressed]}>
          <View style={styles.profileAvatar}><AppIcon name="account" color={colors.primary} /></View>
          <View style={styles.profileCopy}>
            <Text style={styles.profileName}>{profile ? profile.first_name + ' ' + profile.last_name : 'Cuenta Contrátame!'}</Text>
            <Text numberOfLines={1} style={styles.email}>{user?.email}</Text>
          </View>
          <AppIcon name="chevronRight" color={colors.textSecondary} />
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.xxl, paddingTop: spacing.lg },
  profileSection: { gap: spacing.xs, marginTop: spacing.xs },
  profileSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md,
    backgroundColor: colors.transparent,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  profileAvatar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  profileCopy: { flex: 1, gap: spacing.xxs },
  profilePressed: { backgroundColor: colors.surfaceMuted },
  profileName: { color: colors.text, ...typography.bodyStrong },
  email: { color: colors.textSecondary, ...typography.caption },
});
