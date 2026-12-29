import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { dialogToneColors, type DialogTone } from '@/components/ui/ConfirmationDialog';
import { useReducedMotion } from '@/components/ui/useReducedMotion';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

/**
 * IMP-046: bottom sheet for contextual information or a pending state. It
 * informs; it never asks for a destructive decision (use ConfirmationDialog).
 */
export function StatusBottomSheet({
  visible,
  title,
  message,
  onClose,
  actionLabel = 'Entendido',
  icon = 'info',
  tone = 'primary',
  testID,
}: {
  visible: boolean;
  title: string;
  message: string;
  onClose: () => void;
  actionLabel?: string;
  icon?: AppIconName;
  tone?: DialogTone;
  testID?: string;
}) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const palette = dialogToneColors[tone];

  return (
    <Modal animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent transparent visible={visible}>
      <View style={styles.backdrop}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={onClose} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal style={[styles.sheet, { paddingBottom: spacing.xl + insets.bottom }]} testID={testID}>
          <View style={styles.handle} />
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: palette.soft }]}>
              <AppIcon color={palette.tint} name={icon} size={sizing.iconMd} />
            </View>
            <View style={styles.copy}>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
              <Text style={styles.message}>{message}</Text>
            </View>
          </View>
          <AppButton label={actionLabel} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 34, 55, 0.4)' },
  sheet: { gap: spacing.lg, paddingHorizontal: spacing.xl, paddingTop: spacing.md, backgroundColor: colors.surface, borderTopLeftRadius: radii.xl, borderTopRightRadius: radii.xl },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: radii.pill, backgroundColor: colors.borderStrong },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  icon: { width: 44, height: 44, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, ...typography.section },
  message: { color: colors.textSecondary, ...typography.body },
});
