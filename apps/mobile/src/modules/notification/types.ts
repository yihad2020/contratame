export type KnownNotificationType =
  | 'service_request_created'
  | 'service_request_cancelled'
  | 'quote_accepted'
  | 'booking_created'
  | 'booking_started'
  | 'booking_completion_requested'
  | 'booking_completed'
  | 'booking_cancelled'
  | 'booking_reschedule_proposed'
  | 'booking_reschedule_accepted'
  | 'booking_reschedule_rejected'
  | 'booking_reschedule_withdrawn'
  | 'booking_no_show_reported'
  | 'booking_dispute_opened'
  | 'booking_case_under_review'
  | 'booking_case_resolved'
  | 'booking_case_dismissed'
  | 'review_received'
  | 'message_received'
  | 'quote_sent'
  | 'worker_profile_approved'
  | 'worker_profile_rejected'
  | 'support_ticket_updated'
  | 'user_report_under_review'
  | 'user_report_resolved'
  | 'user_report_dismissed'
  | 'certification_approved'
  | 'certification_rejected'
  | 'account_status_changed'
  | 'platform_announcement';

export type NotificationTargetType =
  | 'service_request'
  | 'booking'
  | 'conversation'
  | 'worker_profile'
  | 'support_ticket'
  | 'user_report'
  | 'certification';
export type NotificationConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'error';

export type AppNotification = {
  notification_id: string;
  notification_type: string;
  title: string;
  body: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  navigation_target_type: NotificationTargetType | null;
  navigation_target_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationCursor = { createdAt: string; id: string };

export type NotificationRoute =
  | { pathname: '/(app)/request/[requestId]'; params: { requestId: string } }
  | { pathname: '/(app)/booking/[bookingId]'; params: { bookingId: string } }
  | { pathname: '/(app)/chat/[conversationId]'; params: { conversationId: string } }
  | { pathname: '/(app)/worker-onboarding/status' }
  | { pathname: '/(app)/support/[ticketId]'; params: { ticketId: string } }
  | { pathname: '/(app)/report/[reportId]'; params: { reportId: string } }
  | { pathname: '/(app)/certification' };
