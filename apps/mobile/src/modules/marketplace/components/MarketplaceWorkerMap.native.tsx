import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { AppButton } from '@/components/ui/AppButton';
import { AppIcon } from '@/components/ui/AppIcon';
import { colors, radii, sizing, spacing, typography } from '@/constants/theme';
import { UserAvatar } from '@/modules/avatar/components/UserAvatar';
import type { MarketplaceWorkerMapProps } from '@/modules/marketplace/components/MarketplaceWorkerMap.types';
import { SearchRadiusSelector } from '@/modules/marketplace/components/SearchRadiusSelector';
import { regionForRadius, SANTA_CRUZ_REGION, spreadOverlappingPoints, type MapRegion } from '@/modules/marketplace/map-viewport';
import { nextSearchRadius, widenRadiusLabel, workersInRadiusLabel, type SearchRadiusKm } from '@/modules/marketplace/search-radius';
import type { MarketplaceLocation, MarketplaceMapPoint, MarketplaceResult } from '@/modules/marketplace/types';
import { formatMarketplaceDistance, formatMarketplacePrice } from '@/modules/marketplace/validation';

const RECENTER_RADIUS_M = 3000;
/** Google Maps never reports a failure (key rejected, no connection): it only stops answering. */
const MAP_LOAD_WAIT_MS = 12000;

