import { hasGoogleMapsConfiguration } from '@/lib/maps-config';

describe('hasGoogleMapsConfiguration', () => {
  it('enables native maps only when the build config explicitly confirms a key', () => {
    expect(hasGoogleMapsConfiguration({ googleMapsConfigured: true })).toBe(true);
  });

  it.each([
    undefined,
    null,
    {},
    { googleMapsConfigured: false },
    { googleMapsConfigured: 'true' },
  ])('keeps the crash-safe fallback for %p', (extra) => {
    expect(hasGoogleMapsConfiguration(extra)).toBe(false);
  });
});
