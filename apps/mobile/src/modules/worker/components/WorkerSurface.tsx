import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, spacing, typography } from '@/constants/theme';

export function WorkerSurface({ title, children }: PropsWithChildren<{ title?: string }>) {
  return (
    <View style={styles.surface}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  surface: { gap: spacing.md, paddingHorizontal: spacing.xs, paddingTop: spacing.md, paddingBottom: spacing.lg, backgroundColor: colors.transparent, borderTopWidth: 2, borderTopColor: colors.ink },
  title: { color: colors.navy, ...typography.section },
});
