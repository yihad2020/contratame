import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { effectiveFontScale, fitFontSize } from '@/lib/responsive';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { HelpLauncher } from '@/components/ui/HelpLauncher';
import { colors, radii, sizing, spacing } from '@/constants/theme';

export function MarketplaceNav({ active }: { active: 'home' | 'explore' | 'requests' | 'chat' | 'profile' }) {
  return (
    <View style={styles.shell}>
      <HelpLauncher />
      <View accessibilityRole="tablist" style={styles.nav}>
        <NavItem active={active === 'home'} label="Inicio" icon="home" onPress={() => router.replace('/(app)/home')} />
        <NavItem active={active === 'explore'} label="Explorar" icon="search" onPress={() => router.replace('/(app)/explore' as never)} />
        <NavItem active={active === 'requests'} label="Solicitudes" icon="requests" onPress={() => router.replace('/(app)/requests' as never)} />
        <NavItem active={active === 'chat'} label="Chat" icon="chat" onPress={() => router.replace('/(app)/chats' as never)} />
        <NavItem active={active === 'profile'} label="Mi perfil" icon="account" onPress={() => router.replace('/(app)/profile')} />
      </View>
    </View>
  );
}

function NavItem({ active, label, icon, onPress }: { active: boolean; label: string; icon: AppIconName; onPress: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  // Shared by all five tabs so «Solicitudes» stays on one line.
  const labelSize = fitFontSize(['Solicitudes', 'Mi perfil'], (width - spacing.xs * 2) / 5 - 4, { max: 11 * effectiveFontScale(fontScale), wholeLine: true });
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={onPress} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <View style={[styles.iconSurface, active && styles.iconSurfaceActive]}>
        <AppIcon name={icon} size={sizing.iconMd} color={active ? colors.primary : colors.textSecondary} />
      </View>
      <Text allowFontScaling={false} numberOfLines={1} style={[styles.label, { fontSize: labelSize }, active && styles.active]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: { position: 'relative', backgroundColor: colors.surface, overflow: 'visible' },
  nav: { minHeight: 68, flexDirection: 'row', backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: spacing.xs, paddingTop: spacing.xs },
  item: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: spacing.xxs, borderRadius: radii.md },
  pressed: { backgroundColor: colors.surfaceMuted },
  iconSurface: { minWidth: 40, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  iconSurfaceActive: { backgroundColor: colors.primarySoft },
  label: { color: colors.textSecondary, fontSize: 11, lineHeight: 15, fontWeight: '600' },
  active: { color: colors.primary, fontWeight: '700' },
});
