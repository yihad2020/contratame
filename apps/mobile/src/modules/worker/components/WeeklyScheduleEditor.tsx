import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { DateTimeField } from '@/components/ui/DateTimeField';
import { IconButton } from '@/components/ui/IconButton';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { MONDAY_FIRST_DAYS, shortWeekdayLabels } from '@/modules/worker-summary/worker-summary-model';
import { WorkerSurface } from '@/modules/worker/components/WorkerSurface';
import { weekdayLabels, type WorkerAvailability } from '@/modules/worker/types';
import { validateAvailabilityRange } from '@/modules/worker/validation';
import { workerFailureMessage } from '@/modules/worker/worker-errors';
import { setMySchedule } from '@/modules/worker/worker-showcase-service';

export function WeeklyScheduleEditor({ availability, onSaved }: {
  availability: WorkerAvailability[];
  onSaved: () => Promise<unknown>;
}) {
  const [days, setDays] = useState<number[]>([]);
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('18:00');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const active = availability.filter((range) => range.active);

  function toggleDay(day: number) {
    setDays((current) => current.includes(day) ? current.filter((value) => value !== day) : [...current, day]);
    setErrors({});
  }

  async function save(targetDays: number[], hours: { start: string; end: string } | null) {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setFailure(null);
    try {
      await setMySchedule(targetDays, hours);
      if (hours) setDays([]);
      await onSaved();
    } catch (cause) {
      setFailure(workerFailureMessage(cause, 'No se pudo guardar el horario.', 'save weekly schedule'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function submit() {
    if (days.length === 0) { setErrors({ day: 'Elige al menos un día.' }); return; }
    // These hours replace the ones already saved for those days, so nothing can overlap.
    const checked = validateAvailabilityRange(days[0], start, end, []);
    if (!checked.ok) { setErrors(checked.errors); return; }
    setErrors({});
    void save(days, { start, end });
  }

  return (
    <WorkerSurface title="Horario semanal">
      {active.length ? MONDAY_FIRST_DAYS.map((day) => {
        const ranges = active.filter((range) => range.day_of_week === day);
        if (ranges.length === 0) return null;
        return (
          <View key={day} style={styles.dayRow}>
            <Text style={styles.dayName}>{weekdayLabels[day]}</Text>
            <Text style={styles.hours}>{ranges.map((range) => `${range.start_time.slice(0, 5)}–${range.end_time.slice(0, 5)}`).join(' y ')}</Text>
            <IconButton accessibilityLabel={`Quitar horario del ${weekdayLabels[day].toLowerCase()}`} disabled={saving} icon="trash" onPress={() => void save([day], null)} tone="neutral" />
          </View>
        );
      }) : <Text style={styles.help}>No publicaste horarios. Es opcional.</Text>}

      <Text style={styles.label}>Elige los días</Text>
      <View style={styles.chips}>
        {MONDAY_FIRST_DAYS.map((day) => {
          const selected = days.includes(day);
          return (
            <Pressable
              accessibilityLabel={weekdayLabels[day]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected, disabled: saving }}
              disabled={saving}
              key={day}
              onPress={() => toggleDay(day)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>{shortWeekdayLabels[day]}</Text>
            </Pressable>
          );
        })}
      </View>
      {errors.day ? <Text accessibilityRole="alert" style={styles.error}>{errors.day}</Text> : null}
      <View style={styles.times}>
        <View style={styles.time}><DateTimeField error={errors.start} label="Desde" mode="time" onChange={setStart} value={start} /></View>
        <View style={styles.time}><DateTimeField error={errors.end} label="Hasta" mode="time" onChange={setEnd} value={end} /></View>
      </View>
      <Text style={styles.help}>Reemplaza el horario de los días elegidos. Los demás días no cambian.</Text>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      <AppButton icon="time" label="Guardar horario" loading={saving} onPress={submit} />
    </WorkerSurface>
  );
}

const styles = StyleSheet.create({
  dayRow: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dayName: { minWidth: 88, color: colors.text, ...typography.bodyStrong },
  hours: { flex: 1, color: colors.text, ...typography.body },
  label: { color: colors.text, ...typography.label },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { minWidth: 56, minHeight: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.pill, backgroundColor: colors.surface },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  chipLabel: { color: colors.text, ...typography.label },
  chipLabelSelected: { color: colors.white },
  times: { flexDirection: 'row', gap: spacing.md },
  time: { flex: 1 },
  help: { color: colors.textSecondary, ...typography.caption },
  error: { color: colors.danger, ...typography.caption },
});
