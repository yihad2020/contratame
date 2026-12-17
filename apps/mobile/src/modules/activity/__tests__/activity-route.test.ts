import { classifyActivityRoute } from '@/modules/activity/activity-route';

describe('classifyActivityRoute', () => {
  it.each([
    ['/home', { module: 'home', action: 'module_viewed', screen: 'home' }],
    ['/explore', { module: 'marketplace', action: 'module_viewed', screen: 'explore' }],
    ['/worker/worker-id', { module: 'marketplace', action: 'detail_opened', screen: 'worker_detail' }],
    ['/worker/worker-id/request', { module: 'service_requests', action: 'form_started', screen: 'worker_request' }],
    ['/booking/booking-id/review', { module: 'bookings', action: 'form_started', screen: 'booking_review' }],
    ['/chat/request/request-id', { module: 'chat', action: 'detail_opened', screen: 'request_conversation' }],
    ['/support/new', { module: 'help_support', action: 'form_started', screen: 'support_new' }],
    ['/worker-onboarding/step/3', { module: 'worker_profile', action: 'form_started', screen: 'worker_onboarding_step' }],
  ])('maps %s without retaining identifiers', (pathname, expected) => {
    expect(classifyActivityRoute(pathname)).toEqual(expected);
  });

  it('ignores unauthenticated and unknown routes', () => {
    expect(classifyActivityRoute('/sign-in')).toBeNull();
    expect(classifyActivityRoute('/unknown')).toBeNull();
  });
});
