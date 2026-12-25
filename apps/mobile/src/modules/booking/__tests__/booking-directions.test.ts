import { bookingDirections, directionsUrls, openDirections, validJobCoordinate } from '@/modules/booking/booking-directions';
import type { BookingDetail } from '@/modules/booking/types';

const detail = (overrides: Partial<BookingDetail> = {}) => ({
  perspective: 'worker', booking_status: 'scheduled', exact_latitude: -17.78, exact_longitude: -63.18, ...overrides,
}) as BookingDetail;

describe('IMP-073 how to get to the job', () => {
  test.each([[0, 0], [Number.NaN, -63], [-17, Number.POSITIVE_INFINITY], [91, 0], [0, 181], [null, -63], ['-17', '-63']])(
    'rejects %p, %p', (latitude, longitude) => expect(validJobCoordinate(latitude, longitude)).toBeNull(),
  );

  test('accepts real coordinates, including one zero axis', () => {
    expect(validJobCoordinate(-17.78, -63.18)).toEqual({ latitude: -17.78, longitude: -63.18 });
    expect(validJobCoordinate(0, -63.18)).toEqual({ latitude: 0, longitude: -63.18 });
  });

  test('is offered only to the worker while the job is pending or under way', () => {
    for (const booking_status of ['scheduled', 'in_progress', 'completion_pending'] as const) {
      expect(bookingDirections(detail({ booking_status }))).not.toBeNull();
    }
    expect(bookingDirections(detail({ booking_status: 'completed' }))).toBeNull();
    expect(bookingDirections(detail({ booking_status: 'cancelled' }))).toBeNull();
    expect(bookingDirections(detail({ perspective: 'customer' }))).toBeNull();
    expect(bookingDirections(detail({ exact_latitude: 0, exact_longitude: 0 }))).toBeNull();
  });

  test('opens Google Maps, then the platform map, then reports the failure', async () => {
    const coordinate = { latitude: -17.78, longitude: -63.18 };
    const urls = directionsUrls(coordinate);
    expect(urls.google).toBe('https://www.google.com/maps/dir/?api=1&destination=-17.78%2C-63.18');
    const openURL = jest.fn().mockResolvedValue(true);
    await expect(openDirections(coordinate, { openURL })).resolves.toBe(true);
    expect(openURL.mock.calls).toEqual([[urls.google]]);

    const fallback = jest.fn().mockRejectedValueOnce(new Error('no app')).mockResolvedValue(true);
    await expect(openDirections(coordinate, { openURL: fallback })).resolves.toBe(true);
    expect(fallback.mock.calls).toEqual([[urls.google], [urls.platform]]);

    await expect(openDirections(coordinate, { openURL: jest.fn().mockRejectedValue(new Error('no app')) })).resolves.toBe(false);
  });
});
