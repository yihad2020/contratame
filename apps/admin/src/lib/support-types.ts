export const supportStatuses = ['open', 'in_review', 'waiting_user', 'resolved', 'closed'] as const;
export const supportCategories = ['account_access', 'security_scam', 'worker_service', 'request_booking', 'review', 'technical', 'privacy', 'other'] as const;

export type SupportStatus = (typeof supportStatuses)[number];
export type SupportCategory = (typeof supportCategories)[number];

export type SupportMessage = { message_id: string; is_staff: boolean; body: string; created_at: string };

export type AdminSupportTicket = {
  ticket_id: string;
  category: SupportCategory;
  subject: string;
  description: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  status: SupportStatus;
  last_staff_reply_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  requester_display_name: string;
  requester_account_status: string;
  requester_profile_id?: string;
  requester_email?: string | null;
  messages?: SupportMessage[];
};
