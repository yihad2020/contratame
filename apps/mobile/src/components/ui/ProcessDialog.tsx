import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { useReducedMotion } from '@/components/ui/useReducedMotion';
import { colors, radii, spacing, typography } from '@/constants/theme';

type ProcessDialogProps = {
  /** True only while the real operation runs; there is no minimum duration. */
  visible: boolean;
  title: string;
  message?: string;
  testID?: string;
};

/**
 * IMP-046: compact, non-dismissable dialog for a short operation that must not
 * be interrupted (e.g. saving before leaving). Use `ProcessStateScreen` when the
 * operation replaces the whole screen, and `ConfirmationDialog` with `busy` when
 * the operation is started from a decision dialog.
 */
export function ProcessDialog({ visible, title, message, testID = 'process-dialog' }: ProcessDialogProps) {
  const reduced = useReducedMotion();
  return (
    <Modal animationType={reduced ? 'none' : 'fade'} onRequestClose={() => undefined} statusBarTranslucent transparent visible={visible}>
      <View style={styles.backdrop}>
        <View accessibilityLiveRegion="polite" accessibilityViewIsModal style={styles.dialog} testID={testID}>
          <ActivityIndicator accessibilityLabel={title} color={colors.primary} size="large" />
          <View style={styles.copy}>
            <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            {message ? <Text style={styles.message}>{message}</Text> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: 'rgba(20, 34, 55, 0.48)' },
  dialog: { width: '100%', maxWidth: 360, flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.surface, borderRadius: radii.xl, borderWidth: 1, borderColor: colors.border },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.text, ...typography.bodyStrong },
  message: { color: colors.textSecondary, ...typography.caption },
});
