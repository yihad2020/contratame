import { isSensitivePathname } from '@/modules/auth/screen-privacy';

describe('mobile sensitive-screen privacy', () => {
  it.each([
    '/sign-in',
    '/reset-password',
    '/change-password',
    '/worker-onboarding/step/4',
    '/worker/10000000-0000-4000-8000-000000000001/request',
    '/request/20000000-0000-4000-8000-000000000001',
    '/booking/30000000-0000-4000-8000-000000000001',
  ])('protects %s', (pathname) => {
    expect(isSensitivePathname(pathname)).toBe(true);
  });

  it.each([
    '/home',
    '/explore',
    '/worker/10000000-0000-4000-8000-000000000001',
    '/worker-onboarding/step/2',
    '/booking/30000000-0000-4000-8000-000000000001/review',
  ])('does not unnecessarily block %s', (pathname) => {
    expect(isSensitivePathname(pathname)).toBe(false);
  });
});
