import { pushNotificationId, pushPermissionMessage } from '@/modules/notification/push-notification-model';

describe('push notification model', () => {
  it('accepts only a canonical notification UUID from the push payload', () => {
    expect(pushNotificationId({ notificationId: 'fa100000-0000-4000-8000-000000000001' }))
      .toBe('fa100000-0000-4000-8000-000000000001');
    expect(pushNotificationId({ notificationId: '../booking/secret' })).toBeNull();
    expect(pushNotificationId({ notificationId: 12 })).toBeNull();
    expect(pushNotificationId(null)).toBeNull();
  });

  it('explains granted, denied and first-time permission states in Spanish', () => {
    expect(pushPermissionMessage('granted')).toContain('activos');
    expect(pushPermissionMessage('denied')).toContain('ajustes');
    expect(pushPermissionMessage('undetermined')).toContain('aplicación esté cerrada');
  });
});
