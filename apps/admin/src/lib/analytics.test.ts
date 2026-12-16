import { describe, expect, test } from 'vitest';

import { parsePlatformStatistics } from './analytics-model';

const validResponse = {
  generated_at: '2026-12-16T10:00:00Z',
  summary: {
    new_users_current_week: 4,
    total_users: 20,
    repeat_customers: 3,
    customers_with_requests: 7,
    requests_last_30_days: 8,
    total_requests: 10,
    approved_workers: 5,
    total_bookings: 6,
    completed_bookings: 4,
    request_to_booking_rate: 60,
    booking_completion_rate: 66.7,
    total_reviews: 4,
    average_rating: 4.5,
  },
  weekly_new_users: [{ week_start: '2026-12-14', count: 4 }],
  demanded_areas: [{ area_label: 'Equipetrol', request_count: 3, share_percent: 30 }],
  demanded_categories: [{ category_name: 'Electricidad', request_count: 5, share_percent: 50 }],
  request_statuses: [{ status: 'completed', count: 4 }],
};

describe('estadísticas administrativas', () => {
  test('acepta el contrato agregado esperado', () => {
    expect(parsePlatformStatistics(validResponse)).toEqual(validResponse);
  });

  test('rechaza respuestas incompletas para no mostrar cifras engañosas', () => {
    expect(() => parsePlatformStatistics({ ...validResponse, summary: {} })).toThrow(
      'invalid platform statistics summary',
    );
  });

  test('rechaza series con datos no numéricos', () => {
    expect(() => parsePlatformStatistics({
      ...validResponse,
      demanded_areas: [{ area_label: 'Centro', request_count: '3', share_percent: 30 }],
    })).toThrow('invalid platform statistics series');
  });
});
