import * as Location from 'expo-location';

import {
  currentCoordinate,
  lastKnownCoordinate,
  NEARBY_LOCATION,
  requestDeviceLocation,
  type DeviceLocationResult,
} from '@/lib/device-location';
import type { MarketplaceLocation } from '@/modules/marketplace/types';

const RECENT_POSITION_MS = 10 * 60 * 1000;
const SILENT_WAIT_MS = 2500;

/** Uses the location only when permission was already granted; never prompts and never blocks for long. */
export async function readGrantedLocation(): Promise<MarketplaceLocation | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;
  } catch {
    return null;
  }
  return await lastKnownCoordinate({ ...NEARBY_LOCATION.recent, maxAge: RECENT_POSITION_MS })
    ?? await currentCoordinate(Location.Accuracy.Balanced, SILENT_WAIT_MS)
    ?? await lastKnownCoordinate(NEARBY_LOCATION.fallback);
}

/** Asks for permission when needed. Never throws. */
export function requestCustomerLocation(): Promise<DeviceLocationResult> {
  return requestDeviceLocation(NEARBY_LOCATION);
}
