import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { MarketplaceHeader } from '@/components/ui/MarketplaceHeader';
import { Screen } from '@/components/ui/Screen';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StatusBottomSheet } from '@/components/ui/StatusBottomSheet';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { ReviewTimeline } from '@/modules/worker/components/ReviewTimeline';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';
import { pricingLabels, weekdayLabels, type WorkerApprovalStatus } from '@/modules/worker/types';

type StatusCopy = {
  title: string;
  body: string;
  badge: string;
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  icon: AppIconName;
};

/** IMP-046: copy per real approval_status. Nothing here suggests automatic approval or a quality guarantee. */
export function workerStatusCopy(status: WorkerApprovalStatus): StatusCopy {
  switch (status) {
    case 'pending_approval':
      return {
        title: 'Perfil enviado',
        body: 'Un administrador revisará tu información laboral. Te avisaremos en Notificaciones cuando haya una decisión. Mientras tanto, tus datos laborales quedan en solo lectura.',
        badge: 'Revisión administrativa',
        tone: 'warning',
        icon: 'check',
      };
    case 'approved':
      return {
        title: 'Trabajador verificado',
        body: 'Tu perfil laboral fue aprobado por un administrador y ya puede aparecer públicamente en Explorar con la insignia «Trabajador verificado».',
        badge: 'Aprobado',
        tone: 'success',
        icon: 'certification',
      };
    case 'rejected':
      return {
        title: 'Corrige tu perfil',
        body: 'Tu información sigue guardada. Corrige lo indicado y vuelve a enviarla; el envío anterior queda en el historial.',
        badge: 'Requiere correcciones',
        tone: 'danger',
        icon: 'error',
      };
    case 'suspended':
      return {
        title: 'Perfil laboral suspendido',
        body: 'Tu perfil no está visible y la información laboral no puede editarse desde este módulo.',
        badge: 'Suspendido',
        tone: 'danger',
        icon: 'lock',
      };
    default:
      return {
        title: 'Continúa tu perfil',
        body: 'Tu borrador está guardado y puedes retomarlo cuando quieras.',
        badge: 'Borrador',
        tone: 'neutral',
        icon: 'briefcase',
      };
  }
}

const iconTint: Record<StatusCopy['tone'], { color: string; background: string }> = {
  success: { color: colors.success, background: colors.successSoft },
  warning: { color: colors.success, background: colors.successSoft },
  danger: { color: colors.danger, background: colors.dangerSoft },
  neutral: { color: colors.primary, background: colors.primarySoft },
};

