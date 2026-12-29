import { createElement, type ChangeEvent } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import type { DateTimeFieldProps } from '@/components/ui/DateTimeField.types';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

export function DateTimeField({ label, mode, value, onChange, error, helperText, optional, minimumDate }: DateTimeFieldProps) {
  const min = mode === 'date' && minimumDate ? toLocalDateValue(minimumDate) : undefined;
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      {createElement('input', {
        'aria-label': label,
        min,
        onChange: (event: ChangeEvent<HTMLInputElement>) => onChange(event.currentTarget.value),
        style: webInputStyle,
        type: mode,
        value,
      })}
      {optional ? <Text style={styles.optional}>Deja el campo vacío si prefieres acordarlo después.</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

function toLocalDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const webInputStyle = { boxSizing: 'border-box' as const, width: '100%', minHeight: sizing.inputHeight, border: `1px solid ${colors.borderStrong}`, borderRadius: radii.md, backgroundColor: colors.surface, color: colors.text, fontSize: typography.body.fontSize, padding: `0 ${spacing.md}px`, fontFamily: 'system-ui' };

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  optional: { color: colors.textSecondary, ...typography.caption },
  error: { color: colors.danger, ...typography.caption },
  helper: { color: colors.textSecondary, ...typography.caption },
});
