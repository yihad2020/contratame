import { normalizeNotification, notificationIcon, notificationRoute } from '@/modules/notification/notification-model';

// The app has no Node types; Jest runs on Node, so its modules are read through Jest.
declare const __dirname: string;
const { readdirSync, readFileSync } = jest.requireActual('fs') as { readdirSync(path: string): string[]; readFileSync(path: string, encoding: 'utf8'): string };
const { join } = jest.requireActual('path') as { join(...parts: string[]): string };

const supabaseRoot = join(__dirname, '../../../../../../supabase');
const pushTypes = [...readFileSync(join(supabaseRoot, 'functions/dispatch-push-notification/push-types.ts'), 'utf8').matchAll(/^ {2}'([a-z_]+)',$/gm)]
  .map((match) => match[1]);
const migrations = readdirSync(join(supabaseRoot, 'migrations')).map((name) => readFileSync(join(supabaseRoot, 'migrations', name), 'utf8')).join('\n');

const bookingExceptionTypes = [
  'booking_cancelled',
  'booking_reschedule_proposed', 'booking_reschedule_accepted', 'booking_reschedule_rejected', 'booking_reschedule_withdrawn',
  'booking_no_show_reported', 'booking_dispute_opened',
  'booking_case_under_review', 'booking_case_resolved', 'booking_case_dismissed',
];
const expandedCoverageTypes = [
  'user_report_under_review',
  'user_report_resolved',
  'user_report_dismissed',
  'certification_approved',
  'certification_rejected',
  'account_status_changed',
  'platform_announcement',
];
const bookingId = 'b0000000-0000-4000-8000-000000000001';
const reportId = 'c0000000-0000-4000-8000-000000000001';
const certId = 'd0000000-0000-4000-8000-000000000001';

describe('IMP-073 push contract', () => {
  test.each(bookingExceptionTypes)('%s is written by the database, pushed, and opens the job', (type) => {
    // Accepted/rejected and case decisions are written as a prefix plus the new status.
    const prefix = type.replace(/(accepted|rejected|under_review|resolved|dismissed)$/, '');
    expect(migrations.includes(`'${type}'`) || migrations.includes(`'${prefix}'||` )).toBe(true);
    expect(pushTypes).toContain(type);

    const notification = normalizeNotification({
      notification_id: 'a0000000-0000-4000-8000-000000000001', notification_type: type, title: 'Aviso', body: 'Detalle',
      related_entity_type: 'booking', related_entity_id: bookingId, navigation_target_type: 'booking', navigation_target_id: bookingId,
      read_at: null, created_at: '2026-12-25T10:00:00Z',
    });
    expect(notificationRoute(notification!)).toEqual({ pathname: '/(app)/booking/[bookingId]', params: { bookingId } });
    expect(notificationIcon(type)).not.toBe(notificationIcon('unknown'));
  });

  test.each(expandedCoverageTypes)('%s is written by the database, pushed, and has a dedicated icon', (type) => {
    const prefix = type.replace(/(under_review|resolved|dismissed)$/, '');
    expect(
      migrations.includes(`'${type}'`)
      || migrations.includes(`'${prefix}' ||`)
      || migrations.includes(`'${prefix}'||`),
    ).toBe(true);
    expect(pushTypes).toContain(type);
    expect(notificationIcon(type)).not.toBe(notificationIcon('unknown'));
  });

  test('user_report and certification notifications route to their screens', () => {
    const reportNotif = normalizeNotification({
      notification_id: 'a0000000-0000-4000-8000-000000000002',
      notification_type: 'user_report_resolved',
      title: 'Reporte resuelto',
      body: 'Detalle',
      related_entity_type: 'user_report',
      related_entity_id: reportId,
      navigation_target_type: 'user_report',
      navigation_target_id: reportId,
      read_at: null,
      created_at: '2026-12-28T10:00:00Z',
    });
    expect(notificationRoute(reportNotif!)).toEqual({ pathname: '/(app)/report/[reportId]', params: { reportId } });

    const certNotif = normalizeNotification({
      notification_id: 'a0000000-0000-4000-8000-000000000003',
      notification_type: 'certification_approved',
      title: 'Certificación aprobada',
      body: 'Detalle',
      related_entity_type: 'certification_membership',
      related_entity_id: certId,
      navigation_target_type: 'certification',
      navigation_target_id: certId,
      read_at: null,
      created_at: '2026-12-28T10:00:00Z',
    });
    expect(notificationRoute(certNotif!)).toEqual({ pathname: '/(app)/certification' });
  });

  test('has no repeated types', () => {
    expect(pushTypes.length).toBeGreaterThan(bookingExceptionTypes.length + expandedCoverageTypes.length);
    expect(new Set(pushTypes).size).toBe(pushTypes.length);
  });
});
