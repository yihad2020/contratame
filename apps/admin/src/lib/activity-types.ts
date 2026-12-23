export const activityModules = [
  'home',
  'marketplace',
  'service_requests',
  'bookings',
  'chat',
  'notifications',
  'account',
  'worker_profile',
  'reports',
  'help_support',
] as const;

export const activityActions = ['module_viewed', 'detail_opened', 'form_started'] as const;

export type ActivityModule = (typeof activityModules)[number];
export type ActivityAction = (typeof activityActions)[number];

export type AdminActivityEvent = {
  event_id: number;
  profile_id: string;
  display_name: string;
  module: ActivityModule;
  action: ActivityAction;
  screen: string;
  platform: string;
  app_version: string | null;
  created_at: string;
};
