import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';

import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

type HeaderAction = { label: string; icon: AppIconName; onPress: () => void; badgeCount?: number | null };

export function MarketplaceHeader({ title, eyebrow, subtitle, back, action, brand = false, avatar }: {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  back?: () => void;
  action?: HeaderAction;
  brand?: boolean;
  avatar?: ReactNode;
}) {
  return (
    <View style={styles.header}>
      <StatusBar style="dark" />
      <View style={styles.topRow}>
        {back ? <HeaderActionButton label="Volver" icon="back" onPress={back} /> : brand ? <View style={styles.logo}><BrandLogo width={116} /></View> : <View />}
        {action ? <HeaderActionButton {...action} /> : back ? <View style={styles.buttonSpacer} /> : null}
      </View>
      <View style={[styles.copy, back && styles.detailCopy]}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <View style={styles.titleRow}>
          {avatar}
          <Text numberOfLines={2} style={[styles.title, avatar ? styles.titleWithAvatar : null]}>{title}</Text>
        </View>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

function HeaderActionButton({ label, icon, onPress, badgeCount }: HeaderAction) {
  return (
    <Pressable accessibilityLabel={label} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}>
      <AppIcon name={icon} color={colors.ink} size={sizing.iconMd} />
      {typeof badgeCount === 'number' && badgeCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.background, paddingHorizontal: sizing.screenPadding, paddingTop: spacing.sm, paddingBottom: spacing.lg, borderBottomWidth: 1, borderBottomColor: colors.border, gap: spacing.sm },
  topRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { paddingVertical: spacing.xs },
  button: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  buttonPressed: { backgroundColor: colors.primarySoft },
  badge: { position: 'absolute', top: 1, right: 1, minWidth: 19, height: 19, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.danger, borderWidth: 2, borderColor: colors.background },
  badgeText: { color: colors.white, fontSize: 10, lineHeight: 12, fontWeight: '800' },
  buttonSpacer: { width: sizing.touchTarget },
  copy: { gap: spacing.xxs },
  detailCopy: { marginTop: -spacing.xs },
  eyebrow: { color: colors.textSecondary, ...typography.overline, textTransform: 'uppercase' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { color: colors.ink, ...typography.display },
  titleWithAvatar: { flex: 1 },
  subtitle: { color: colors.textSecondary, ...typography.body },
});
