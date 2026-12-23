import type { MarketplaceLocation, MarketplaceMapPoint } from '@/modules/marketplace/types';

export type MapRegion = MarketplaceLocation & { latitudeDelta: number; longitudeDelta: number };

export const SANTA_CRUZ_REGION: MapRegion = {
  latitude: -17.7833, longitude: -63.1821, latitudeDelta: 0.18, longitudeDelta: 0.18,
};

const METERS_PER_DEGREE = 111_320;
/** Public points are the centre of a ~2 km cell, so a pin may sit slightly outside the circle. */
const APPROXIMATE_POINT_MARGIN_M = 800;

const longitudeScale = (latitude: number) => Math.max(0.1, Math.cos((latitude * Math.PI) / 180));

/** Region that shows the whole search circle around the customer. */
export function regionForRadius(center: MarketplaceLocation, radiusM: number): MapRegion {
  const spanM = 2 * (radiusM * 1.1 + APPROXIMATE_POINT_MARGIN_M);
  const latitudeDelta = spanM / METERS_PER_DEGREE;
  return { ...center, latitudeDelta, longitudeDelta: latitudeDelta / longitudeScale(center.latitude) };
}

/**
 * Workers in the same approximate cell share one coordinate and their pins would hide each other.
 * Places repeated points in a small ring (~150 m), derived only from the public coordinate.
 */
export function spreadOverlappingPoints(points: MarketplaceMapPoint[], ringM = 150): MarketplaceMapPoint[] {
  const groups = new Map<string, MarketplaceMapPoint[]>();
  points.forEach((point) => {
    const key = `${point.latitude.toFixed(5)}:${point.longitude.toFixed(5)}`;
    groups.set(key, [...(groups.get(key) ?? []), point]);
  });
  return [...groups.values()].flatMap((group) => {
    if (group.length === 1) return group;
    return [...group].sort((a, b) => a.worker_id.localeCompare(b.worker_id)).map((point, index) => {
      const angle = (2 * Math.PI * index) / group.length;
      return {
        ...point,
        latitude: point.latitude + (ringM * Math.cos(angle)) / METERS_PER_DEGREE,
        longitude: point.longitude + (ringM * Math.sin(angle)) / (METERS_PER_DEGREE * longitudeScale(point.latitude)),
      };
    });
  });
}
