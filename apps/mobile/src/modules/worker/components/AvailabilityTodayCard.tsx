import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { cardSurface } from '@/components/ui/ListCard';
import { ErrorMessage } from '@/components/ui/Typography';
import { colors, sizing, spacing, typography } from '@/constants/theme';
import { workerFailureMessage } from '@/modules/worker/worker-errors';
import { getMyAvailabilityToday, setMyAvailabilityToday, type AvailabilityToday } from '@/modules/worker/worker-showcase-service';

function explanation(state: AvailabilityToday) {
  if (state.isManual) return 'Lo indicaste solo para hoy. Mañana vuelve a regir tu horario semanal.';
  if (state.isAvailableToday === null) return 'Actívalo si hoy puedes atender. Los clientes lo verán en tu perfil.';
  return 'Según tu horario semanal. Cámbialo si hoy es distinto.';
}

/**
 * Quick «Disponible hoy» switch. On Inicio a load failure hides it; the management
 * screen passes showLoadFailure so the worker knows why it is missing.
 */
export function AvailabilityTodayCard({ onManage, refreshKey = 0, showLoadFailure = false }: {
  onManage?: () => void;
  /** Change it after editing the weekly hours to read the state again. */
  refreshKey?: number;
  showLoadFailure?: boolean;
}) {
  const [state, setState] = useState<AvailabilityToday | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const request = useRef(0);
  const savingRef = useRef(false);

  const load = useCallback(() => {
    if (savingRef.current) return;
    const current = ++request.current;
    void getMyAvailabilityToday()
      .then((next) => { if (current === request.current) { setState(next); setFailure(null); } })
      .catch((cause) => {
        if (current === request.current) setFailure(workerFailureMessage(cause, 'No pudimos consultar tu disponibilidad de hoy.', 'load availability today'));
      });
  }, []);

  useFocusEffect(useCallback(() => {
    load();
    return () => { request.current += 1; };
  }, [load]));

  useEffect(() => { if (refreshKey > 0) load(); }, [load, refreshKey]);

  async function change(available: boolean | null) {
    if (!state || savingRef.current) return;
    const previous = state;
    savingRef.current = true;
    request.current += 1;
    setSaving(true);
    setFailure(null);
    if (available !== null) setState({ isAvailableToday: available, isManual: true });
    try {
      setState(await setMyAvailabilityToday(available));
    } catch (cause) {
      setState(previous);
      setFailure(workerFailureMessage(cause, 'No se guardó el cambio. Inténtalo nuevamente.', 'save availability today'));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (!state) return showLoadFailure && failure ? <ErrorMessage>{failure}</ErrorMessage> : null;
  return (
    <View style={styles.card} testID="availability-today">
      <View style={styles.row}>
        <View style={styles.copy}>
          <Text style={styles.title}>Disponible hoy</Text>
          <Text style={styles.help}>{explanation(state)}</Text>
        </View>
        <Switch
          accessibilityLabel="Disponible hoy"
          disabled={saving}
          onValueChange={(value) => void change(value)}
          style={styles.switch}
          thumbColor={colors.white}
          trackColor={{ false: colors.borderStrong, true: colors.success }}
          value={state.isAvailableToday === true}
        />
      </View>
      {failure ? <ErrorMessage>{failure}</ErrorMessage> : null}
      {state.isManual ? <AppButton disabled={saving} label="Usar mi horario semanal" onPress={() => void change(null)} variant="ghost" /> : null}
      {onManage ? <AppButton icon="image" label="Mis fotos y horario" onPress={onManage} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, ...cardSurface },
  row: { minHeight: sizing.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  copy: { flex: 1, gap: spacing.xs },
  title: { color: colors.navy, ...typography.section },
  help: { color: colors.textSecondary, ...typography.caption },
  switch: { minHeight: sizing.touchTarget },
});
