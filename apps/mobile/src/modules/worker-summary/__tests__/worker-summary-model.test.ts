import { formatScheduleSummary, formatWeeklySchedule, getTrustBadges, normalizeWorkerSummary } from '@/modules/worker-summary/worker-summary-model';

const range = (day_of_week: number, start_time = '08:00', end_time = '18:00') => ({ day_of_week, start_time, end_time });
const figures = { isVerified: false, averageRating: null, reviewCount: 0, completedBookingCount: 0 };
const labels = (input: Partial<Parameters<typeof getTrustBadges>[0]>) => getTrustBadges({ ...figures, ...input }, 'Trabajador verificado').map((badge) => badge.label);

describe('IMP-071 weekly schedule', () => {
  test('compresses consecutive days that share hours', () => {
    expect(formatWeeklySchedule([1, 2, 3, 4, 5, 6].map((day) => range(day)))).toEqual(['Lun–Sáb · 08:00–18:00']);
  });

  test('starts on Monday, joins the weekend and separates loose days', () => {
    expect(formatWeeklySchedule([range(0), range(6)])).toEqual(['Sáb–Dom · 08:00–18:00']);
    expect(formatWeeklySchedule([range(5), range(1), range(3)])).toEqual(['Lun, Mié, Vie · 08:00–18:00']);
  });

  test('keeps split shifts and different hours apart', () => {
    const mixed = [range(1, '14:00', '18:00'), range(1, '08:00', '12:00'), range(6, '09:00', '13:00')];
    expect(formatWeeklySchedule(mixed)).toEqual(['Lun · 08:00–12:00 y 14:00–18:00', 'Sáb · 09:00–13:00']);
    expect(formatScheduleSummary(mixed)).toBe('Lun, Sáb · horario variable');
  });

  test('is empty without hours', () => {
    expect(formatWeeklySchedule([])).toEqual([]);
    expect(formatScheduleSummary([])).toBeNull();
  });
});

describe('IMP-071 trust badges', () => {
  test('new workers get no invented badge', () => {
    expect(labels({})).toEqual([]);
    expect(labels({ isVerified: true })).toEqual(['Trabajador verificado']);
  });

  test.each([[4.5, 3, true], [4.49, 10, false], [5, 2, false], [null, 0, false]])('average %s with %s reviews is top rated: %s', (averageRating, reviewCount, expected) => {
    expect(labels({ averageRating, reviewCount }).includes('Mejor valorado')).toBe(expected);
  });

  test('counts completed jobs only when there are some', () => {
    expect(labels({ completedBookingCount: 1 })).toEqual(['1 trabajo completado']);
    expect(labels({ completedBookingCount: 12 })).toEqual(['12 trabajos completados']);
  });
});

describe('IMP-071 worker summary', () => {
  test('normalizes numeric strings and drops invalid hours', () => {
    expect(normalizeWorkerSummary({
      worker_id: 'w', is_available_today: true, availability: [range(1, '08:00:00', '12:00:00'), range(9), null],
      average_rating: '4.67', review_count: '3', completed_booking_count: '5',
    })).toEqual({ workerId: 'w', isAvailableToday: true, availability: [range(1, '08:00', '12:00')], averageRating: 4.67, reviewCount: 3, completedBookingCount: 5 });
  });

  test('unknown availability stays unknown and a rating needs reviews', () => {
    expect(normalizeWorkerSummary({ worker_id: 'w', is_available_today: null, availability: null, average_rating: 5, review_count: 0, completed_booking_count: null }))
      .toEqual({ workerId: 'w', isAvailableToday: null, availability: [], averageRating: null, reviewCount: 0, completedBookingCount: 0 });
    expect(normalizeWorkerSummary(null)).toBeNull();
  });
});