export function WorkerStatusScreen() {
  const { draft } = useWorkerOnboarding();
  const params = useLocalSearchParams<{ sent?: string }>();
  const [sheetOpen, setSheetOpen] = useState(params.sent === '1');
  if (!draft) return null;
  const status = draft.worker.approval_status;
  const editable = status === 'draft' || status === 'rejected';
  const copy = workerStatusCopy(status);
  const tint = iconTint[copy.tone];
  const showTimeline = status === 'pending_approval' || status === 'approved' || status === 'rejected';

  const activeServices = draft.services.filter((service) => service.active);
  const activeAvailability = draft.availability.filter((range) => range.active);

  return (
    <Screen
      contentStyle={styles.screen}
      header={<MarketplaceHeader back={() => router.replace('/(app)/home')} eyebrow="Perfil laboral" title={copy.title} />}
    >
      <View style={styles.hero}>
        <View style={[styles.icon, { backgroundColor: tint.background }]}>
          <AppIcon color={tint.color} name={copy.icon} size={sizing.iconLg} />
        </View>
        <View style={styles.heroCopy}>
          <StatusBadge label={copy.badge} tone={copy.tone} />
          <Text style={styles.body}>{copy.body}</Text>
        </View>
      </View>

      {status === 'rejected' && draft.latestRejectionReason ? (
        <View style={styles.rejectionCard} testID="rejection-reason">
          <Text style={styles.rejectionLabel}>MOTIVO DE LA REVISIÓN</Text>
          <Text selectable style={styles.rejectionText}>{draft.latestRejectionReason}</Text>
        </View>
      ) : null}

      {editable ? (
        <AppButton label={status === 'rejected' ? 'Corregir y reenviar' : 'Continuar mi perfil'} onPress={() => router.replace('/(app)/worker-onboarding/step/1' as never)} />
      ) : null}

      {showTimeline ? <ReviewTimeline status={status} /> : null}

      {status !== 'suspended' ? (
        <InlineFeedbackBanner
          message={status === 'approved'
            ? 'La aprobación administrativa es la verificación del trabajador y no tuvo costo.'
            : 'Un administrador revisa tu perfil laboral sin costo.'}
          testID="free-verification-note"
          title="La verificación es gratuita"
          tone="success"
        />
      ) : null}

      {status === 'approved' ? (
        <>
          <AppButton icon="image" label="Mis fotos y horario" onPress={() => router.push('/(app)/worker-onboarding/manage' as never)} />
          <Text style={styles.meta}>Puedes cambiar tus fotos y horario cuando quieras. La biografía, los servicios y la zona aprobados no se editan desde aquí; tu nombre, teléfono y foto de cuenta se actualizan en Mi perfil.</Text>
        </>
      ) : null}

      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>{editable ? 'Tu información guardada' : 'Información enviada'}</Text>
        <SummarySection icon="briefcase" title="Información laboral">
          {draft.worker.bio ? <Text style={styles.line}>{draft.worker.bio}</Text> : <Text style={styles.meta}>Aún no agregaste tu biografía laboral.</Text>}
          {draft.worker.years_experience !== null ? <Text style={styles.meta}>{draft.worker.years_experience} años de experiencia</Text> : null}
        </SummarySection>
        <SummarySection icon="tools" title="Servicios y precios">
          {activeServices.length ? activeServices.map((service) => (
            <Text key={service.id} style={styles.line}>{service.title} · {service.price_bob !== null ? `Bs ${service.price_bob} · ` : ''}{pricingLabels[service.pricing_type]}</Text>
          )) : <Text style={styles.meta}>Aún no agregaste servicios.</Text>}
        </SummarySection>
        <SummarySection icon="location" title="Zona de trabajo">
          {draft.location ? (
            <>
              <Text style={styles.line}>{draft.location.public_area_label}, {draft.location.city}</Text>
              <Text style={styles.meta}>Radio de servicio: {draft.location.service_radius_m / 1000} km · ubicación exacta privada</Text>
            </>
          ) : <Text style={styles.meta}>Aún no agregaste tu zona de trabajo.</Text>}
        </SummarySection>
        <SummarySection icon="calendar" title="Disponibilidad">
          {activeAvailability.length ? activeAvailability.map((range) => (
            <Text key={range.id} style={styles.line}>{weekdayLabels[range.day_of_week]} · {range.start_time.slice(0, 5)}–{range.end_time.slice(0, 5)}</Text>
          )) : <Text style={styles.meta}>Aún no agregaste horarios.</Text>}
        </SummarySection>
        {draft.portfolio.length ? (
          <SummarySection icon="image" title="Portafolio">
            <View style={styles.portfolio}>{draft.portfolio.map((item) => (
              <View key={item.id} style={styles.portfolioItem}>
                {item.preview_url ? <Image accessibilityLabel={`Trabajo ${item.title ?? ''}`} source={{ uri: item.preview_url }} style={styles.portfolioImage} /> : <View style={styles.portfolioImage} />}
                <Text numberOfLines={2} style={styles.meta}>{item.title}</Text>
              </View>
            ))}</View>
          </SummarySection>
        ) : null}
      </View>

      <AppButton label="Volver al inicio" variant="secondary" onPress={() => router.replace('/(app)/home')} />
      <Text style={styles.customerNote}>Puedes seguir usando Contrátame! como cliente con normalidad.</Text>

      <StatusBottomSheet
        icon="time"
        message="Te avisaremos en Notificaciones cuando un administrador tome una decisión. Mientras tanto puedes seguir usando Contrátame! como cliente."
        onClose={() => setSheetOpen(false)}
        testID="submitted-sheet"
        title="Perfil enviado a revisión"
        tone="warning"
        visible={sheetOpen && status === 'pending_approval'}
      />
    </Screen>
  );
}

function SummarySection({ icon, title, children }: { icon: AppIconName; title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionIcon}><AppIcon name={icon} size={sizing.iconSm} /></View>
      <View style={styles.sectionCopy}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.lg, paddingTop: spacing.lg },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  icon: { width: 56, height: 56, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  heroCopy: { flex: 1, alignItems: 'flex-start', gap: spacing.sm },
  body: { color: colors.text, ...typography.body },
  rejectionCard: { gap: spacing.sm, padding: spacing.lg, backgroundColor: colors.dangerSoft, borderWidth: 1, borderColor: colors.danger, borderRadius: radii.lg },
  rejectionLabel: { color: colors.danger, ...typography.overline },
  rejectionText: { color: colors.text, ...typography.body },
  summary: { gap: spacing.sm },
  summaryTitle: { color: colors.navy, ...typography.section },
  section: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  sectionIcon: { width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  sectionCopy: { flex: 1, gap: spacing.xs },
  sectionTitle: { color: colors.text, ...typography.bodyStrong },
  line: { color: colors.text, ...typography.caption },
  meta: { color: colors.textSecondary, ...typography.caption },
  portfolio: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  portfolioItem: { width: '47%', gap: spacing.xs },
  portfolioImage: { width: '100%', aspectRatio: 4 / 3, borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  customerNote: { textAlign: 'center', color: colors.textSecondary, ...typography.caption },
});
