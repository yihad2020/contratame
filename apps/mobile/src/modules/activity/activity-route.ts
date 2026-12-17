export type ActivityModule =
  | 'home'
  | 'marketplace'
  | 'service_requests'
  | 'bookings'
  | 'chat'
  | 'notifications'
  | 'account'
  | 'worker_profile'
  | 'reports'
  | 'help_support';

export type ActivityAction = 'module_viewed' | 'detail_opened' | 'form_started';

export type ActivityRoute = {
  module: ActivityModule;
  action: ActivityAction;
  screen: string;
};

const exactRoutes: Record<string, ActivityRoute> = {
  '/home': { module: 'home', action: 'module_viewed', screen: 'home' },
  '/explore': { module: 'marketplace', action: 'module_viewed', screen: 'explore' },
  '/requests': { module: 'service_requests', action: 'module_viewed', screen: 'requests' },
  '/bookings': { module: 'bookings', action: 'module_viewed', screen: 'bookings' },
  '/chats': { module: 'chat', action: 'module_viewed', screen: 'chats' },
  '/notifications': { module: 'notifications', action: 'module_viewed', screen: 'notifications' },
  '/profile': { module: 'account', action: 'module_viewed', screen: 'profile' },
  '/favorites': { module: 'account', action: 'module_viewed', screen: 'favorites' },
  '/reports': { module: 'reports', action: 'module_viewed', screen: 'reports' },
  '/help': { module: 'help_support', action: 'module_viewed', screen: 'help' },
  '/support': { module: 'help_support', action: 'module_viewed', screen: 'support' },
  '/support/new': { module: 'help_support', action: 'form_started', screen: 'support_new' },
  '/worker-onboarding': { module: 'worker_profile', action: 'module_viewed', screen: 'worker_onboarding' },
  '/worker-onboarding/status': { module: 'worker_profile', action: 'module_viewed', screen: 'worker_status' },
  '/certification': { module: 'worker_profile', action: 'module_viewed', screen: 'certification_redirect' },
};

const patterns: [RegExp, ActivityRoute][] = [
  [/^\/worker\/[^/]+\/request$/, { module: 'service_requests', action: 'form_started', screen: 'worker_request' }],
  [/^\/worker\/[^/]+\/report$/, { module: 'reports', action: 'form_started', screen: 'worker_report' }],
  [/^\/worker\/[^/]+$/, { module: 'marketplace', action: 'detail_opened', screen: 'worker_detail' }],
  [/^\/request\/[^/]+$/, { module: 'service_requests', action: 'detail_opened', screen: 'request_detail' }],
  [/^\/booking\/[^/]+\/report$/, { module: 'reports', action: 'form_started', screen: 'booking_report' }],
  [/^\/booking\/[^/]+\/review$/, { module: 'bookings', action: 'form_started', screen: 'booking_review' }],
  [/^\/booking\/[^/]+$/, { module: 'bookings', action: 'detail_opened', screen: 'booking_detail' }],
  [/^\/chat\/request\/[^/]+$/, { module: 'chat', action: 'detail_opened', screen: 'request_conversation' }],
  [/^\/chat\/[^/]+$/, { module: 'chat', action: 'detail_opened', screen: 'conversation' }],
  [/^\/report\/[^/]+$/, { module: 'reports', action: 'detail_opened', screen: 'report_detail' }],
  [/^\/help\/[^/]+$/, { module: 'help_support', action: 'detail_opened', screen: 'help_topic' }],
  [/^\/support\/[^/]+$/, { module: 'help_support', action: 'detail_opened', screen: 'support_ticket' }],
  [/^\/worker-onboarding\/step\/[^/]+$/, { module: 'worker_profile', action: 'form_started', screen: 'worker_onboarding_step' }],
];

export function classifyActivityRoute(pathname: string): ActivityRoute | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const exact = exactRoutes[normalized];
  if (exact) return exact;
  return patterns.find(([pattern]) => pattern.test(normalized))?.[1] ?? null;
}
