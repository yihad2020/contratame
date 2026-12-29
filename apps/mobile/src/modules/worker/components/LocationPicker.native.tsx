import Constants from 'expo-constants';
import MapView, { Marker, type MapPressEvent } from 'react-native-maps';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { hasGoogleMapsConfiguration } from '@/lib/maps-config';
import type { LocationPickerProps } from '@/modules/worker/components/LocationPicker.types';

export function LocationPicker({ coordinate, onChange }: LocationPickerProps) {
  const mapsConfigured = hasGoogleMapsConfiguration(Constants.expoConfig?.extra);
  const choose = (event: MapPressEvent) => onChange(event.nativeEvent.coordinate);

  if (!mapsConfigured) {
    return (
      <View style={styles.group}>
        <Text style={styles.label}>Base de trabajo</Text>
        <View style={styles.unavailable}>
          <Text style={styles.unavailableTitle}>Mapa no disponible en esta versión</Text>
          <Text style={styles.help}>
            Usa “Usar mi ubicación actual” para guardar tu base sin cerrar la aplicación.
          </Text>
          <Text style={styles.coordinate}>
            Base seleccionada: {coordinate.latitude.toFixed(5)}, {coordinate.longitude.toFixed(5)}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.group}>
      <Text style={styles.label}>Elegir en el mapa</Text>
      <Text style={styles.help}>Toca el mapa para mover la base. No realizamos seguimiento continuo.</Text>
      <MapView
        accessibilityLabel="Mapa para elegir la base de trabajo"
        initialRegion={{ ...coordinate, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
        onPress={choose}
        style={styles.map}
      >
        <Marker coordinate={coordinate} title="Base de trabajo" />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  label: { color: colors.text, ...typography.label },
  help: { color: colors.textSecondary, ...typography.caption },
  unavailable: { gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surfaceMuted },
  unavailableTitle: { color: colors.text, ...typography.bodyStrong },
  coordinate: { color: colors.text, ...typography.caption },
  map: { height: 280, borderRadius: radii.lg, overflow: 'hidden' },
});
