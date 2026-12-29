import Constants from 'expo-constants';
import { useEffect, useRef } from 'react';
import MapView, { Marker, type MapPressEvent } from 'react-native-maps';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { hasGoogleMapsConfiguration } from '@/lib/maps-config';
import type { RequestLocationPickerProps } from '@/modules/service-request/components/RequestLocationPicker.types';

export function RequestLocationPicker({ coordinate, selected, onChange }: RequestLocationPickerProps) {
  const mapsConfigured = hasGoogleMapsConfiguration(Constants.expoConfig?.extra);
  const mapRef = useRef<MapView>(null);
  /** The coordinate the camera already shows: the initial one or the last tap. */
  const shownRef = useRef(coordinate);

  // Only a coordinate chosen outside the map (GPS) moves the camera; a tap keeps
  // the zoom and position the user set.
  useEffect(() => {
    if (shownRef.current === coordinate) return;
    shownRef.current = coordinate;
    mapRef.current?.animateToRegion({ ...coordinate, latitudeDelta: 0.01, longitudeDelta: 0.01 }, 350);
  }, [coordinate]);

  const choose = (event: MapPressEvent) => {
    const { latitude, longitude } = event.nativeEvent.coordinate;
    const next = { latitude, longitude };
    shownRef.current = next;
    onChange(next);
  };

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
        initialRegion={{ ...coordinate, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
        onPress={choose}
        ref={mapRef}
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

