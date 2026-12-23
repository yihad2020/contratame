export type BookingCaseStatus = 'open' | 'under_review' | 'resolved' | 'dismissed';
export type BookingCaseType = 'no_show' | 'dispute';

export type AdminBookingCase = {
  case_id: string;
  booking_id: string;
  case_type: BookingCaseType;
  case_status: BookingCaseStatus;
  dispute_category: string | null;
  description: string | null;
  reporter_display_name: string;
  reported_display_name: string;
  service_title: string;
  booking_status: string;
  scheduled_at?: string;
  reviewed_at?: string | null;
  resolution_notes?: string | null;
  created_at: string;
};

export const bookingCaseTypeLabels: Record<BookingCaseType, string> = { no_show: 'Inasistencia', dispute: 'Disputa' };
export const bookingCaseStatusLabels: Record<BookingCaseStatus, string> = { open: 'Abierto', under_review: 'En revisión', resolved: 'Resuelto', dismissed: 'Desestimado' };
export const disputeCategoryLabels: Record<string, string> = { service_quality: 'Calidad del servicio', agreement: 'Incumplimiento del acuerdo', communication: 'Comunicación', safety: 'Seguridad', other: 'Otro' };
