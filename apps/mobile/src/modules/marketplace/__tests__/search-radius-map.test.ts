import { regionForRadius, spreadOverlappingPoints } from '@/modules/marketplace/map-viewport';
import {
  effectiveMarketplaceSort,
  nextSearchRadius,
  radiusOptionsFor,
  widenRadiusLabel,
  workersInRadiusLabel,
} from '@/modules/marketplace/search-radius';

const center = { latitude: -17.78, longitude: -63.18 };

describe('IMP-069 search radius', () => {
  test('steps up to no limit and keeps a custom radius from the filters', () => {
    expect(nextSearchRadius(2)).toBe(5);
    expect(nextSearchRadius(7)).toBe(10);
    expect(nextSearchRadius(25)).toBeNull();
    expect(nextSearchRadius(50)).toBeNull();
    expect(nextSearchRadius(null)).toBeUndefined();
    expect(radiusOptionsFor(5)).toEqual([2, 5, 10, 25, null]);
    expect(radiusOptionsFor(7)).toEqual([2, 5, 7, 10, 25, null]);
  });

  test('puts the nearest first only when nothing else was chosen', () => {
    expect(effectiveMarketplaceSort({ location: center, sort: 'default', query: null })).toBe('distance');
    expect(effectiveMarketplaceSort({ location: center, sort: 'experience_desc', query: null })).toBe('experience_desc');
    expect(effectiveMarketplaceSort({ location: null, sort: 'default', query: null })).toBe('default');
    expect(effectiveMarketplaceSort({ location: center, sort: 'default', query: 'fuga' })).toBe('default');
  });

  test('describes the count and the next step', () => {
    expect(workersInRadiusLabel(1, 5)).toBe('1 trabajador a menos de 5 km');
    expect(workersInRadiusLabel(3, null)).toBe('3 trabajadores');
    expect(widenRadiusLabel(10)).toBe('Ampliar radio a 10 km');
    expect(widenRadiusLabel(null)).toBe('Quitar límite de distancia');
  });
});

describe('IMP-069 map viewport', () => {
  test('fits the whole circle and grows with the radius', () => {
    const small = regionForRadius(center, 2000);
    const large = regionForRadius(center, 25000);
    expect(small).toEqual(expect.objectContaining(center));
    expect(small.latitudeDelta * 111320).toBeGreaterThan(4000);
    expect(small.longitudeDelta).toBeGreaterThan(small.latitudeDelta);
    expect(large.latitudeDelta).toBeGreaterThan(small.latitudeDelta * 5);
  });

  test('separates pins that share one approximate cell without moving single pins', () => {
    const shared = { latitude: -17.77, longitude: -63.17 };
    const alone = { worker_id: 'c', latitude: -17.79, longitude: -63.19 };
    const points = [{ worker_id: 'a', ...shared }, { worker_id: 'b', ...shared }, alone];
    const spread = spreadOverlappingPoints(points);
    const [a, b, c] = ['a', 'b', 'c'].map((id) => spread.find((point) => point.worker_id === id)!);
    expect(c).toEqual(alone);
    expect(a).not.toEqual(expect.objectContaining({ latitude: b.latitude }));
    [a, b].forEach((point) => expect(Math.abs(point.latitude - shared.latitude) * 111320).toBeLessThan(200));
    expect(spreadOverlappingPoints([...points].reverse()).find((point) => point.worker_id === 'a')).toEqual(a);
  });
});
