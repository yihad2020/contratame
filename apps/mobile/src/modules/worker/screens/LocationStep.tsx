import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AppButton } from '@/components/ui/AppButton';
import { FormField } from '@/components/ui/FormField';
import { InlineFeedbackBanner } from '@/components/ui/InlineFeedbackBanner';
import { colors, spacing, typography } from '@/constants/theme';
import { LocationPicker } from '@/modules/worker/components/LocationPicker';
import type { MapCoordinate } from '@/modules/worker/components/LocationPicker.types';
import { OnboardingScaffold } from '@/modules/worker/components/OnboardingScaffold';
import { WorkerSurface } from '@/modules/worker/components/WorkerSurface';
import { useWorkerOnboarding } from '@/modules/worker/onboarding-context';
import { summarizeFieldErrors, workerSteps } from '@/modules/worker/onboarding-steps';
import { isWorkerConnectionFailure, workerFailureMessage } from '@/modules/worker/worker-errors';
import { validateRadius } from '@/modules/worker/validation';
import { saveWorkerLocation } from '@/modules/worker/worker-service';

const SANTA_CRUZ = { latitude: -17.7833, longitude: -63.1821 };
const fieldLabels = { coordinate: 'Base en el mapa', area: 'Zona o referencia', city: 'Ciudad', department: 'Departamento', radius: 'Radio de servicio' };

