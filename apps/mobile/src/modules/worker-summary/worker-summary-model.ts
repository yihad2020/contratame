export type ScheduleRange = { day_of_week: number; start_time: string; end_time: string };

/** Real public figures of one worker. Null availability means the worker never said anything about it. */
export type WorkerSummary = {
  workerId: string;
  isAvailableToday: boolean | null;
  availability: ScheduleRange[];
  averageRating: number | null;
  reviewCount: number;
  completedBookingCount: number;
};

export type TrustBadgeKey = 'verified' | 'top_rated' | 'completed_jobs';
export type TrustBadge = { key: TrustBadgeKey; label: string };

export const TOP_RATED_MIN_AVERAGE = 4.5;
export const TOP_RATED_MIN_REVIEWS = 3;
export const TOP_RATED_LABEL = 'Mejor valorado';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d/;
/** Weeks start on Monday in Bolivia; the database counts from Sunday (0). */
export const MONDAY_FIRST_DAYS = [1, 2, 3, 4, 5, 6, 0] as const;
export const shortWeekdayLabels = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] as const;

function nonNegativeCount(value: unknown) {
  const count = Number(value);
  return Number.isInteger(count) && count > 0 ? count : 0;
}

function normalizeRange(value: unknown): ScheduleRange | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const day = Number(row.day_of_week);
  if (!Number.isInteger(day) || day < 0 || day > 6
      || typeof row.start_time !== 'string' || !TIME_PATTERN.test(row.start_time)
      || typeof row.end_time !== 'string' || !TIME_PATTERN.test(row.end_time)) return null;
  return { day_of_week: day, start_time: row.start_time.slice(0, 5), end_time: row.end_time.slice(0, 5) };
}

export function normalizeWorkerSummary(value: unknown): WorkerSummary | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.worker_id !== 'string') return null;
  const reviewCount = nonNegativeCount(row.review_count);
  const average = row.average_rating === null || row.average_rating === undefined ? null : Number(row.average_rating);
  return {
    workerId: row.worker_id,
    isAvailableToday: typeof row.is_available_today === 'boolean' ? row.is_available_today : null,
    availability: (Array.isArray(row.availability) ? row.availability : []).flatMap((range) => {
      const normalized = normalizeRange(range);
      return normalized ? [normalized] : [];
    }),
    averageRating: reviewCount > 0 && average !== null && average >= 1 && average <= 5 ? average : null,
    reviewCount,
    completedBookingCount: nonNegativeCount(row.completed_booking_count),
  };
}

function formatDays(days: number[]) {
  const positions = MONDAY_FIRST_DAYS.flatMap((day, index) => days.includes(day) ? [index] : []);
  const runs: [number, number][] = [];
  positions.forEach((position) => {
    const last = runs[runs.length - 1];
    if (last && last[1] === position - 1) last[1] = position;
    else runs.push([position, position]);
  });
  const label = (position: number) => shortWeekdayLabels[MONDAY_FIRST_DAYS[position]];
  return runs.map(([from, to]) => from === to ? label(from) : `${label(from)}–${label(to)}`).join(', ');
}

/** One line per group of days that share the same hours, e.g. «Lun–Sáb · 08:00–18:00». */
export function formatWeeklySchedule(ranges: ScheduleRange[]): string[] {
  const hoursByDay = new Map<number, string>();
  MONDAY_FIRST_DAYS.forEach((day) => {
    const hours = ranges
      .filter((range) => range.day_of_week === day)
      .map((range) => `${range.start_time.slice(0, 5)}–${range.end_time.slice(0, 5)}`)
      .sort();
    if (hours.length) hoursByDay.set(day, hours.join(' y '));
  });
  const daysByHours = new Map<string, number[]>();
  hoursByDay.forEach((hours, day) => daysByHours.set(hours, [...(daysByHours.get(hours) ?? []), day]));
  return [...daysByHours].map(([hours, days]) => `${formatDays(days)} · ${hours}`);
}

/** Single line for cards. Different hours per day are summarized instead of listed. */
export function formatScheduleSummary(ranges: ScheduleRange[]): string | null {
  const lines = formatWeeklySchedule(ranges);
  if (lines.length === 0) return null;
  if (lines.length === 1) return lines[0];
  return `${formatDays([...new Set(ranges.map((range) => range.day_of_week))])} · horario variable`;
}

/** Badges come only from real records; a worker without them simply has fewer badges. */
export function getTrustBadges({ isVerified, averageRating, reviewCount, completedBookingCount }: {
  isVerified: boolean;
  averageRating: number | null;
  reviewCount: number;
  completedBookingCount: number;
}, verifiedLabel: string): TrustBadge[] {
  const badges: TrustBadge[] = [];
  if (isVerified) badges.push({ key: 'verified', label: verifiedLabel });
  if (averageRating !== null && averageRating >= TOP_RATED_MIN_AVERAGE && reviewCount >= TOP_RATED_MIN_REVIEWS) {
    badges.push({ key: 'top_rated', label: TOP_RATED_LABEL });
  }
  if (completedBookingCount > 0) {
    badges.push({
      key: 'completed_jobs',
      label: completedBookingCount === 1 ? '1 trabajo completado' : `${completedBookingCount} trabajos completados`,
    });
  }
  return badges;
}
