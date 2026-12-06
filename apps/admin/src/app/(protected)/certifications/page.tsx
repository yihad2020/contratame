import { redirect } from 'next/navigation';

// Legacy paid-certification queue (superseded by ADR-001 / IMP-025).
// Worker approval is the free verification action; old links go there.
export default function LegacyCertificationsPage(): never {
  redirect('/worker-approvals');
}
