import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { HomeActionBanner } from '@/components/ui/HomeActionBanner';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { HomeCategoryGrid } from '@/modules/marketplace/components/HomeCategoryGrid';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/modules/auth/auth-context';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { HomeAttentionBanner } from '@/modules/notification/components/HomeAttentionBanner';
import { useHomeAttention } from '@/modules/notification/use-home-attention';
import { PerspectiveSwitch } from '@/modules/perspective/components/PerspectiveSwitch';
import { usePerspective } from '@/modules/perspective/perspective-context';
import { ReviewPromptCard } from '@/modules/review/components/ReviewPromptCard';
import { usePendingReview } from '@/modules/review/pending-review';
import { AvailabilityTodayCard } from '@/modules/worker/components/AvailabilityTodayCard';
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
  const pendingReview = usePendingReview(perspective === 'customer');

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
      >
        <Pressable
          accessibilityLabel="Buscar oficios o servicios"
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/(app)/explore', params: { focus: '1' } } as never)}
          style={({ pressed }) => [styles.search, pressed && styles.pressed]}
        >
          <AppIcon name="search" color={colors.textSecondary} size={sizing.iconMd} />
          <Text numberOfLines={1} style={styles.searchText}>Buscar oficios o servicios</Text>
          <View style={styles.searchGo}><AppIcon name="search" color={colors.white} size={sizing.iconSm} /></View>
        </Pressable>
      </MarketplaceHeader>}>
      <PerspectiveSwitch />
      <HomeAttentionBanner
        attention={attention.attention}
        failure={attention.failure}
        loading={attention.loading}
        onOpen={() => void attention.open()}
        onRetry={() => void attention.reload()}
        opening={attention.opening}
      />
      {pendingReview.review ? <ReviewPromptCard {...pendingReview.review} onDismiss={pendingReview.dismiss} /> : null}
      {perspective === 'worker' && worker?.approval_status === 'approved' ? (
        <AvailabilityTodayCard onManage={() => router.push('/(app)/worker-onboarding/manage' as never)} />
      ) : null}
      <HomeActionBanner
        onExplore={() => router.push('/(app)/explore' as never)}
        onWorkerPress={() => void openWorkerProfile()}
        startingWorker={startingWorker}
        workerDescription={startingWorker ? 'Preparando tu perfil…' : workerLoading ? 'Cargando tu estado laboral…' : workerCopy.description}
        workerError={workerLoadError}
        workerLoading={workerLoading}
        workerTitle={workerLoadError ? 'Reintentar perfil laboral' : workerCopy.title}
      >
        <HomeCategoryGrid />
      </HomeActionBanner>
      <View style={styles.profileSection}>
        <View style={styles.profileHeader}>
          <Text accessibilityRole="header" style={styles.profileTitle}>Tu perfil</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/(app)/profile')} style={styles.editAction}>
            <Text style={styles.editLabel}>Editar</Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={() => router.push('/(app)/profile')} style={({ pressed }) => [styles.profileSurface, pressed && styles.profilePressed]}>
          <UserAvatar name={profile ? `${profile.first_name} ${profile.last_name}` : 'Contrátame'} path={profile?.avatar_path} size={44} testID="home-profile-avatar" />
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
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  pressed: { opacity: 0.85 },
  search: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingLeft: spacing.lg,
    paddingRight: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  searchText: { flex: 1, color: colors.textSecondary, fontSize: 16 },
  searchGo: { width: 40, height: 40, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.green },
  profileSection: { gap: spacing.xs },
  profileHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  profileTitle: { flexShrink: 1, color: colors.ink, fontSize: 21, lineHeight: 26, fontWeight: '800', letterSpacing: -0.3 },
  editAction: { minHeight: sizing.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm },
  editLabel: { color: colors.primary, ...typography.label, fontWeight: '700' },
  profileSurface: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.md,
    backgroundColor: colors.transparent,
    borderBottomWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
  },
  profileCopy: { flex: 1, gap: spacing.xxs },
  profilePressed: { backgroundColor: colors.surfaceMuted },
  profileName: { color: colors.text, ...typography.bodyStrong },
  email: { color: colors.textSecondary, ...typography.caption },
});
