import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';

import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import type { MarketplaceWorkerMapProps } from '@/modules/marketplace/components/MarketplaceWorkerMap.types';
import { formatMarketplacePrice } from '@/modules/marketplace/validation';

const SANTA_CRUZ = { latitude: -17.7833, longitude: -63.1821, latitudeDelta: 0.18, longitudeDelta: 0.18 };

export function MarketplaceWorkerMap({ avatarPaths, points, results, onOpen }: MarketplaceWorkerMapProps) {
  const mapRef = useRef<MapView>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const pointByWorker = useMemo(() => new Map(points.map((point) => [point.worker_id, point])), [points]);
  const visibleResults = useMemo(
    () => results.filter((result) => pointByWorker.has(result.worker_id)),
    [pointByWorker, results],
  );
  const selected = visibleResults.find((result) => result.worker_id === selectedId) ?? null;
  const pointKey = points.map((point) => `${point.worker_id}:${point.latitude}:${point.longitude}`).join('|');

  useEffect(() => {
    if (points.length === 0) return;
    mapRef.current?.fitToCoordinates(
      points.map(({ latitude, longitude }) => ({ latitude, longitude })),
      { animated: true, edgePadding: { top: 54, right: 42, bottom: 72, left: 42 } },
    );
  }, [pointKey, points]);

  const handleMapLoaded = useCallback(() => {
    setMapLoaded(true);
  }, []);

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <View style={styles.headingCopy}>
          <Text style={styles.eyebrow}>MAPA DE TRABAJADORES</Text>
          <Text style={styles.helper}>Ubicaciones aproximadas para proteger su privacidad.</Text>
        </View>
        <View style={styles.countPill}><AppIcon color={colors.primary} name="location" size={sizing.iconSm} /><Text style={styles.countText}>{visibleResults.length}</Text></View>
      </View>
      <View style={styles.mapShell}>
        <MapView
          initialRegion={SANTA_CRUZ}
          mapPadding={{ top: 20, right: 12, bottom: selected ? 154 : 20, left: 12 }}
          mapType="standard"
          onMapLoaded={handleMapLoaded}
          provider={PROVIDER_GOOGLE}
          ref={mapRef}
          rotateEnabled={false}
          showsCompass={false}
          style={styles.map}
          toolbarEnabled={false}
        >
          {visibleResults.map((result) => {
            const point = pointByWorker.get(result.worker_id);
            if (!point) return null;
            return (
              <Marker
                accessibilityLabel={`Ver información de ${result.display_name}`}
                coordinate={point}
                key={result.worker_id}
                onPress={() => setSelectedId(result.worker_id)}
                pinColor={selectedId === result.worker_id ? colors.success : colors.primary}
                tracksViewChanges={false}
              />
            );
          })}
        </MapView>
        {!mapLoaded ? (
          <View pointerEvents="none" style={styles.loadingOverlay}>
            <AppIcon color={colors.primary} name="location" size={sizing.iconLg} />
            <Text style={styles.loadingText}>Cargando ubicaciones...</Text>
          </View>
        ) : null}
        {selected ? (
          <View style={styles.preview}>
            <UserAvatar name={selected.display_name} path={avatarPaths[selected.worker_id]} size={54} />
            <View style={styles.previewCopy}>
              <View style={styles.nameRow}>
                <Text numberOfLines={1} style={styles.name}>{selected.display_name}</Text>
                {selected.is_verified ? <AppIcon color={colors.success} name="certification" size={sizing.iconSm} /> : null}
              </View>
              <Text numberOfLines={1} style={styles.service}>{selected.category_name} · {selected.service_title}</Text>
              <Text numberOfLines={1} style={styles.meta}>{selected.public_area_label} · {formatMarketplacePrice(selected.pricing_type, selected.price_bob)}</Text>
            </View>
            <Pressable accessibilityLabel={`Abrir perfil de ${selected.display_name}`} accessibilityRole="button" onPress={() => onOpen(selected.worker_id)} style={({ pressed }) => [styles.openButton, pressed && styles.pressed]}>
              <AppIcon color={colors.white} name="chevronRight" size={sizing.iconMd} />
            </Pressable>
            <Pressable accessibilityLabel="Cerrar información" accessibilityRole="button" hitSlop={8} onPress={() => setSelectedId(null)} style={styles.closeButton}>
              <AppIcon color={colors.textSecondary} name="close" size={sizing.iconSm} />
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headingCopy: { flex: 1, gap: 2 },
  eyebrow: { color: colors.textSecondary, ...typography.overline },
  helper: { color: colors.textSecondary, ...typography.caption },
  countPill: { minWidth: 54, height: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  countText: { color: colors.primary, ...typography.label, fontWeight: '800' },
  mapShell: { height: 330, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.xl, backgroundColor: colors.surface },
  map: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  loadingOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.surface },
  loadingText: { color: colors.textSecondary, ...typography.label },
  preview: { position: 'absolute', right: spacing.md, bottom: spacing.md, left: spacing.md, minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, paddingRight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface, shadowColor: colors.navy, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 10, elevation: 8 },
  previewCopy: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1, color: colors.navy, ...typography.section },
  service: { color: colors.primary, ...typography.label },
  meta: { color: colors.textSecondary, ...typography.caption },
  openButton: { position: 'absolute', right: spacing.sm, bottom: spacing.sm, width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primary },
  closeButton: { position: 'absolute', top: spacing.xs, right: spacing.xs, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
});
