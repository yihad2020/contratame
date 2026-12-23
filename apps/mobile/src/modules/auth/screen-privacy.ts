const PRIVATE_ROUTE_PATTERNS = [
  /^\/sign-in\/?$/,
  /^\/reset-password\/?$/,
  /^\/change-password\/?$/,
  /^\/worker-onboarding\/step\/4\/?$/,
  /^\/worker\/[^/]+\/request\/?$/,
  /^\/request\/[^/]+\/?$/,
  /^\/booking\/[^/]+\/?$/,
];

/** Password and exact-location screens must not appear in capture or Recents. */
export function isSensitivePathname(pathname: string): boolean {
  return PRIVATE_ROUTE_PATTERNS.some((pattern) => pattern.test(pathname));
}
