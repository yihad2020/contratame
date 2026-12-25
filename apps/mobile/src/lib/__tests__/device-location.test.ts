import * as Location from 'expo-location';

import { deviceLocationMessage, NEARBY_LOCATION, requestDeviceLocation } from '@/lib/device-location';
import { readGrantedLocation } from '@/modules/marketplace/customer-location';

jest.mock('expo-location', () => ({
  Accuracy: { Balanced: 3, High: 4 },
  requestForegroundPermissionsAsync: jest.fn(),
  getForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  enableNetworkProviderAsync: jest.fn(),
  getLastKnownPositionAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
}));

const mocked = Location as jest.Mocked<typeof Location>;
const here = { latitude: -17.78, longitude: -63.18 };
const position = { coords: here, timestamp: 1 } as Location.LocationObject;
const unavailable = Object.assign(new Error('Current location is unavailable'), { code: 'ERR_CURRENT_LOCATION_IS_UNAVAILABLE' });
const never = () => new Promise<never>(() => undefined);

beforeEach(() => {
  jest.resetAllMocks();
  mocked.requestForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
  mocked.getForegroundPermissionsAsync.mockResolvedValue({ granted: true } as never);
  mocked.hasServicesEnabledAsync.mockResolvedValue(true);
  mocked.getLastKnownPositionAsync.mockResolvedValue(null);
});
afterEach(() => jest.useRealTimers());

describe('requestDeviceLocation', () => {
  test('uses a recent position without waiting for a new one', async () => {
    mocked.getLastKnownPositionAsync.mockResolvedValue(position);
    await expect(requestDeviceLocation(NEARBY_LOCATION)).resolves.toEqual({ ok: true, coordinate: here });
    expect(mocked.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  test('falls back to the last known position when Android rejects the current one', async () => {
    mocked.getCurrentPositionAsync.mockRejectedValue(unavailable);
    mocked.getLastKnownPositionAsync.mockResolvedValueOnce(null).mockResolvedValueOnce(position);
    await expect(requestDeviceLocation(NEARBY_LOCATION)).resolves.toEqual({ ok: true, coordinate: here });
    expect(mocked.getLastKnownPositionAsync).toHaveBeenLastCalledWith(NEARBY_LOCATION.fallback);
  });

  test('tries GPS when there is no network or saved position', async () => {
    mocked.getCurrentPositionAsync.mockRejectedValueOnce(unavailable).mockResolvedValueOnce(position);
    await expect(requestDeviceLocation(NEARBY_LOCATION)).resolves.toEqual({ ok: true, coordinate: here });
    expect(mocked.getCurrentPositionAsync).toHaveBeenLastCalledWith({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false });
  });

  test('stops waiting when Android never answers', async () => {
    jest.useFakeTimers();
    mocked.getCurrentPositionAsync.mockImplementation(never);
    const result = requestDeviceLocation(NEARBY_LOCATION);
    await jest.advanceTimersByTimeAsync(20_000);
    await expect(result).resolves.toEqual({ ok: false, reason: 'unavailable' });
  });

  test('separates a declined permission from location turned off', async () => {
    mocked.requestForegroundPermissionsAsync.mockResolvedValueOnce({ granted: false } as never);
    await expect(requestDeviceLocation(NEARBY_LOCATION)).resolves.toEqual({ ok: false, reason: 'denied' });

    mocked.hasServicesEnabledAsync.mockResolvedValue(false);
    mocked.enableNetworkProviderAsync.mockRejectedValue(new Error('declined'));
    await expect(requestDeviceLocation(NEARBY_LOCATION)).resolves.toEqual({ ok: false, reason: 'servicesOff' });
    expect(deviceLocationMessage('servicesOff')).toMatch(/está apagada/);
    expect(mocked.getCurrentPositionAsync).not.toHaveBeenCalled();
  });

  test('continues after the person turns location on', async () => {
    mocked.hasServicesEnabledAsync.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    mocked.enableNetworkProviderAsync.mockResolvedValue(undefined);
    mocked.getCurrentPositionAsync.mockResolvedValue(position);
    await expect(requestDeviceLocation(NEARBY_LOCATION)).resolves.toEqual({ ok: true, coordinate: here });
  });
});

test('the silent read never prompts or throws', async () => {
  mocked.getCurrentPositionAsync.mockRejectedValue(unavailable);
  await expect(readGrantedLocation()).resolves.toBeNull();
  expect(mocked.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(mocked.enableNetworkProviderAsync).not.toHaveBeenCalled();
});