export function LocationStep() {
  const { draft, reload } = useWorkerOnboarding();
  const existing = draft?.location;
  const [initial] = useState(() => ({
    coordinate: existing?.latitude !== null && existing?.longitude !== null && existing?.latitude !== undefined && existing?.longitude !== undefined
      ? { latitude: existing.latitude, longitude: existing.longitude } : SANTA_CRUZ,
    areaLabel: existing?.public_area_label ?? '',
    city: existing?.city ?? 'Santa Cruz de la Sierra',
    department: existing?.department ?? 'Santa Cruz',
    radius: existing ? String(existing.service_radius_m / 1000) : '10',
  }));
  const [coordinate, setCoordinate] = useState<MapCoordinate>(initial.coordinate);
  const [areaLabel, setAreaLabel] = useState(existing?.public_area_label ?? '');
  const [city, setCity] = useState(existing?.city ?? 'Santa Cruz de la Sierra');
  const [department, setDepartment] = useState(existing?.department ?? 'Santa Cruz');
  const [radius, setRadius] = useState(existing ? String(existing.service_radius_m / 1000) : '10');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<{ message: string; connection: boolean } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const savingRef = useRef(false);
  const locatingRef = useRef(false);
  const geocodeRequest = useRef(0);

  async function describe(next: MapCoordinate) {
    setCoordinate(next);
    const request = ++geocodeRequest.current;
    setNotice(null);
    try {
      const result = (await Location.reverseGeocodeAsync(next))[0];
      if (request !== geocodeRequest.current) return;
      if (result) {
        setAreaLabel(result.district || result.subregion || result.name || areaLabel);
        setCity(result.city || result.subregion || city);
        setDepartment(result.region || department);
      } else {
        setNotice('No encontramos una referencia para esta base. Completa manualmente la zona, ciudad y departamento.');
      }
    } catch (cause) {
      workerFailureMessage(cause, '', 'reverse geocode');
      if (request === geocodeRequest.current) setNotice('La base quedó seleccionada. Completa manualmente la zona, ciudad y departamento.');
    }
  }

  async function selectCurrentLocation() {
    if (locatingRef.current) return;
    locatingRef.current = true; setLocating(true);
    setFailure(null); setNotice(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setNotice('No diste permiso de ubicación. Puedes elegir tu base en el mapa cuando esté disponible.');
        return;
      }
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await describe({ latitude: current.coords.latitude, longitude: current.coords.longitude });
    } catch (cause) {
      setNotice(workerFailureMessage(cause, 'No pudimos obtener tu ubicación. Selecciona la base manualmente en el mapa.', 'current location'));
    } finally {
      locatingRef.current = false; setLocating(false);
    }
  }

  /** Saves the step. Resolves true only when the location was persisted and reloaded. */
  async function persist() {
    if (!draft || savingRef.current || locatingRef.current) return false;
    const checkedRadius = validateRadius(radius);
    const nextErrors: Record<string, string> = checkedRadius.ok ? {} : checkedRadius.errors;
    if (!areaLabel.trim()) nextErrors.area = 'Escribe una referencia pública de la zona.';
    if (!city.trim()) nextErrors.city = 'La ciudad es obligatoria.';
    if (!department.trim()) nextErrors.department = 'El departamento es obligatorio.';
    if (coordinate.latitude < -90 || coordinate.latitude > 90 || coordinate.longitude < -180 || coordinate.longitude > 180) nextErrors.coordinate = 'Selecciona una coordenada válida.';
    if (Object.keys(nextErrors).length || !checkedRadius.ok) { setErrors(nextErrors); return false; }
    savingRef.current = true; setSaving(true); setFailure(null); setErrors({});
    try {
      await saveWorkerLocation({ workerId: draft.worker.id, ...coordinate, areaLabel, city, department, radiusM: checkedRadius.value.radiusM });
      await reload();
      return true;
    } catch (cause) {
      setFailure({ message: workerFailureMessage(cause, 'No se pudo guardar la zona de trabajo.', 'save location'), connection: isWorkerConnectionFailure(cause) });
      return false;
    }
    finally { savingRef.current = false; setSaving(false); }
  }

  async function save() {
    if (await persist()) router.push('/(app)/worker-onboarding/step/4' as never);
  }

  const dirty = coordinate.latitude !== initial.coordinate.latitude || coordinate.longitude !== initial.coordinate.longitude
    || areaLabel !== initial.areaLabel || city !== initial.city || department !== initial.department || radius !== initial.radius;
  const invalid = summarizeFieldErrors(errors, fieldLabels);
  return (
    <OnboardingScaffold
      step={3}
      title={workerSteps[3].title}
      description={workerSteps[3].purpose}
      onNext={() => void save()}
      nextLoading={saving}
      nextDisabled={locating}
      dirty={dirty}
      onSaveAndExit={persist}
    >
      {invalid.length ? <InlineFeedbackBanner items={invalid} testID="validation-summary" title="Revisa los campos marcados" tone="danger" /> : null}
      <InlineFeedbackBanner
        icon="lock"
        message="Los clientes solo ven la zona general y tu radio de servicio. La ubicación exacta de tu base queda guardada de forma privada."
        testID="location-privacy-note"
        title="Tu dirección exacta es privada"
        tone="success"
      />
      <AppButton label="Usar mi ubicación actual" icon="location" variant="secondary" loading={locating} disabled={saving} onPress={() => void selectCurrentLocation()} />
      {notice ? <InlineFeedbackBanner message={notice} title="Ubicación" tone="info" /> : null}
      <LocationPicker coordinate={coordinate} onChange={(next: MapCoordinate) => void describe(next)} />
      {errors.coordinate ? <Text accessibilityRole="alert" style={styles.error}>{errors.coordinate}</Text> : null}
      <WorkerSurface title="Lo que verán los clientes">
        <FormField label="Zona o referencia" value={areaLabel} onChangeText={setAreaLabel} error={errors.area} helperText="Barrio o zona general. No escribas tu dirección." placeholder="Ej. Equipetrol" />
        <FormField label="Ciudad" value={city} onChangeText={setCity} error={errors.city} />
        <FormField label="Departamento" value={department} onChangeText={setDepartment} error={errors.department} />
        <FormField label="Radio de servicio (km)" keyboardType="number-pad" value={radius} onChangeText={setRadius} error={errors.radius} helperText="Entre 1 y 50 km, en kilómetros enteros." />
        <Text style={styles.country}>País: Bolivia (BO)</Text>
      </WorkerSurface>
      {failure ? (
        <InlineFeedbackBanner
          action={failure.connection ? { label: 'Reintentar', loading: saving, onPress: () => void save() } : undefined}
          message={failure.message}
          title={failure.connection ? 'No pudimos conectar' : 'No se pudo guardar'}
          tone="danger"
        />
      ) : null}
    </OnboardingScaffold>
  );
}

const styles = StyleSheet.create({
  error: { color: colors.danger, ...typography.caption },
  country: { color: colors.textSecondary, ...typography.caption, marginTop: spacing.xs },
});
