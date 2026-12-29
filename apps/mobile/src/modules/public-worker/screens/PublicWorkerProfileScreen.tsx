import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { IconButton } from '@/components/ui/IconButton';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { MarketplaceNav } from '@/components/ui/MarketplaceNav';
import { Screen } from '@/components/ui/Screen';
import { ErrorMessage, FeedbackMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import { useWorkerAvatarPaths } from '@/modules/avatar/use-worker-avatars';
import { FavoriteButton } from '@/modules/favorite/components/FavoriteButton';
import { useWorkerFavorites } from '@/modules/favorite/use-worker-favorites';
import { formatMarketplacePrice } from '@/modules/marketplace/validation';
import { PortfolioGallery } from '@/modules/public-worker/components/PortfolioGallery';
import { WhatsappContactButton } from '@/modules/public-worker/components/WhatsappContactButton';
import { publicWorkerFailureMessage } from '@/modules/public-worker/public-worker-errors';
import {
  formatServiceRadius,
  normalizePublicWorkerId,
} from '@/modules/public-worker/public-worker-model';
import { loadPublicWorkerProfile } from '@/modules/public-worker/public-worker-service';
import type { PublicWorkerProfileLoad } from '@/modules/public-worker/types';
import { ReviewCard } from '@/modules/review/components/ReviewCard';
import { formatAverageRating } from '@/modules/review/review-model';
import { loadOwnWorkerId } from '@/modules/worker/own-worker';
import { AvailabilityPill } from '@/modules/worker-summary/components/AvailabilityPill';
import { TrustBadges } from '@/modules/worker-summary/components/TrustBadges';
import { useWorkerSummaries } from '@/modules/worker-summary/use-worker-summaries';
import { formatWeeklySchedule } from '@/modules/worker-summary/worker-summary-model';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'unavailable' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; value: PublicWorkerProfileLoad; isOwnProfile: boolean };

export function PublicWorkerProfileScreen({ workerIdParam }: { workerIdParam: string | string[] | undefined }) {
  const workerId = normalizePublicWorkerId(workerIdParam);
  return (
    <Screen
      contentStyle={styles.screen}
      footer={<MarketplaceNav active="explore" />}
      header={<MarketplaceHeader back={() => router.back()} eyebrow="Trabajador" title="Perfil" subtitle="Experiencia, servicios y zona pública" />}
    >
      {workerId
        ? <ValidPublicWorkerProfile key={workerId} workerId={workerId} />
        : <UnavailableProfile validId={false} />}
    </Screen>
  );
}

function ValidPublicWorkerProfile({ workerId }: { workerId: string }) {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setState({ kind: 'loading' });
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    let current = true;
    void Promise.all([loadPublicWorkerProfile(workerId), loadOwnWorkerId()])
      .then(([value, ownWorkerId]) => {
        if (current) setState(value ? { kind: 'ready', value, isOwnProfile: value.profile.worker_id === ownWorkerId } : { kind: 'unavailable' });
      })
      .catch((cause) => {
        if (current) setState({ kind: 'error', message: publicWorkerFailureMessage(cause) });
      });
    return () => { current = false; };
  }, [attempt, workerId]);

  if (state.kind === 'loading') return <LoadingProfile />;
  if (state.kind === 'unavailable') return <UnavailableProfile validId />;
  if (state.kind === 'error') return <ErrorProfile message={state.message} retry={retry} />;
  return <ReadyProfile isOwnProfile={state.isOwnProfile} value={state.value} />;
}

function LoadingProfile() {
  return (
    <View accessibilityRole="progressbar" style={styles.stateCard}>
      <ActivityIndicator color={colors.primary} size="large" />
      <Text style={styles.stateTitle}>Cargando perfil laboral…</Text>
      <Text style={styles.muted}>Estamos consultando la información pública vigente.</Text>
    </View>
  );
}

