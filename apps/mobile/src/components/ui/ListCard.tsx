import type { PropsWithChildren, ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

/**
 * IMP-034: shared list-card language from the Chat and Solicitudes designs
 * (white rounded surface, optional green accent stripe or photo banner, blue
 * info chips, icon meta rows, "Abrir" link footer and full-width action).
 */
const ACCENT_YELLOW = '#F2C230';

/** Card surface reused by list screens that keep their own markup. */
export const cardSurface: ViewStyle = {
  backgroundColor: colors.surface,
  borderRadius: radii.xl,
  borderWidth: 1,
  borderColor: colors.border,
  padding: spacing.lg,
  overflow: 'hidden',
  shadowColor: colors.navy,
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 1,
};

export function ListCard({
  children,
  onPress,
  accent = false,
  banner,
  accessibilityLabel,
}: PropsWithChildren<{ onPress: () => void; accent?: boolean; banner?: ReactNode; accessibilityLabel?: string }>) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, banner ? styles.cardWithBanner : null, pressed && styles.pressed]}
    >
      {accent ? <View style={styles.accent} testID="list-card-accent" /> : null}
      {banner}
      <View style={[styles.body, banner ? styles.bodyWithBanner : null]}>{children}</View>
    </Pressable>
  );
}

export function InfoChip({ label, icon }: { label: string; icon?: AppIconName }) {
  return (
    <View style={styles.chip}>
      {icon ? <AppIcon name={icon} color={colors.primary} size={14} /> : null}
      <Text numberOfLines={1} style={styles.chipLabel}>{label}</Text>
    </View>
  );
}

export function MetaRow({ icon, label }: { icon: AppIconName; label: string }) {
  return (
    <View style={styles.metaRow}>
      <AppIcon name={icon} color={colors.textSecondary} size={sizing.iconSm} />
      <Text style={styles.meta}>{label}</Text>
    </View>
  );
}

/** Divider + clock/date on the left and a blue "Abrir >" style link on the right. */
export function CardLinkFooter({ meta, metaIcon = 'time', linkLabel }: { meta: string; metaIcon?: AppIconName; linkLabel: string }) {
  return (
    <View style={styles.footer}>
      <View style={styles.footerMeta}><MetaRow icon={metaIcon} label={meta} /></View>
      <View style={styles.link}>
        <Text style={styles.linkLabel}>{linkLabel}</Text>
        <AppIcon name="chevronRight" color={colors.primary} size={sizing.iconSm} />
      </View>
    </View>
  );
}

/** Solid blue full-width call to action shown inside a pressable card. */
export function CardActionBar({ label }: { label: string }) {
  return (
    <View style={styles.action}>
      <Text style={styles.actionLabel}>{label}</Text>
      <AppIcon name="chevronRight" color={colors.white} size={sizing.iconSm} />
    </View>
  );
}

/** Santa Cruz photo banner with the dark service badge (yellow bar + icon). */
export function ServicePhotoBanner({ icon = 'tools' }: { icon?: AppIconName }) {
  return (
    <View style={styles.banner}>
      <Image
        accessibilityIgnoresInvertColors
        resizeMode="cover"
        source={require('../../../assets/images/home/request-banner-santa-cruz.jpg')}
        style={styles.bannerImage}
        testID="service-photo-banner"
      />
      <View style={styles.badge}>
        <View style={styles.badgeBar} />
        <AppIcon name={icon} color={colors.white} size={sizing.iconMd} />
      </View>
    </View>
  );
}

const BANNER_HEIGHT = 112;
const BADGE_SIZE = 48;

const styles = StyleSheet.create({
  card: { ...cardSurface, padding: 0 },
  cardWithBanner: {},
  pressed: { opacity: 0.85 },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: colors.green },
  body: { gap: spacing.md, padding: spacing.lg, paddingLeft: spacing.lg + 2 },
  bodyWithBanner: { paddingTop: spacing.xl },
  chip: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
  },
  chipLabel: { flexShrink: 1, color: colors.primary, ...typography.caption, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { flex: 1, color: colors.textSecondary, ...typography.caption },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footerMeta: { flex: 1 },
  link: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.xxs },
  linkLabel: { color: colors.primary, ...typography.label, fontWeight: '700' },
  action: {
    minHeight: sizing.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
  },
  actionLabel: { color: colors.white, ...typography.label, fontWeight: '700' },
  banner: { height: BANNER_HEIGHT, backgroundColor: colors.surfaceMuted },
  bannerImage: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    left: spacing.lg,
    bottom: -BADGE_SIZE / 2,
    width: BADGE_SIZE,
    height: BADGE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    backgroundColor: colors.navy,
    borderWidth: 2,
    borderColor: colors.surface,
    overflow: 'hidden',
  },
  badgeBar: { position: 'absolute', top: 0, left: 0, right: 0, height: 5, backgroundColor: ACCENT_YELLOW },
});
