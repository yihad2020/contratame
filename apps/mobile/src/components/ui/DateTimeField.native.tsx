import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppIcon } from '@/components/ui/AppIcon';
import type { DateTimeFieldProps } from '@/components/ui/DateTimeField.types';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';

export function DateTimeField({ label, mode, value, onChange, error, helperText, optional, minimumDate }: DateTimeFieldProps) {
  const [open, setOpen] = useState(false);
  const pickerValue = parseValue(mode, value);
  const formatted = value ? formatValue(mode, value) : optional ? 'Sin preferencia' : mode === 'date' ? 'Seleccionar fecha' : 'Seleccionar hora';

  function handleChange(event: DateTimePickerEvent, selected?: Date) {
    if (event.type !== 'set' || !selected) return;
    onChange(mode === 'date' ? toDateValue(selected) : toTimeValue(selected));
  }

  function openPicker() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: pickerValue,
        mode,
        is24Hour: true,
        minimumDate: mode === 'date' ? minimumDate : undefined,
        onChange: handleChange,
      });
      return;
    }
    setOpen(true);
  }

  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        accessibilityLabel={`${label}. ${formatted}`}
        accessibilityRole="button"
        onPress={openPicker}
        style={({ pressed }) => [styles.field, error && styles.errorBorder, pressed && styles.pressed]}
      >
        <AppIcon name={mode === 'date' ? 'calendar' : 'time'} color={value ? colors.primary : colors.textSecondary} size={sizing.iconMd} />
        <Text style={[styles.value, !value && styles.placeholder]}>{formatted}</Text>
        <AppIcon name="chevronRight" color={colors.textSecondary} size={sizing.iconSm} />
      </Pressable>
      {optional && value ? <Pressable accessibilityRole="button" onPress={() => onChange('')} style={styles.clear}><Text style={styles.clearText}>Quitar selección</Text></Pressable> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
      {open && Platform.OS !== 'android' ? (
        <DateTimePicker
          is24Hour
          minimumDate={mode === 'date' ? minimumDate : undefined}
          mode={mode}
          onChange={(event, selected) => {
            handleChange(event, selected);
            setOpen(false);
          }}
          value={pickerValue}
        />
      ) : null}
    </View>
  );
}

function parseValue(mode: 'date' | 'time', value: string) {
  const now = new Date();
  if (mode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day, 12, 0, 0, 0);
  }
  if (mode === 'time' && /^\d{2}:\d{2}$/.test(value)) {
    const [hour, minute] = value.split(':').map(Number);
    now.setHours(hour, minute, 0, 0);
  }
  return now;
}

function toDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function toTimeValue(date: Date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatValue(mode: 'date' | 'time', value: string) {
  if (mode === 'time') return value;
  return new Intl.DateTimeFormat('es-BO', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseValue('date', value));
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  field: { minHeight: sizing.inputHeight, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.md, backgroundColor: colors.surface },
  errorBorder: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.primarySoft },
  value: { flex: 1, color: colors.text, textTransform: 'capitalize', ...typography.body },
  placeholder: { color: colors.textSecondary },
  clear: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  clearText: { color: colors.primary, ...typography.caption, fontWeight: '700' },
  error: { color: colors.danger, ...typography.caption },
  helper: { color: colors.textSecondary, ...typography.caption },
});
