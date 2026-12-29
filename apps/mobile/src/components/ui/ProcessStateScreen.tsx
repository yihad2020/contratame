import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, spacing, typography } from '@/constants/theme';

/**
 * IMP-046: full-screen state shown only while a real operation is running
 * (e.g. the submission RPC). No progress bar, rotating phrases or minimum
 * duration: it disappears as soon as `visible` turns false.
 */
export function ProcessStateScreen({ visible, title, message }: { visible: boolean; title: string; message?: string }) {
  return (
    <Modal animationType="none" onRequestClose={() => undefined} statusBarTranslucent transparent={false} visible={visible}>
      <View accessibilityLiveRegion="polite" accessibilityViewIsModal style={styles.root} testID="process-state">
        <ActivityIndicator accessibilityLabel={title} color={colors.textOnDark} size="large" />
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.navy },
  title: { color: colors.textOnDark, textAlign: 'center', ...typography.title },
  message: { color: colors.textOnDarkMuted, textAlign: 'center', maxWidth: 320, ...typography.body },
});
