import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

const bearImage = require('../../../assets/images/brand/contratame-bear-search.png');

export type HomeActionBannerProps = {
  workerTitle: string;
  workerDescription: string;
  workerLoading: boolean;
  startingWorker: boolean;
  workerError?: string | null;
  onExplore: () => void;
  onWorkerPress: () => void;
  /** Content rendered between the banner and the worker row (e.g. category tiles). */
  children?: ReactNode;
};

export function HomeActionBanner({
  workerTitle,
  workerDescription,
  workerLoading,
  startingWorker,
  workerError,
  onExplore,
  onWorkerPress,
  children,
}: HomeActionBannerProps) {
  const workerBusy = workerLoading || startingWorker;
  const { width } = useWindowDimensions();
  const compact = width < 380;

  return (
    <View style={styles.root}>
      <View style={styles.banner}>
        <View pointerEvents="none" style={styles.shape} />
        <Image
          accessibilityIgnoresInvertColors
          accessible={false}
          resizeMode="contain"
          source={bearImage}
          style={[styles.bear, compact && styles.bearCompact]}
        />
        <View style={[styles.copy, compact && styles.copyCompact]}>
          <Text style={styles.bannerTitle}>Necesito un servicio</Text>
          <Text style={styles.bannerDescription}>Busca por oficio, zona o servicio</Text>
          <Pressable
            accessibilityHint="Abre Explorar para buscar trabajadores"
            accessibilityLabel="Necesito un servicio. Busca por oficio, zona o servicio"
            accessibilityRole="button"
            android_ripple={{ color: 'rgba(20, 34, 55, 0.12)' }}
            onPress={onExplore}
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          >
            <Text style={styles.ctaText}>Explorar</Text>
            <AppIcon name="chevronRight" color={colors.navy} size={sizing.iconSm} />
          </Pressable>
        </View>
      </View>

      {children}

      <Pressable
        accessibilityHint="Abre tu perfil laboral"
        accessibilityLabel={workerTitle + '. ' + workerDescription}
        accessibilityRole="button"
        accessibilityState={{ disabled: workerBusy, busy: workerBusy }}
        android_ripple={{ color: 'rgba(20, 34, 55, 0.08)' }}
        disabled={workerBusy}
        onPress={onWorkerPress}
        style={({ pressed }) => [styles.worker, pressed && styles.workerPressed, workerBusy && styles.busy]}
      >
        <Image accessibilityIgnoresInvertColors accessible={false} resizeMode="contain" source={bearImage} style={styles.workerBear} />
        <View style={styles.workerCopy}>
          <Text style={styles.workerTitle}>{workerTitle}</Text>
          <Text style={styles.workerDescription}>{workerDescription}</Text>
        </View>
        {workerBusy ? (
          <ActivityIndicator accessibilityLabel="Cargando" color={colors.primary} size="small" testID="home-banner-worker-loading" />
        ) : (
          <AppIcon name="chevronRight" color={colors.textSecondary} size={sizing.iconMd} />
        )}
      </Pressable>
      {workerError ? <ErrorMessage>{workerError}</ErrorMessage> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignSelf: 'stretch', gap: spacing.lg },
  banner: {
    minHeight: 168,
    borderRadius: 22,
    backgroundColor: colors.navy,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  shape: {
    position: 'absolute',
    right: -64,
    top: -62,
    width: 226,
    height: 270,
    borderRadius: 135,
    backgroundColor: colors.green,
  },
  bear: { position: 'absolute', right: 2, bottom: 0, width: 150, height: 160 },
  bearCompact: { right: -6, width: 124, height: 132 },
  copy: { paddingLeft: spacing.lg + spacing.xs, paddingVertical: spacing.lg, width: 210, maxWidth: '100%', alignItems: 'flex-start' },
  copyCompact: { paddingLeft: spacing.lg, width: 196 },
  bannerTitle: { color: colors.white, fontSize: 23, lineHeight: 27, fontWeight: '800', letterSpacing: -0.4 },
  bannerDescription: { color: colors.textOnDarkMuted, ...typography.caption, fontSize: 14, lineHeight: 19, marginTop: 6, maxWidth: 150 },
  cta: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  ctaPressed: { backgroundColor: colors.surfaceMuted },
  ctaText: { flexShrink: 1, color: colors.navy, ...typography.label, fontWeight: '700' },
  worker: {
    minHeight: 80,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.sm,
    paddingRight: spacing.lg,
    borderRadius: 20,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  workerPressed: { opacity: 0.85 },
  busy: { opacity: 0.72 },
  workerBear: { width: 60, height: 64 },
  workerCopy: { flex: 1, gap: spacing.xxs },
  workerTitle: { color: colors.ink, ...typography.bodyStrong, fontSize: 16 },
  workerDescription: { color: colors.textSecondary, ...typography.caption },
});
