import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

export type BannerTone = 'danger' | 'warning' | 'info' | 'success';

const palette: Record<BannerTone, { background: string; border: string; tint: string; icon: AppIconName }> = {
  danger: { background: colors.dangerSoft, border: colors.danger, tint: colors.danger, icon: 'error' },
  warning: { background: colors.warningSoft, border: colors.ochre, tint: colors.warning, icon: 'error' },
  info: { background: colors.infoSoft, border: colors.primary, tint: colors.primaryPressed, icon: 'info' },
  success: { background: colors.successSoft, border: colors.success, tint: colors.success, icon: 'shield' },
};

type InlineFeedbackBannerProps = {
  tone?: BannerTone;
  title: string;
  message?: string;
  /** Bullet list, e.g. the fields that still need attention. */
  items?: string[];
  icon?: AppIconName;
  /** Recoverable errors offer one inline action such as «Reintentar». */
  action?: { label: string; onPress: () => void; loading?: boolean; icon?: AppIconName };
  testID?: string;
};

/**
 * IMP-046: inline feedback that stays in the layout (no dialog). Errors and
 * warnings are announced to screen readers; neutral notes are not.
 */
export function InlineFeedbackBanner({ tone = 'info', title, message, items, icon, action, testID }: InlineFeedbackBannerProps) {
  const current = palette[tone];
  const announce = tone === 'danger' || tone === 'warning';

  return (
    <View
      accessibilityLiveRegion={announce ? 'polite' : 'none'}
      accessibilityRole={announce ? 'alert' : undefined}
      style={[styles.root, { backgroundColor: current.background, borderColor: current.border }]}
      testID={testID}
    >
      <View style={styles.row}>
        <AppIcon color={current.tint} name={icon ?? current.icon} size={sizing.iconMd} />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: tone === 'danger' ? colors.danger : colors.text }]}>{title}</Text>
          {message ? <Text style={styles.message}>{message}</Text> : null}
          {items?.length ? (
            <View style={styles.list}>
              {items.map((item) => <Text key={item} style={styles.message}>{`•  ${item}`}</Text>)}
            </View>
          ) : null}
        </View>
      </View>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ busy: Boolean(action.loading), disabled: Boolean(action.loading) }}
          disabled={action.loading}
          onPress={action.onPress}
          style={({ pressed }) => [styles.action, { borderColor: current.border }, pressed && styles.actionPressed]}
        >
          {action.loading ? <ActivityIndicator color={current.tint} size="small" /> : <AppIcon color={current.tint} name={action.icon ?? 'refresh'} size={sizing.iconSm} />}
          <Text style={[styles.actionLabel, { color: current.tint }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  copy: { flex: 1, gap: spacing.xs },
  title: { ...typography.bodyStrong },
  message: { color: colors.text, ...typography.caption },
  list: { gap: spacing.xxs },
  action: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, alignSelf: 'flex-start', paddingHorizontal: spacing.lg, borderRadius: radii.md, borderWidth: 1, backgroundColor: colors.surface },
  actionPressed: { backgroundColor: colors.surfaceMuted },
  actionLabel: { ...typography.label },
});
