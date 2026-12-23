import * as Location from 'expo-location';

import type { MarketplaceLocation } from '@/modules/marketplace/types';

const RECENT_POSITION_MS = 10 * 60 * 1000;
const SILENT_WAIT_MS = 2500;

const toLocation = ({ coords }: Location.LocationObject): MarketplaceLocation => ({
  latitude: coords.latitude, longitude: coords.longitude,
});

/** Uses the location only when permission was already granted; never prompts and never blocks for long. */
export async function readGrantedLocation(): Promise<MarketplaceLocation | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
    const recent = await Location.getLastKnownPositionAsync({ maxAge: RECENT_POSITION_MS });
    if (recent) return toLocation(recent);
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SILENT_WAIT_MS)),
    ]);
    return current ? toLocation(current) : null;
  } catch {
    return null;
  }
}

/** Asks for permission when needed. Returns null when the person declines. */
export async function requestCustomerLocation(): Promise<MarketplaceLocation | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  return toLocation(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
}