export function MarketplaceWorkerMap({
  avatarPaths, points, results, onOpen, totalCount, userLocation, radiusKm, onRadiusChange, onLocate,
  locating = false, busy = false, failure = null, onLoadMore, compact = false,
}: MarketplaceWorkerMapProps) {
  const inlineRef = useRef<MapView>(null);
  const fullscreenRef = useRef<MapView>(null);
  const regionRef = useRef<MapRegion | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** Region the full-screen map starts from; null while it is closed. */
  const [fullscreen, setFullscreen] = useState<{ region: MapRegion | null } | null>(null);

  const visiblePoints = useMemo(() => {
    const ids = new Set(results.map((result) => result.worker_id));
    return spreadOverlappingPoints(points.filter((point) => ids.has(point.worker_id)));
  }, [points, results]);
  const resultById = useMemo(() => new Map(results.map((result) => [result.worker_id, result])), [results]);
  const selected = selectedId && visiblePoints.some((point) => point.worker_id === selectedId)
    ? resultById.get(selectedId) ?? null
    : null;

  function collapse() {
    setFullscreen(null);
    // The small map continues where the full-screen one was left.
    if (regionRef.current) inlineRef.current?.animateToRegion(regionRef.current, 0);
  }

  function openProfile(workerId: string) {
    collapse();
    onOpen(workerId);
  }

  function recenter() {
    if (!userLocation) { onLocate(); return; }
    fullscreenRef.current?.animateToRegion(
      regionForRadius(userLocation, radiusKm === null ? RECENTER_RADIUS_M : radiusKm * 1000), 350,
    );
  }

  const canvas = {
    points: visiblePoints, radiusKm, resultById, selectedId: selected?.worker_id ?? null, userLocation, onSelect: setSelectedId,
  };
  const wider = nextSearchRadius(radiusKm);
  const preview = selected ? (
    <WorkerPreview
      avatarPath={avatarPaths[selected.worker_id]}
      onClose={() => setSelectedId(null)}
      onOpen={() => openProfile(selected.worker_id)}
      result={selected}
    />
  ) : null;

  return (
    <View style={styles.section}>
      {compact ? (
        <AppButton icon="location" label="Ver en el mapa" onPress={() => setFullscreen({ region: regionRef.current })} variant="secondary" />
      ) : (
        <>
          <View style={styles.headingRow}>
            <View style={styles.headingCopy}>
              <Text style={styles.eyebrow}>MAPA DE TRABAJADORES</Text>
              <Text style={styles.helper}>Ubicaciones aproximadas para proteger su privacidad.</Text>
            </View>
            <View accessibilityLabel={`${visiblePoints.length} en el mapa`} style={styles.countPill}>
              <AppIcon color={colors.primary} name="location" size={sizing.iconSm} />
              <Text style={styles.countText}>{visiblePoints.length}</Text>
            </View>
          </View>
          <View style={styles.mapShell}>
            <MapCanvas
              {...canvas}
              bottomPadding={selected ? 154 : 20}
              initialRegion={null}
              mapRef={inlineRef}
              onRegionChange={(region) => { if (!fullscreen) regionRef.current = region; }}
              topPadding={20}
            />
            <Pressable
              accessibilityLabel="Ver mapa en pantalla completa"
              accessibilityRole="button"
              onPress={() => setFullscreen({ region: regionRef.current })}
              style={({ pressed }) => [styles.mapButton, styles.expandButton, pressed && styles.pressedSurface]}
            >
              <AppIcon color={colors.navy} name="expand" size={sizing.iconMd} />
            </Pressable>
            {preview ? <View style={styles.previewDock}>{preview}</View> : null}
          </View>
        </>
      )}

      <Modal animationType="fade" navigationBarTranslucent onRequestClose={collapse} statusBarTranslucent visible={fullscreen !== null}>
        <View style={styles.fullscreen}>
          {fullscreen ? (
            <MapCanvas
              {...canvas}
              bottomPadding={selected ? 190 : 90}
              initialRegion={fullscreen.region}
              mapRef={fullscreenRef}
              onRegionChange={(region) => { regionRef.current = region; }}
              topPadding={190}
            />
          ) : null}
          <SafeAreaView edges={['top', 'bottom', 'left', 'right']} pointerEvents="box-none" style={styles.overlay}>
            <View style={styles.panel}>
              <View style={styles.panelHeader}>
                <Pressable accessibilityLabel="Cerrar pantalla completa" accessibilityRole="button" onPress={collapse} style={({ pressed }) => [styles.panelClose, pressed && styles.pressedSurface]}>
                  <AppIcon color={colors.navy} name="collapse" size={sizing.iconMd} />
                </Pressable>
                <View accessibilityLiveRegion="polite" style={styles.headingCopy}>
                  <Text numberOfLines={1} style={styles.panelTitle}>{busy ? 'Buscando trabajadores…' : workersInRadiusLabel(totalCount, radiusKm)}</Text>
                  <Text numberOfLines={1} style={styles.helper}>Ubicaciones aproximadas</Text>
                </View>
                {busy ? <ActivityIndicator color={colors.primary} /> : null}
              </View>
              <SearchRadiusSelector disabled={locating} hasLocation={userLocation !== null} onChange={onRadiusChange} radiusKm={radiusKm} />
            </View>

            <View pointerEvents="box-none" style={styles.bottomArea}>
              <Pressable
                accessibilityLabel={userLocation ? 'Centrar en mi ubicación' : 'Usar mi ubicación'}
                accessibilityRole="button"
                accessibilityState={{ busy: locating }}
                disabled={locating}
                onPress={recenter}
                style={({ pressed }) => [styles.mapButton, styles.recenterButton, pressed && styles.pressedSurface]}
              >
                {locating ? <ActivityIndicator color={colors.primary} /> : <AppIcon color={colors.primary} name="myLocation" size={sizing.iconMd} />}
              </Pressable>
              {failure ? (
                <View style={styles.notice}><Text style={styles.noticeTitle}>{failure}</Text></View>
              ) : !busy && totalCount === 0 ? (
                <View style={styles.notice}>
                  <Text style={styles.noticeTitle}>
                    {radiusKm === null ? 'No hay trabajadores con estos filtros.' : `No hay trabajadores a menos de ${radiusKm} km.`}
                  </Text>
                  {wider !== undefined ? <AppButton label={widenRadiusLabel(wider)} onPress={() => onRadiusChange(wider)} /> : null}
                </View>
              ) : preview ?? (onLoadMore && !busy ? (
                <AppButton label={`Mostrar más (${results.length} de ${totalCount})`} onPress={onLoadMore} variant="secondary" />
              ) : null)}
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

function MapCanvas({
  bottomPadding, initialRegion, mapRef, onRegionChange, onSelect, points, radiusKm, resultById, selectedId, topPadding, userLocation,
}: {
  bottomPadding: number;
  /** Region to restore. With null the map frames the results as soon as it is ready. */
  initialRegion: MapRegion | null;
  mapRef: RefObject<MapView | null>;
  onRegionChange: (region: MapRegion) => void;
  onSelect: (workerId: string) => void;
  points: MarketplaceMapPoint[];
  radiusKm: SearchRadiusKm;
  resultById: Map<string, MarketplaceResult>;
  selectedId: string | null;
  topPadding: number;
  userLocation: MarketplaceLocation | null;
}) {
  const [ready, setReady] = useState(false);
  const [mapStatus, setMapStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  /** Changing it mounts a new native map. */
  const [attempt, setAttempt] = useState(0);
  const circle = useMemo(
    () => (userLocation && radiusKm !== null ? { center: userLocation, radius: radiusKm * 1000 } : null),
    [radiusKm, userLocation],
  );
  // Inside a radius the camera follows the circle, so loading more pins never moves it.
  const viewportKey = circle
    ? `circle:${circle.center.latitude}:${circle.center.longitude}:${circle.radius}`
    : `points:${userLocation ? `${userLocation.latitude},${userLocation.longitude}` : ''}|${points.map((point) => `${point.worker_id}:${point.latitude}:${point.longitude}`).join('|')}`;
  const framedKey = useRef<string | null>(initialRegion ? viewportKey : null);

  useEffect(() => {
    if (mapStatus !== 'loading') return undefined;
    const timer = setTimeout(() => setMapStatus('failed'), MAP_LOAD_WAIT_MS);
    return () => clearTimeout(timer);
  }, [attempt, mapStatus]);

  function retry() {
    framedKey.current = null;
    setReady(false);
    setMapStatus('loading');
    setAttempt((current) => current + 1);
  }

  useEffect(() => {
    if (!ready || framedKey.current === viewportKey) return;
    if (circle) {
      framedKey.current = viewportKey;
      mapRef.current?.animateToRegion(regionForRadius(circle.center, circle.radius), 350);
      return;
    }
    if (points.length === 0) return;
    framedKey.current = viewportKey;
    mapRef.current?.fitToCoordinates(
      [...points.map(({ latitude, longitude }) => ({ latitude, longitude })), ...(userLocation ? [userLocation] : [])],
      { animated: true, edgePadding: { top: 54, right: 42, bottom: 72, left: 42 } },
    );
  }, [circle, mapRef, points, ready, userLocation, viewportKey]);

  return (
    <>
      <MapView
        key={attempt}
        initialRegion={initialRegion ?? SANTA_CRUZ_REGION}
        mapPadding={{ top: topPadding, right: 12, bottom: bottomPadding, left: 12 }}
        mapType="standard"
        onMapLoaded={() => setMapStatus('loaded')}
        onMapReady={() => setReady(true)}
        onRegionChangeComplete={onRegionChange}
        provider={PROVIDER_GOOGLE}
        ref={mapRef}
        rotateEnabled={false}
        showsCompass={false}
        showsMyLocationButton={false}
        showsUserLocation={userLocation !== null}
        style={styles.map}
        toolbarEnabled={false}
      >
        {circle ? (
          <Circle center={circle.center} fillColor="rgba(29, 96, 188, 0.10)" radius={circle.radius} strokeColor={colors.primary} strokeWidth={2} />
        ) : null}
        {points.map((point) => (
          <Marker
            accessibilityLabel={`Ver información de ${resultById.get(point.worker_id)?.display_name ?? 'este trabajador'}`}
            coordinate={{ latitude: point.latitude, longitude: point.longitude }}
            key={point.worker_id}
            onPress={() => onSelect(point.worker_id)}
            pinColor={selectedId === point.worker_id ? colors.success : colors.primary}
            tracksViewChanges={false}
          />
        ))}
      </MapView>
      {mapStatus === 'failed' ? (
        <View style={styles.loadingOverlay}>
          <AppIcon color={colors.textSecondary} name="location" size={sizing.iconLg} />
          <Text style={styles.failureTitle}>No pudimos cargar el mapa</Text>
          <Text style={styles.failureCopy}>Los trabajadores siguen disponibles en la lista.</Text>
          <AppButton label="Reintentar" onPress={retry} variant="secondary" />
        </View>
      ) : mapStatus === 'loading' ? (
        <View pointerEvents="none" style={styles.loadingOverlay}>
          <AppIcon color={colors.primary} name="location" size={sizing.iconLg} />
          <Text style={styles.loadingText}>Cargando mapa…</Text>
        </View>
      ) : null}
    </>
  );
}

function WorkerPreview({ avatarPath, onClose, onOpen, result }: {
  avatarPath: string | undefined;
  onClose: () => void;
  onOpen: () => void;
  result: MarketplaceResult;
}) {
  const meta = [
    formatMarketplaceDistance(result.distance_m),
    result.public_area_label,
    formatMarketplacePrice(result.pricing_type, result.price_bob),
  ].filter(Boolean).join(' · ');
  return (
    <View style={styles.preview}>
      <UserAvatar name={result.display_name} path={avatarPath} size={54} />
      <View style={styles.previewCopy}>
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={styles.name}>{result.display_name}</Text>
          {result.is_verified ? <AppIcon color={colors.success} name="certification" size={sizing.iconSm} /> : null}
        </View>
        <Text numberOfLines={1} style={styles.service}>{result.category_name} · {result.service_title}</Text>
        <Text numberOfLines={1} style={styles.meta}>{meta}</Text>
      </View>
      <Pressable accessibilityLabel={`Abrir perfil de ${result.display_name}`} accessibilityRole="button" hitSlop={4} onPress={onOpen} style={({ pressed }) => [styles.openButton, pressed && styles.pressed]}>
        <AppIcon color={colors.white} name="chevronRight" size={sizing.iconMd} />
      </Pressable>
      <Pressable accessibilityLabel="Cerrar información" accessibilityRole="button" hitSlop={8} onPress={onClose} style={styles.closeButton}>
        <AppIcon color={colors.textSecondary} name="close" size={sizing.iconSm} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  headingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headingCopy: { flex: 1, gap: 2 },
  eyebrow: { color: colors.textSecondary, ...typography.overline },
  helper: { color: colors.textSecondary, ...typography.caption },
  countPill: { minWidth: 54, minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radii.pill, backgroundColor: colors.primarySoft },
  countText: { color: colors.primary, ...typography.label, fontWeight: '800' },
  mapShell: { height: 330, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.xl, backgroundColor: colors.surface },
  map: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  loadingOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.surface },
  loadingText: { color: colors.textSecondary, ...typography.label },
  failureTitle: { color: colors.text, textAlign: 'center', ...typography.bodyStrong },
  failureCopy: { paddingHorizontal: spacing.lg, color: colors.textSecondary, textAlign: 'center', ...typography.caption },
  mapButton: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.lg, backgroundColor: colors.surface },
  expandButton: { position: 'absolute', top: spacing.md, right: spacing.md },
  pressedSurface: { backgroundColor: colors.surfaceMuted },
  previewDock: { position: 'absolute', right: spacing.md, bottom: spacing.md, left: spacing.md },
  fullscreen: { flex: 1, backgroundColor: colors.surface },
  overlay: { flex: 1, justifyContent: 'space-between', padding: spacing.md },
  panel: { width: '100%', maxWidth: sizing.screenMaxWidth, alignSelf: 'center', gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.xl, backgroundColor: colors.surface },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  panelClose: { width: sizing.touchTarget, height: sizing.touchTarget, alignItems: 'center', justifyContent: 'center', borderRadius: radii.lg },
  panelTitle: { color: colors.navy, ...typography.bodyStrong },
  bottomArea: { width: '100%', maxWidth: sizing.screenMaxWidth, alignSelf: 'center', gap: spacing.md },
  recenterButton: { alignSelf: 'flex-end' },
  notice: { gap: spacing.md, padding: spacing.lg, borderWidth: 1, borderColor: colors.borderStrong, borderRadius: radii.xl, backgroundColor: colors.surface },
  noticeTitle: { color: colors.text, textAlign: 'center', ...typography.bodyStrong },
  preview: { minHeight: 88, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, paddingRight: 52, borderWidth: 1, borderColor: colors.border, borderRadius: radii.xl, backgroundColor: colors.surface, shadowColor: colors.navy, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.16, shadowRadius: 10, elevation: 8 },
  previewCopy: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  name: { flexShrink: 1, color: colors.navy, ...typography.section },
  service: { color: colors.primary, ...typography.label },
  meta: { color: colors.textSecondary, ...typography.caption },
  openButton: { position: 'absolute', right: spacing.sm, bottom: spacing.sm, width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.pill, backgroundColor: colors.primary },
  closeButton: { position: 'absolute', top: spacing.xs, right: spacing.xs, width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.72 },
});
