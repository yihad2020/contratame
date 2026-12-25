import * as Location from 'expo-location';

export type DeviceCoordinate = { latitude: number; longitude: number };
export type DeviceLocationFailure = 'denied' | 'servicesOff' | 'unavailable';
export type DeviceLocationResult =
  | { ok: true; coordinate: DeviceCoordinate }
  | { ok: false; reason: DeviceLocationFailure };

type LastKnownLimits = { maxAge: number; requiredAccuracy: number };
type DeviceLocationOptions = {
  /** A position this recent and precise is used without waiting for a new one. */
  recent: LastKnownLimits;
  /** Oldest and least precise position accepted when the phone cannot get a new one. */
  fallback: LastKnownLimits;
};

const MINUTE_MS = 60 * 1000;
const NETWORK_WAIT_MS = 8000;
const GPS_WAIT_MS = 12000;

/** Search around the customer: the area is enough. */
export const NEARBY_LOCATION: DeviceLocationOptions = {
  recent: { maxAge: 2 * MINUTE_MS, requiredAccuracy: 1000 },
  fallback: { maxAge: 24 * 60 * MINUTE_MS, requiredAccuracy: 5000 },
};

/** Job address or worker base: the point is stored, so an old or vague position is not accepted. */
export const PRECISE_LOCATION: DeviceLocationOptions = {
  recent: { maxAge: MINUTE_MS, requiredAccuracy: 100 },
  fallback: { maxAge: 10 * MINUTE_MS, requiredAccuracy: 500 },
};

const toCoordinate = ({ coords }: Location.LocationObject): DeviceCoordinate => ({
  latitude: coords.latitude, longitude: coords.longitude,
});

/** Last position saved by the phone, or null. Never throws. */
export async function lastKnownCoordinate(limits: LastKnownLimits): Promise<DeviceCoordinate | null> {
  try {
    const position = await Location.getLastKnownPositionAsync(limits);
    return position ? toCoordinate(position) : null;
  } catch {
    return null;
  }
}

/**
 * New position, or null when Android rejects the request or takes too long. Never throws.
 * Indoors, Android can take about 30 seconds only to reject the request.
 */
export async function currentCoordinate(accuracy: Location.Accuracy, waitMs: number): Promise<DeviceCoordinate | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: false }),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), waitMs); }),
    ]);
    return position ? toCoordinate(position) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Android offers to turn location on in place; the person can decline. */
async function ensureServicesEnabled(): Promise<boolean> {
  try {
    if (await Location.hasServicesEnabledAsync()) return true;
    await Location.enableNetworkProviderAsync();
    return await Location.hasServicesEnabledAsync();
  } catch {
    return false;
  }
}

/** Asks for permission when needed and reads the position. Never throws: failures come with their reason. */
export async function requestDeviceLocation({ recent, fallback }: DeviceLocationOptions): Promise<DeviceLocationResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return { ok: false, reason: 'denied' };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
  if (!await ensureServicesEnabled()) return { ok: false, reason: 'servicesOff' };

  const coordinate = await lastKnownCoordinate(recent)
    ?? await currentCoordinate(Location.Accuracy.Balanced, NETWORK_WAIT_MS)
    ?? await lastKnownCoordinate(fallback)
    ?? await currentCoordinate(Location.Accuracy.High, GPS_WAIT_MS);
  return coordinate ? { ok: true, coordinate } : { ok: false, reason: 'unavailable' };
}

export function deviceLocationMessage(reason: DeviceLocationFailure): string {
  if (reason === 'denied') return 'No diste permiso de ubicación.';
  if (reason === 'servicesOff') return 'La ubicación de tu teléfono está apagada. Actívala e inténtalo de nuevo.';
  return 'Tu teléfono no pudo obtener la ubicación. Acércate a una ventana o sal al aire libre e inténtalo de nuevo.';
}
