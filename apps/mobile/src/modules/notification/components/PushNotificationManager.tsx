import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

import { notificationRoute } from '@/modules/notification/notification-model';
import { pushNotificationId } from '@/modules/notification/push-notification-model';
import { configurePushPresentation, synchronizePushRegistration } from '@/modules/notification/push-notification-service';
import { getMyNotification, markMyNotificationRead } from '@/modules/notification/notification-service';

configurePushPresentation();

export function PushNotificationManager() {
  const handling = useRef(new Set<string>());

  useEffect(() => {
    let current = true;

    async function open(data: unknown) {
      const notificationId = pushNotificationId(data);
      if (!notificationId || handling.current.has(notificationId)) return;
      handling.current.add(notificationId);
      try {
        const notification = await getMyNotification(notificationId);
        if (!current || !notification) return;
        if (!notification.read_at) await markMyNotificationRead(notificationId);
        const target = notificationRoute(notification);
        if (target) router.push(target as never);
        else router.push('/(app)/notifications' as never);
      } catch {
        if (current) router.push('/(app)/notifications?unavailable=1' as never);
      } finally {
        handling.current.delete(notificationId);
      }
    }

    // Push notifications are enabled by default: ask Android for permission on entry
    // (only while it can still be asked) and register the device token once granted.
    void synchronizePushRegistration(true).catch(() => undefined);
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      void open(response.notification.request.content.data);
    });
    void Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response || !current) return;
      void open(response.notification.request.content.data)
        .finally(() => Notifications.clearLastNotificationResponse());
    });

    return () => {
      current = false;
      subscription.remove();
    };
  }, []);

  return null;
}
