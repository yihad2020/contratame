import Constants from 'expo-constants';
import MapView, { Marker, type MapPressEvent } from 'react-native-maps';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '@/constants/theme';
import { hasGoogleMapsConfiguration } from '@/lib/maps-config';
import type { RequestLocationPickerProps } from '@/modules/service-request/components/RequestLocationPicker.types';

export function RequestLocationPicker({ coordinate, selected, onChange }: RequestLocationPickerProps) {
  const mapsConfigured = hasGoogleMapsConfiguration(Constants.expoConfig?.extra);
  const choose = (event: MapPressEvent) => onChange(event.nativeEvent.coordinate);

  if (!mapsConfigured) {
    return (
      <View style={styles.group}>
        <Text style={styles.label}>Ubicación exacta del trabajo</Text>
        <View style={styles.unavailable}>
          <Text style={styles.unavailableTitle}>Mapa no disponible en esta versión</Text>
          <Text style={styles.help}>
            Usa “Mi ubicación actual” para fijar el lugar sin cerrar la aplicación. La ubicación exacta permanece privada.
          </Text>
          {selected ? (
            <Text style={styles.coordinate}>
              Ubicación seleccionada: {coordinate.latitude.toFixed(5)}, {coordinate.longitude.toFixed(5)}
            </Text>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.group}>
      <Text style={styles.label}>Ubicación exacta del trabajo</Text>
      <Text style={styles.help}>Toca el mapa para marcar el lugar. Solo tú podrás verla antes de una contratación; no realizamos seguimiento continuo.</Text>
      <MapView
        accessibilityLabel="Mapa para elegir la ubicación exacta del trabajo"
        onPress={choose}
        region={{ ...coordinate, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
        style={styles.map}
      >
        {selected ? <Marker coordinate={coordinate} title="Lugar del trabajo" /> : null}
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

