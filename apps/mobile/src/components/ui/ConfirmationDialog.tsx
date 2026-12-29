import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon, type AppIconName } from '@/components/ui/AppIcon';
import { useReducedMotion } from '@/components/ui/useReducedMotion';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

export type DialogTone = 'primary' | 'success' | 'warning' | 'danger';

type ConfirmationDialogProps = {
  visible: boolean;
  title: string;
  /** Two or three short lines at most. */
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** Safe secondary action. Also used for the close button, Android back and the backdrop. */
  cancelLabel: string;
  onCancel: () => void;
  icon?: AppIconName;
  /** `danger` paints the primary action red; use it only for destructive decisions. */
  tone?: DialogTone;
  /** True while the real operation started by the primary action runs. */
  busy?: boolean;
  testID?: string;
};

export const dialogToneColors: Record<DialogTone, { tint: string; soft: string }> = {
  primary: { tint: colors.primary, soft: colors.primarySoft },
  success: { tint: colors.success, soft: colors.successSoft },
  warning: { tint: colors.warning, soft: colors.warningSoft },
  danger: { tint: colors.danger, soft: colors.dangerSoft },
};

/**
 * IMP-046: centred dialog for decisions that block the flow. No mascot, one
 * unambiguous primary action, one safe secondary action and an accessible
 * close button. While `busy`, dismissing is disabled so the user cannot leave
 * an operation half-way.
 */
export function ConfirmationDialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  cancelLabel,
  onCancel,
  icon = 'info',
  tone = 'primary',
  busy = false,
  testID,
}: ConfirmationDialogProps) {
  const reduced = useReducedMotion();
  const palette = dialogToneColors[tone];
  const dismiss = () => { if (!busy) onCancel(); };

  return (
    <Modal animationType={reduced ? 'none' : 'fade'} onRequestClose={dismiss} statusBarTranslucent transparent visible={visible}>
      <View style={styles.backdrop}>
        <Pressable accessibilityElementsHidden importantForAccessibility="no-hide-descendants" onPress={dismiss} style={StyleSheet.absoluteFill} />
        <View accessibilityViewIsModal accessibilityRole="alert" style={styles.dialog} testID={testID}>
          <View style={styles.topRow}>
            <View style={[styles.icon, { backgroundColor: palette.soft }]}>
              <AppIcon color={palette.tint} name={icon} size={sizing.iconMd} />
            </View>
            <Pressable
              accessibilityLabel="Cerrar"
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              hitSlop={4}
              onPress={dismiss}
              style={({ pressed }) => [styles.close, pressed && styles.closePressed]}
            >
              <AppIcon color={colors.textSecondary} name="close" size={sizing.iconMd} />
            </Pressable>
          </View>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <AppButton label={confirmLabel} loading={busy} onPress={onConfirm} variant={tone === 'danger' ? 'danger' : 'primary'} />
            <AppButton disabled={busy} label={cancelLabel} onPress={dismiss} variant="secondary" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(20, 34, 55, 0.48)' },
  dialog: { width: '100%', maxWidth: 400, gap: spacing.md, padding: spacing.xl, backgroundColor: colors.surface, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.border },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  icon: { width: 48, height: 48, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  close: { width: sizing.touchTarget, height: sizing.touchTarget, marginTop: -spacing.sm, marginRight: -spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill },
  closePressed: { backgroundColor: colors.surfaceMuted },
  title: { color: colors.text, ...typography.title },
  message: { color: colors.textSecondary, ...typography.body },
  actions: { gap: spacing.sm, paddingTop: spacing.sm },
});