function UnavailableProfile({ validId }: { validId: boolean }) {
  return (
    <View style={styles.stateCard}>
      <View style={styles.stateIcon}><AppIcon name="briefcase" color={colors.primary} size={sizing.iconLg} /></View>
      <Text style={styles.stateTitle}>Perfil no disponible</Text>
      <Text style={styles.muted}>{validId
        ? 'Este trabajador ya no está disponible públicamente o el perfil no existe.'
        : 'El identificador del trabajador no es válido.'}</Text>
      <AppButton label="Volver a Explorar" variant="secondary" onPress={() => router.replace('/(app)/explore' as never)} />
    </View>
  );
}

function ErrorProfile({ message, retry }: { message: string; retry: () => void }) {
  return (
    <View style={styles.stateCard}>
      <ErrorMessage>{message}</ErrorMessage>
      <AppButton label="Reintentar" onPress={retry} />
      <AppButton label="Volver a Explorar" variant="secondary" onPress={() => router.replace('/(app)/explore' as never)} />
    </View>
  );
}

function ReadyProfile({ isOwnProfile, value }: { isOwnProfile: boolean; value: PublicWorkerProfileLoad }) {
  const { profile } = value;
  const avatarPaths = useWorkerAvatarPaths([profile.worker_id]);
  const summary = useWorkerSummaries([profile.worker_id]).get(profile.worker_id);
  const favorites = useWorkerFavorites([profile.worker_id]);
  const schedule = formatWeeklySchedule(profile.availability);
  return (
    <>
      {isOwnProfile ? (
        <FeedbackMessage tone="info">Este es tu perfil público, tal como lo ven los clientes. No puedes solicitarte un servicio a ti mismo.</FeedbackMessage>
      ) : null}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <UserAvatar name={profile.display_name} path={avatarPaths[profile.worker_id]} size={72} testID="public-worker-avatar" />
          <View style={styles.heroCopy}>
            <Text style={styles.name}>{profile.display_name}</Text>
            <View style={styles.locationRow}>
              <AppIcon name="location" color={colors.green} size={sizing.iconSm} />
              <Text style={styles.location}>{profile.public_area_label}, {profile.city}, {profile.department}</Text>
            </View>
          </View>
        </View>
        <TrustBadges
          averageRating={value.reputation.average_rating}
          completedBookingCount={summary?.completedBookingCount}
          isVerified={profile.is_verified}
          reviewCount={value.reputation.review_count}
        />
        <AvailabilityPill showSchedule={false} summary={summary} />
        <View style={styles.heroMeta}>
          <View style={styles.metaPill}><AppIcon name="briefcase" color={colors.primary} size={sizing.iconSm} /><Text style={styles.metaPillText}>{profile.years_experience === null ? 'Experiencia no indicada' : `${profile.years_experience} años de experiencia`}</Text></View>
          <View style={styles.metaPill}><AppIcon name="location" color={colors.success} size={sizing.iconSm} /><Text style={styles.metaPillText}>{formatServiceRadius(profile.service_radius_m)}</Text></View>
        </View>
        {profile.professional_bio ? <Text style={styles.bio}>{profile.professional_bio}</Text> : null}
        {isOwnProfile ? null : (
          <View style={styles.contextActions}>
            <FavoriteButton
              isFavorite={favorites.states.get(profile.worker_id)}
              onToggle={(wasFavorite) => void favorites.toggle(profile.worker_id, wasFavorite)}
              workerName={profile.display_name}
            />
            <IconButton accessibilityLabel="Reportar perfil" icon="report" tone="neutral" onPress={() => router.push({ pathname: '/(app)/worker/[workerId]/report', params: { workerId: profile.worker_id } } as never)} />
          </View>
        )}
      </View>

      {profile.portfolio.length ? (
        <Section title="Trabajos realizados">
          {value.portfolioImageWarning ? (
            <FeedbackMessage tone="info">Algunas fotos no pudieron cargarse. La información del perfil sigue disponible.</FeedbackMessage>
          ) : null}
          <PortfolioGallery items={profile.portfolio} />
        </Section>
      ) : null}

      <Section title="Servicios">
        {profile.services.map((service) => (
          <View key={service.service_id} style={styles.detailRow}>
            <View style={styles.detailIcon}><AppIcon name="tools" size={sizing.iconSm} /></View>
            <View style={styles.detailCopy}>
              <Text style={styles.detailTitle}>{service.title}</Text>
              <Text style={styles.category}>{service.category_name}</Text>
              {service.description ? <Text style={styles.muted}>{service.description}</Text> : null}
              <Text style={styles.price}>{formatMarketplacePrice(service.pricing_type, service.price_bob)}</Text>
            </View>
          </View>
        ))}
      </Section>

      <Section title="Disponibilidad semanal">
        {schedule.length ? schedule.map((line) => (
          <View key={line} style={styles.scheduleRow}>
            <AppIcon name="time" color={colors.success} size={sizing.iconSm} />
            <Text style={styles.detailTitle}>{line}</Text>
          </View>
        )) : <Text style={styles.muted}>El trabajador no publicó horarios recurrentes.</Text>}
      </Section>

      <Section title="Reseñas">
        <Text style={styles.reputation}>{formatAverageRating(value.reputation.average_rating, value.reputation.review_count)}</Text>
        {value.reputation.reviews.length ? value.reputation.reviews.map((review) => (
          <ReviewCard key={review.review_id} review={review} />
        )) : <Text style={styles.muted}>No hay reseñas todavía.</Text>}
        {value.reputation.review_count > value.reputation.reviews.length ? (
          <Text style={styles.muted}>Se muestran las {value.reputation.reviews.length} reseñas más recientes.</Text>
        ) : null}
      </Section>
      {isOwnProfile ? null : (
        <View style={styles.contactActions}>
          <AppButton
            icon="calendar"
            label="Solicitar servicio"
            onPress={() => router.push({ pathname: '/(app)/worker/[workerId]/request', params: { workerId: profile.worker_id } } as never)}
          />
          <WhatsappContactButton phone={value.whatsappPhone} workerName={profile.display_name} />
        </View>
      )}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <View style={styles.section}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>;
}

const styles = StyleSheet.create({
  screen: { gap: spacing.xl, paddingTop: spacing.lg },
  stateCard: { minHeight: 260, gap: spacing.md, alignItems: 'stretch', justifyContent: 'center', padding: spacing.xl, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface },
  stateIcon: { width: 64, height: 64, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  stateTitle: { color: colors.navy, textAlign: 'center', ...typography.title },
  hero: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingBottom: spacing.lg, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.transparent },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroCopy: { flex: 1, gap: spacing.xs },
  name: { color: colors.navy, ...typography.title },
  locationRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  location: { flex: 1, color: colors.textSecondary, ...typography.label },
  heroMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metaPill: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.surfaceMuted },
  metaPillText: { flexShrink: 1, color: colors.textSecondary, ...typography.caption },
  contextActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border },
  bio: { color: colors.text, ...typography.body },
  section: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.lg, borderTopWidth: 2, borderTopColor: colors.ink, backgroundColor: colors.transparent },
  sectionTitle: { color: colors.textSecondary, ...typography.overline, textTransform: 'uppercase' },
  detailRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  detailIcon: { width: 28, height: 38, alignItems: 'flex-start', justifyContent: 'center' },
  scheduleRow: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  detailCopy: { flex: 1, gap: spacing.xs },
  detailTitle: { flex: 1, color: colors.text, ...typography.bodyStrong },
  category: { color: colors.primary, ...typography.caption, fontWeight: '700' },
  price: { color: colors.navy, ...typography.label },
  reputation: { color: colors.warning, ...typography.bodyStrong },
  muted: { color: colors.textSecondary, ...typography.body },
  contactActions: { gap: spacing.sm },
});
