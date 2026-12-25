import { Linking, Platform } from 'react-native';

import type { BookingDetail } from '@/modules/booking/types';

export type JobCoordinate = { latitude: number; longitude: number };

export const DIRECTIONS_FAILED_MESSAGE = 'No pudimos abrir el mapa. Usa la dirección indicada o coordina por el chat.';

/** Missing coordinates are normalized to 0,0, which is never a real job location. */
export function validJobCoordinate(latitude: unknown, longitude: unknown): JobCoordinate | null {
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  if (latitude === 0 && longitude === 0) return null;
  return { latitude, longitude };
}

/** Only the worker travels to the job, and only while it is still pending or under way. */
export function bookingDirections(detail: BookingDetail): JobCoordinate | null {
  if (detail.perspective !== 'worker' || detail.booking_status === 'completed' || detail.booking_status === 'cancelled') return null;
  return validJobCoordinate(detail.exact_latitude, detail.exact_longitude);
}

export function directionsUrls({ latitude, longitude }: JobCoordinate) {
  const point = `${latitude},${longitude}`;
  return {
    /** Opens the Google Maps app with the route, or the browser when it is not installed. */
    google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point)}`,
    platform: Platform.OS === 'ios' ? `https://maps.apple.com/?daddr=${point}` : `geo:${point}?q=${point}`,
  };
}

/** Resolves false when neither Google Maps nor another map app could be opened. */
export async function openDirections(coordinate: JobCoordinate, linking: Pick<typeof Linking, 'openURL'> = Linking): Promise<boolean> {
  const urls = directionsUrls(coordinate);
  for (const url of [urls.google, urls.platform]) {
    try {
      await linking.openURL(url);
      return true;
    } catch {
      // Try the next map option.
    }
  }
  return false;
}
