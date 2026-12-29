import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { Text } from '@/components/ui/AppText';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

type HeaderAction = { label: string; icon: AppIconName; onPress: () => void; badgeCount?: number | null };

/** PedidosYa-style blue top area: white logo pill, round white action, white titles. */
export function MarketplaceHeader({ title, eyebrow, subtitle, back, action, brand = false, avatar, children }: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  back?: () => void;
  action?: HeaderAction;
  brand?: boolean;
  avatar?: ReactNode;
  /** Extra content inside the blue area (e.g. the Inicio search pill). */
  children?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <StatusBar style="light" />
      <View style={styles.topRow}>
        {back ? (
          <HeaderActionButton label="Volver" icon="back" onPress={back} />
        ) : brand ? (
          <View style={styles.logoPill}><BrandLogo width={112} /></View>
        ) : <View />}
        {action ? <HeaderActionButton {...action} /> : null}
      </View>
      <View style={styles.copy}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <View style={styles.titleRow}>
          {avatar}
          <View style={styles.titleCopy}>
            <Text numberOfLines={2} style={[styles.title, avatar ? styles.titleWithAvatar : null]}>{title}</Text>
            {subtitle && avatar ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          </View>
        </View>
        {subtitle && !avatar ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function HeaderActionButton({ label, icon, onPress, badgeCount }: HeaderAction) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
      <AppIcon name={icon} color={colors.ink} size={sizing.iconMd} />
      {typeof badgeCount === 'number' && badgeCount > 0 ? (
        <View style={styles.badge}>
          <Text allowFontScaling={false} style={styles.badgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primary,
    paddingHorizontal: sizing.screenPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg + spacing.xs,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: spacing.md,
  },
  topRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logoPill: { paddingVertical: 6, paddingLeft: spacing.sm, paddingRight: spacing.md, borderRadius: 14, backgroundColor: colors.white },
  button: { width: 42, height: 42, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.white },
  buttonPressed: { backgroundColor: colors.primarySoft },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 19, height: 19, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.white },
  badgeText: { color: colors.white, fontSize: 10, lineHeight: 12, fontWeight: '800' },
  copy: { gap: spacing.xxs, paddingHorizontal: spacing.xs },
  eyebrow: { color: '#DCE8FA', ...typography.overline, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titleCopy: { flex: 1, gap: spacing.xxs },
  title: { color: colors.white, ...typography.display },
  titleWithAvatar: { fontSize: 24, lineHeight: 29 },
  subtitle: { color: '#DCE8FA', ...typography.body },
});
