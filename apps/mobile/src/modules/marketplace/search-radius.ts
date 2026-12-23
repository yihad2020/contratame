import type { MarketplaceFilters, MarketplaceSort } from '@/modules/marketplace/types';

/** IMP-069 — Quick search radii in kilometres; null means «Sin límite». The RPC accepts 1–50 km. */
export const SEARCH_RADIUS_OPTIONS_KM = [2, 5, 10, 25, null] as const;

export type SearchRadiusKm = number | null;

export function radiusLabel(radiusKm: SearchRadiusKm) {
  return radiusKm === null ? 'Sin límite' : `${radiusKm} km`;
}

/** Quick options plus a custom radius typed in the filters, in ascending order. */
export function radiusOptionsFor(selected: SearchRadiusKm): SearchRadiusKm[] {
  const options: SearchRadiusKm[] = [...SEARCH_RADIUS_OPTIONS_KM];
  if (options.includes(selected)) return options;
  return [...options, selected].sort((a, b) => (a ?? Infinity) - (b ?? Infinity));
}

/** Next wider option, or undefined when there is no limit left to widen. */
export function nextSearchRadius(current: SearchRadiusKm): SearchRadiusKm | undefined {
  if (current === null) return undefined;
  return SEARCH_RADIUS_OPTIONS_KM.find((option) => option === null || option > current);
}

export function widenRadiusLabel(next: SearchRadiusKm) {
  return next === null ? 'Quitar límite de distancia' : `Ampliar radio a ${next} km`;
}

/** With a known location and no explicit order, the nearest workers go first. */
export function effectiveMarketplaceSort(
  filters: Pick<MarketplaceFilters, 'location' | 'sort' | 'query'>,
): MarketplaceSort {
  return filters.sort === 'default' && filters.location && !filters.query ? 'distance' : filters.sort;
}

export function workersInRadiusLabel(count: number, radiusKm: SearchRadiusKm) {
  const people = `${count} trabajador${count === 1 ? '' : 'es'}`;
  return radiusKm === null ? people : `${people} a menos de ${radiusKm} km`;
}
