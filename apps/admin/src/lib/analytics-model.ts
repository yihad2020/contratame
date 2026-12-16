import type {
  AreaDemandStat,
  CategoryDemandStat,
  PlatformStatistics,
  RequestStatusStat,
  WeeklyUserStat,
} from './analytics-types';

const summaryKeys = [
  'new_users_current_week',
  'total_users',
  'repeat_customers',
  'customers_with_requests',
  'requests_last_30_days',
  'total_requests',
  'approved_workers',
  'total_bookings',
  'completed_bookings',
  'request_to_booking_rate',
  'booking_completion_rate',
  'total_reviews',
  'average_rating',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isWeeklyUserStat(value: unknown): value is WeeklyUserStat {
  return isRecord(value)
    && typeof value.week_start === 'string'
    && isFiniteNumber(value.count);
}

function isAreaDemandStat(value: unknown): value is AreaDemandStat {
  return isRecord(value)
    && typeof value.area_label === 'string'
    && isFiniteNumber(value.request_count)
    && isFiniteNumber(value.share_percent);
}

function isCategoryDemandStat(value: unknown): value is CategoryDemandStat {
  return isRecord(value)
    && typeof value.category_name === 'string'
    && isFiniteNumber(value.request_count)
    && isFiniteNumber(value.share_percent);
}

function isRequestStatusStat(value: unknown): value is RequestStatusStat {
  return isRecord(value)
    && typeof value.status === 'string'
    && isFiniteNumber(value.count);
}

export function parsePlatformStatistics(value: unknown): PlatformStatistics {
  if (!isRecord(value) || typeof value.generated_at !== 'string' || !isRecord(value.summary)) {
    throw new Error('invalid platform statistics response');
  }
  const summary = value.summary;
  if (!summaryKeys.every((key) => isFiniteNumber(summary[key]))) {
    throw new Error('invalid platform statistics summary');
  }
  if (!Array.isArray(value.weekly_new_users) || !value.weekly_new_users.every(isWeeklyUserStat)
    || !Array.isArray(value.demanded_areas) || !value.demanded_areas.every(isAreaDemandStat)
    || !Array.isArray(value.demanded_categories) || !value.demanded_categories.every(isCategoryDemandStat)
    || !Array.isArray(value.request_statuses) || !value.request_statuses.every(isRequestStatusStat)) {
    throw new Error('invalid platform statistics series');
  }
  return value as PlatformStatistics;
}
