export function hasGoogleMapsConfiguration(extra: Record<string, unknown> | null | undefined) {
  return extra?.googleMapsConfigured === true;
}
