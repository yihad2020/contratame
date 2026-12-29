import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { attentionCountLabel, type HomeAttention } from '@/modules/notification/notification-attention';

export type HomeAttentionBannerProps = {
  attention: HomeAttention | null;
  loading: boolean;
  failure: string | null;
  opening: boolean;
  onOpen: () => void;
  onRetry: () => void;
};

/**
 * One compact, in-flow pending-task banner (RF-136). It renders nothing while
 * loading for the first time or when nothing needs attention, so the rest of
 * Home is never blocked or covered.
 */
export function HomeAttentionBanner({ attention, loading, failure, opening, onOpen, onRetry }: HomeAttentionBannerProps) {
  if (!attention) {
    if (failure && !loading) {
      return (
        <View accessibilityRole="alert" style={styles.failure}>
          <Text style={styles.failureText}>No pudimos revisar tus avisos pendientes.</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Reintentar avisos pendientes" hitSlop={8} onPress={onRetry} style={styles.retry}>
            <Text style={styles.retryText}>Reintentar</Text>
          </Pressable>
        </View>
      );
    }
    return null;
  }

  const { copy } = attention;
  const countLabel = attentionCountLabel(attention.pendingCount, attention.countIsLowerBound);
  return (
    <Pressable
      accessibilityHint={`${copy.actionLabel}. Abre el detalle del aviso`}
      accessibilityLabel={[copy.title, copy.description, countLabel].filter(Boolean).join('. ')}
      accessibilityRole="button"
      accessibilityState={{ busy: opening, disabled: opening }}
      android_ripple={{ color: 'rgba(29, 96, 188, 0.12)' }}
      disabled={opening}
      onPress={onOpen}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
      testID="home-attention-banner"
    >
      <View style={styles.iconBox}>
        <AppIcon name={copy.icon} color={colors.primary} size={sizing.iconMd} />
      </View>
      <View style={styles.copy}>
        {countLabel ? <Text style={styles.count}>{countLabel}</Text> : null}
        <Text style={styles.title}>{copy.title}</Text>
        <Text style={styles.description}>{copy.description}</Text>
        <View style={styles.actionRow}>
          <Text style={styles.action}>{copy.actionLabel}</Text>
          {opening
            ? <ActivityIndicator accessibilityLabel="Abriendo" color={colors.primary} size="small" />
            : <AppIcon name="chevronRight" color={colors.primary} size={sizing.iconSm} />}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.primaryDisabled,
    backgroundColor: colors.primarySoft,
  },
  pressed: { opacity: 0.86 },
  iconBox: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.surface },
  copy: { flex: 1, gap: spacing.xxs },
  count: { color: colors.primary, ...typography.overline },
  title: { color: colors.navy, ...typography.bodyStrong },
  description: { color: colors.textSecondary, ...typography.caption },
  actionRow: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  action: { color: colors.primary, ...typography.label },
  failure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.warningSoft },
  failureText: { flex: 1, color: colors.warning, ...typography.caption },
  retry: { minHeight: sizing.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.sm },
  retryText: { color: colors.primary, ...typography.label },
});
