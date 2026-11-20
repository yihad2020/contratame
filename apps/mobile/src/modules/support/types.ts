export type SupportCategory =
  | 'account_access'
  | 'security_scam'
  | 'worker_service'
  | 'request_booking'
  | 'review'
  | 'technical'
  | 'privacy'
  | 'other';

export type SupportStatus = 'open' | 'in_review' | 'waiting_user' | 'resolved' | 'closed';
export type SupportRelatedType = 'service_request' | 'booking' | 'conversation' | 'worker_profile' | 'review';

export type SupportMessage = { message_id: string; is_staff: boolean; body: string; created_at: string };

export type SupportTicket = {
  ticket_id: string;
  category: SupportCategory;
  subject: string;
  description: string;
  related_entity_type: SupportRelatedType | null;
  related_entity_id: string | null;
  status: SupportStatus;
  last_staff_reply_at: string | null;
  resolved_at: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
  messages: SupportMessage[];
};

export type SupportTicketDraft = {
  category: SupportCategory | null;
  subject: string;
  description: string;
  relatedType: SupportRelatedType | null;
  relatedId: string | null;
};
